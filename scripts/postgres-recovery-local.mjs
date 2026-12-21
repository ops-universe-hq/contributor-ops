// Disposable PostgreSQL cluster and physical cold-backup rehearsal.
// Never connects to a configured database or cloud project; loopback only.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, isAbsolute } from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { createRequire } from "node:module";

const bin = process.env.POSTGRES_BIN;
const pgModule = process.env.PG_MODULE;
assert.ok(bin && isAbsolute(bin), "POSTGRES_BIN must be an absolute PostgreSQL 16 or 17 bin directory");
assert.ok(pgModule && isAbsolute(pgModule), "PG_MODULE must be the absolute path of an installed pg module");
const { Client } = createRequire(import.meta.url)(pgModule);
const root = mkdtempSync(join(tmpdir(), "contributorops-recovery-"));
const source = join(root, "source");
const restored = join(root, "restored");
const password = randomBytes(32).toString("hex");
const passwordFile = join(root,"password");
writeFileSync(passwordFile,password+"\n",{mode:0o600});
const reservation = createServer();
await new Promise((resolve,reject)=>{reservation.once("error",reject); reservation.listen(0,"127.0.0.1",resolve);});
const port = reservation.address().port;
await new Promise(resolve=>reservation.close(resolve));
const archive = join(root, "backup.tar");
const env = { PATH: process.env.PATH, HOME: root, LANG: "C", ...(process.env.LD_LIBRARY_PATH ? {LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH} : {}) };
const exec = (file, args) => execFileSync(file, args, {env, stdio:"pipe", timeout:60000});
const pg = (file, args) => exec(join(bin, file), args);
const sqlFile = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const version = pg("postgres", ["--version"]).toString().trim();
assert.match(version, /PostgreSQL\) (16|17)\./);
let active;
function start(data) {
  assert.ok(!active);
  try { pg("pg_ctl", ["-D",data,"-l",join(root,"server.log"),"-o",`-h 127.0.0.1 -k '' -p ${port}`,"-w","start"]); } catch (error) { console.error(readFileSync(join(root,"server.log"),"utf8")); throw error; }
  active = data;
}
function stop() {
  if (!active) return;
  pg("pg_ctl",["-D",active,"-m","fast","-w","stop"]);
  assert.ok(!existsSync(join(active,"postmaster.pid")));
  active = undefined;
}
async function connect(fn) {
  const client = new Client({ host:"127.0.0.1", user:"postgres", password, database:"postgres", port, connectionTimeoutMillis:3000, statement_timeout:10000 });
  await client.connect();
  try { return await fn(client); } finally { await client.end(); }
}
const migration = "supabase/migrations/20261220072754_restrict_application_tables_to_api.sql";
const contract = "supabase/tests/006_application_table_privileges_contract.sql";
const contracts = ["supabase/tests/004_rpc_privileges_contract.sql","supabase/tests/005_client_truncate_contract.sql",contract];
const state = async c => (await c.query(`
 SELECT (SELECT count(*)::int FROM public.users) users,
        (SELECT count(*)::int FROM public.subscriptions) subscriptions,
        (SELECT jsonb_agg(value ORDER BY user_id) FROM public.user_scoped_state) owner_state,
        (SELECT count(*)::int FROM public.approval_requests WHERE status='executed') executed,
        (SELECT count(*)::int FROM public.oauth_accounts) oauth_accounts
`)).rows[0];
// Capture effective table rights and policy definitions to prove that a failed
// or deliberately aborted rollout has not partially changed authorization.
const aclSnapshot = async c => (await c.query(`
  SELECT c.relname, r.rolname, p.priv,
         has_table_privilege(r.rolname,c.oid,p.priv) AS granted
  FROM pg_class c
  JOIN pg_namespace n ON n.oid=c.relnamespace
  CROSS JOIN (VALUES ('anon'),('authenticated'),('service_role')) r(rolname)
  CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) p(priv)
  WHERE n.nspname='public' AND c.relkind IN ('r','p')
  ORDER BY c.relname,r.rolname,p.priv
`)).rows;
const policySnapshot = async c => (await c.query(
  "SELECT * FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname"
)).rows;
const hash = p => createHash("sha256").update(readFileSync(p)).digest("hex");
try {
  pg("initdb",["-D",source,"--username=postgres","--auth=scram-sha-256","--pwfile="+passwordFile,"--no-locale","--encoding=UTF8"]);
  start(source);
  let expected;
  await connect(async c => {
    for (const file of ["supabase/tests/003_bootstrap_auth.sql",
      "supabase/migrations/001_initial_schema.sql","supabase/migrations/002_rls_policies.sql",
      "supabase/migrations/003_security_oauth_and_user_state.sql","supabase/migrations/004_restrict_auth_trigger_rpc.sql",
      "supabase/tests/003_security_contract.sql","supabase/tests/004_rpc_privileges_contract.sql",
      "supabase/tests/005_seed_client_truncate.sql","supabase/migrations/005_revoke_client_truncate.sql",
      "supabase/tests/005_client_truncate_contract.sql"]) await c.query(sqlFile(file));
    // Seed all legacy app table grants, including inherited PUBLIC privileges.
    // This is a disposable cluster; never use this fixture on hosted databases.
    await c.query(`GRANT USAGE ON SCHEMA auth TO authenticated;
      GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
      GRANT SELECT ON public.approval_requests TO PUBLIC;
      INSERT INTO public.approval_requests(user_id, action_type,target_repo,payload,status,executed_at)
      VALUES('11111111-1111-4111-8111-111111111111','fixture','synthetic/fixture','{}','executed',now());`);
    await c.query("BEGIN");
    try {
      await c.query("SET LOCAL ROLE authenticated");
      await c.query("SELECT set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true)");
      const before = await c.query("UPDATE public.approval_requests SET payload='{\"changed\":true}' WHERE status='executed'");
      assert.equal(before.rowCount,1,"Expected baseline direct mutation regression");
    } finally { await c.query("ROLLBACK"); }
    // Ensure the new check fails on the unsafe baseline before applying the fix.
    await assert.rejects(c.query(sqlFile(contract)), /retains/);
    const originalAcl = await aclSnapshot(c);
    const originalPolicies = await policySnapshot(c);
    const originalState = await state(c);
    // Verify the exact migration in a rollback-only transaction. Run just the
    // grant assertions here; the full contract owns its own role transaction.
    const grantChecks = sqlFile(contract).split("\nBEGIN;")[0];
    assert.notEqual(grantChecks,sqlFile(contract));
    await c.query("BEGIN");
    try {
      await c.query(sqlFile(migration));
      await c.query(grantChecks);
    } finally { await c.query("ROLLBACK"); }
    assert.deepEqual(await aclSnapshot(c),originalAcl);
    assert.deepEqual(await policySnapshot(c),originalPolicies);
    assert.deepEqual(await state(c),originalState);
    await assert.rejects(c.query(sqlFile(contract)), /retains/);
    await c.query(sqlFile(migration));
    for (const file of contracts) await c.query(sqlFile(file));
    expected = await state(c);
    assert.deepEqual(expected,{users:2,subscriptions:2,owner_state:[{safetyLevel:"draft"},{safetyLevel:"research"}],executed:1,oauth_accounts:1});
  });
  stop(); // a cold archive of a cleanly stopped cluster, never a live file copy
  exec("tar",["-cf",archive,"-C",source,"."]);
  const checksum = hash(archive);
  const bytes = statSync(archive).size;
  start(source);
  await connect(async c => {
    const result = await c.query("DELETE FROM auth.users");
    assert.equal(result.rowCount,2);
    assert.equal((await state(c)).users,0);
  });
  stop();
  const restoreStart = Date.now();
  mkdirSync(restored,{mode:0o700});
  assert.equal(hash(archive),checksum);
  exec("tar",["-xf",archive,"-C",restored]);
  start(restored);
  await connect(async c => {
    assert.deepEqual(await state(c),expected);
    for (const file of contracts) await c.query(sqlFile(file));
    assert.deepEqual(await state(c),expected);
  });
  stop();
  console.log(JSON.stringify({version,baselineApprovalMutationReproduced:true,unsafeBaselineContractRejected:true,allLegacyTableGrantsSeeded:true,rollbackAclPoliciesAndDataVerified:true,migrationContractsPassed:true,
    restoredStateVerified:true,restoredGrantContractsPassed:true,archiveBytes:bytes,archiveSha256:checksum,
    restoreMs:Date.now()-restoreStart,fixtureUsers:expected.users,scope:"local synthetic physical backup only"},null,2));
} finally {
  // Never delete a cluster directory if shutdown failed.
  if(active) stop();
  rmSync(root,{recursive:true,force:true});
}
