import assert from "node:assert/strict";
import test from "node:test";
import { probe, validateOrigin } from "./health-probe.mjs";
test("manual health probe accepts HTTPS and loopback only", () => {
  assert.equal(validateOrigin("http://127.0.0.1:8787"), "http://127.0.0.1:8787");
  for (const value of ["http://remote.example", "https://user:secret@example.com", "https://example.com/path", "https://example.com/?secret=x"]) {
    assert.throws(() => validateOrigin(value));
  }
});
test("distinguish liveness and readiness during outage and recovery", async () => {
  let ready = true;
  const fetcher = async (url, options) => {
    assert.equal(options.redirect, "manual");
    assert.equal(options.headers, undefined);
    if (url.endsWith("/health")) return Response.json({ ok: true });
    return Response.json({ ready }, { status: ready ? 200 : 503 });
  };
  assert.equal((await probe("http://localhost:8787",fetcher)).passed,true);
  ready = false;
  const failed = await probe("http://localhost:8787",fetcher);
  assert.equal(failed.passed,false);
  assert.deepEqual(failed.checks.map(c=>[c.status,c.passed]), [[200,true],[503,false]]);
  ready = true;
  assert.equal((await probe("http://localhost:8787",fetcher)).passed,true);
});
test("a 200 with false readiness, redirect, or transport failure is not healthy", async () => {
  const result = await probe("https://staging.example.com", async url => url.endsWith("/health")
    ? Response.json({ok:true}) : Response.json({ready:false}));
  assert.equal(result.passed,false);
  assert.equal((await probe("https://staging.example.com",async()=>new Response(null,{status:302}))).passed,false);
  const thrown = await probe("https://staging.example.com",async()=> {throw new Error("provider secret");});
  assert.equal(thrown.passed,false);
  assert.ok(!JSON.stringify(thrown).includes("provider secret"));
});
