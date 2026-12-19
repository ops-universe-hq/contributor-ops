/* Synthetic identity service, actual compiled workspace/API. Loopback only. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = path.resolve(__dirname, "..");
for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  assert.ok(!fs.existsSync(path.join(root, "apps/web", name)), "Use a clean checkout without local web environment files");
}
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "contributor-auth-"));
const user = { id: "11111111-1111-4111-8111-111111111111", email: "synthetic@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
let otpAccept = false, otpCalls = 0, logoutCalls = 0;
const mock = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204).end(); return; }
  const send = (status, data) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(data)); };
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/auth/v1/otp") {
    otpCalls++;
    return otpAccept ? send(200, {}) : send(400, { msg: "synthetic OTP failure" });
  }
  if (url.pathname === "/auth/v1/logout") { logoutCalls++; res.writeHead(204).end(); return; }
  if (url.pathname === "/auth/v1/user") return send(200, user);
  if (url.pathname === "/rest/v1/oauth_accounts" || url.pathname === "/rest/v1/user_scoped_state") return send(200, null);
  if (url.pathname === "/rest/v1/portfolio_entries") return send(200, []);
  return send(404, {});
});
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
async function run() {
  let child, browser;
  const errors = [];
  try {
    const mockPort = await listen(mock);
    const mockOrigin = "http://127.0.0.1:" + mockPort;
    const reservation = http.createServer();
    const port = await listen(reservation);
    await new Promise(resolve => reservation.close(resolve));
    const origin = "http://127.0.0.1:" + port;
    const env = { PATH: process.env.PATH, HOME: fixture, VITE_SUPABASE_URL: mockOrigin, VITE_SUPABASE_ANON_KEY: "synthetic-browser-anon", VITE_API_BASE_URL: "" };
    const build = spawnSync(process.execPath, [path.join(root,"node_modules/vite/bin/vite.js"), "build", "--outDir", path.join(fixture, "apps/web/dist"), "--emptyOutDir"], {cwd:path.join(root,"apps/web"),env,stdio:"inherit"});
    assert.equal(build.status, 0);
    fs.mkdirSync(path.join(fixture, "apps/api"), { recursive: true });
    fs.cpSync(path.join(root,"apps/api/dist"), path.join(fixture,"apps/api/dist"), { recursive: true });
    fs.symlinkSync(path.join(root,"node_modules"), path.join(fixture,"node_modules"), "dir");
    child = spawn(process.execPath, [path.join(fixture,"apps/api/dist/server.js")], {cwd:fixture,env:{PATH:process.env.PATH, HOME:fixture,NODE_ENV:"test",API_HOST:"127.0.0.1",PORT:String(port),STORAGE_MODE:"supabase",SUPABASE_URL:mockOrigin,SUPABASE_SERVICE_KEY:"synthetic-server-key",PUBLIC_APP_URL:origin,CORS_ORIGINS:origin},stdio:"ignore"});
    for(let i=0;i<80;i++){try{if((await fetch(origin+"/api/meta")).ok)break;}catch{} await new Promise(r=>setTimeout(r,100));}
    assert.equal((await fetch(origin+"/api/meta")).status,200);
    browser=await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox","--disable-dev-shm-usage"]}: {});
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",route=>[origin,mockOrigin].includes(new URL(route.request().url()).origin)?route.continue():route.abort());
    await page.goto(origin);
    await page.getByRole("heading",{name:"Sign in to your account"}).waitFor();
    await page.getByLabel("Email address").fill(user.email);
    await page.getByRole("button",{name:"Send magic link"}).click();
    await page.getByRole("alert").filter({hasText:"Unable to send a sign-in link"}).waitFor();
    assert.equal(await page.getByRole("button",{name:"Send magic link"}).isEnabled(),true);
    assert.equal(otpCalls,1,"CSP permits intended identity-provider HTTP call");
    otpAccept=true;
    await page.getByRole("button",{name:"Send magic link"}).click();
    await page.getByRole("heading",{name:"Check your email"}).waitFor();
    assert.equal(otpCalls,2);
    const token = ["eyJhbGciOiJIUzI1NiJ9",Buffer.from(JSON.stringify({sub:user.id,exp:Math.floor(Date.now()/1000)+3600,role:"authenticated"})).toString("base64url"),"synthetic"].join(".");
    await page.evaluate(({user,token})=>localStorage.setItem("sb-127-auth-token",JSON.stringify({access_token:token,refresh_token:"synthetic-refresh",token_type:"bearer",expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user})),{user,token});
    await page.reload();
    await page.getByRole("heading",{name:"Let's set up your workspace"}).waitFor();
    await page.getByRole("button",{name:"Sign out",exact:true}).click();
    await page.getByRole("heading",{name:"Sign in to your account"}).waitFor();
    assert.equal(logoutCalls,1);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({checks:5,errors,scope:"mock identity service, real browser/CSP; not real OAuth"}));
  } finally {
    if(browser)await browser.close();
    if(child&&child.exitCode===null){const exit=once(child,"exit");child.kill("SIGTERM");await exit;}
    await new Promise(resolve=>mock.close(resolve));
    fs.rmSync(fixture,{recursive:true,force:true});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
