import assert from "node:assert/strict";
import test from "node:test";
import { validateStagingConfig, runStagingAcceptance } from "./staging-acceptance.mjs";

const safe = {
  STAGING_ATTESTATION: "I_CONFIRM_ISOLATED_CONTRIBUTOROPS_STAGING",
  STAGING_API_URL: "https://api.staging.contributorops.example",
  STAGING_WEB_URL: "https://app.staging.contributorops.example",
  STAGING_APPROVED_DOMAIN: "contributorops.example",
  STAGING_SUPABASE_PROJECT_REF: "a".repeat(20),
  STAGING_EXPECTED_SHA: "b".repeat(40),
  STAGING_MODE: "public",
};

test("never contact a production, local, HTTP or unspecified destination", () => {
  for (const change of [
    { STAGING_ATTESTATION: "" },
    { STAGING_API_URL: "https://api.contributorops.example" },
    { STAGING_WEB_URL: "https://app.contributorops.example" },
    { STAGING_API_URL: "http://api.staging.contributorops.example" },
    { STAGING_API_URL: "https://api.staging.contributorops.example:8080" },
    { STAGING_API_URL: "https://api.staging.contributorops.example/wrong" },
    { STAGING_WEB_URL: "https://attacker@web.staging.contributorops.example" },
    { STAGING_APPROVED_DOMAIN: "" },
    { STAGING_APPROVED_DOMAIN: "example" },
    { STAGING_APPROVED_DOMAIN: "contributorops.example.evil" },
    { STAGING_API_URL: "https://api.staging.contributorops.example.attacker.tld" },
    { STAGING_WEB_URL: "https://app.staging.attacker.example" },
    { STAGING_WEB_URL: "https://app.staging.contributorops.example.attacker.tld" },
    { STAGING_SUPABASE_PROJECT_REF: "" },
    { STAGING_EXPECTED_SHA: "wrong-sha" },
    { STAGING_MODE: "unknown" },
  ]) {
    assert.throws(() => validateStagingConfig({ ...safe, ...change }), /./);
  }
  assert.equal(validateStagingConfig(safe).mode, "public");
});

test("two-user mode is blocked without both distinct user tokens and explicit mutation consent", () => {
  assert.throws(() => validateStagingConfig({ ...safe, STAGING_MODE: "two-user" }), /approval/);
  const approved = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY" };
  assert.throws(() => validateStagingConfig(approved), /two different/i);
  assert.throws(() => validateStagingConfig({
    ...approved, STAGING_USER_A_TOKEN: "same", STAGING_USER_B_TOKEN: "same",
  }), /two different/i);
});

function mockStagingFetch({ leak = false, escalate = false, denyCleanup = false, wrongBuild = false, commitThenFail = false, lyingRestore = false, wrongProject = false } = {}) {
  const states = {
    A: { safetyLevel: "research", approvalRequired: false, lastUpdatedAt: "baseline-a" },
    B: { safetyLevel: "research", approvalRequired: false, lastUpdatedAt: "baseline-b" },
  };
  const calls = [];
  async function fetcher(input, opts = {}) {
    const url = new URL(input), path = url.pathname, method = opts.method || "GET";
    const token = String(opts.headers?.Authorization || "").replace("Bearer ", "");
    const user = token === "jwt-a" ? "A" : token === "jwt-b" ? "B" : null;
    calls.push({ path, method, user });
    const json = (status, body = {}) => new Response(JSON.stringify(body), {
      status, headers: { "content-type": "application/json" },
    });
    if (url.hostname === "app.staging.contributorops.example") {
      return new Response('<html><div id="root"></div></html>', {
        status: 200, headers: { "content-type": "text/html" },
      });
    }
    if (path === "/api/health") return json(200, { status: "ok" });
    if (path === "/api/ready") return json(200, { ready: true });
    if (path === "/api/meta") return json(200, { mode: "hosted", releaseCommit: wrongBuild ? "c".repeat(40) : "b".repeat(40), hostedWritesEnabled: false, supabaseProjectRef: wrongProject ? "c".repeat(20) : "a".repeat(20), enabledFeatures: [] });
    if (path === "/api/pricing") return json(200, []);
    if (path.startsWith("/api/public/")) return json(404, { message: "Not found" });
    if (path === "/api/github/callback") return json(400, { message: "Bad state" });
    if (path === "/api/waitlist") return json(400, { message: "Required fields" });
    if (!user) return json(401, { message: "Unauthorized" });
    if (path === "/api/billing") return json(200, {
      billing: { plan: escalate ? "team" : "free" },
    });
    if (path === "/api/billing/mock-select-plan") return json(403);
    if (path === "/api/contribute/approve-comment" || path === "/api/create-planning-issue") {
      return json(403);
    }
    if (path === "/api/portfolio" && method === "GET") return json(200, []);
    if (path === "/api/control-mode" && method === "GET") {
      return json(200, user === "B" && leak ? states.A : states[user]);
    }
    if (path === "/api/control-mode" && method === "POST") {
      const level = JSON.parse(opts.body).safetyLevel;
      if (denyCleanup && level === "research") return json(500);
      if (lyingRestore && level === "research") return json(200, states[user]);
      states[user] = { safetyLevel: level, approvalRequired: false, lastUpdatedAt: level + "-time" };
      if (commitThenFail && level === "draft") return json(503);
      return json(200, states[user]);
    }
    throw new Error(`Mock route not implemented: ${method} ${path}`);
  }
  return { fetcher, calls, getState: (user) => states[user] };
}

test("public acceptance never mutates real data or fetches user tokens", async () => {
  const mock = mockStagingFetch();
  const result = await runStagingAcceptance(safe, mock.fetcher);
  assert.equal(result.mode, "public");
  assert.equal(result.passed, 14);
  assert.ok(result.notVerified.some(x => x.includes("OAuth")));
  assert.ok(mock.calls.every(x => x.method === "GET" ||
    x.path === "/api/waitlist" || x.path === "/api/github/complete" ||
    x.path === "/api/billing/mock-select-plan"));
  assert.ok(mock.calls.every(x => x.user === null));
});

test("two-user staging acceptance detects independent control state and restores A", async () => {
  const mock = mockStagingFetch();
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  const result = await runStagingAcceptance(env, mock.fetcher);
  assert.equal(result.mode, "two-user");
  assert.ok(result.passed > 20);
  assert.equal(mock.getState("A").safetyLevel, "research");
  assert.equal(mock.getState("B").safetyLevel, "research");
  assert.ok(mock.calls.some(x => x.path === "/api/control-mode" && x.method === "POST" && x.user === "A"));
  assert.ok(mock.calls.every(x => x.method !== "DELETE"));
});

test("a cross-user control-state leak causes a failure, not a false green report", async () => {
  const mock = mockStagingFetch({ leak: true });
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  await assert.rejects(() => runStagingAcceptance(env, mock.fetcher), /Cross-user state leak/);
  assert.equal(mock.getState("A").safetyLevel, "research", "restore runs after a failed isolation check");
});

test("unexpected paid entitlement escalation aborts staging acceptance", async () => {
  const mock = mockStagingFetch({ escalate: true });
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  await assert.rejects(() => runStagingAcceptance(env, mock.fetcher), /must have a free subscription/);
});

test("staging acceptance never certifies an unexpected deployed SHA", async () => {
  const mock = mockStagingFetch({ wrongBuild: true });
  await assert.rejects(
    () => runStagingAcceptance(safe, mock.fetcher),
    /Staging build identity or hosted GitHub write-safety metadata mismatch/,
  );
});

test("a server that commits A's draft state and then returns 503 still triggers restoration", async () => {
  const mock = mockStagingFetch({ commitThenFail: true });
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  await assert.rejects(() => runStagingAcceptance(env, mock.fetcher), /expected HTTP 200, received 503/);
  assert.equal(mock.getState("A").safetyLevel, "research", "do not strand an account in draft mode after a 5xx");
  assert.ok(mock.calls.some(x => x.path === "/api/control-mode" && x.method === "POST" && x.user === "A"));
});

test("a falsely successful restoration response fails closed instead of certifying a safe user", async () => {
  const mock = mockStagingFetch({ lyingRestore: true });
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  await assert.rejects(() => runStagingAcceptance(env, mock.fetcher), /failed to restore and verify/);
  assert.equal(mock.getState("A").safetyLevel, "draft", "the test must detect the server's uncommitted reset");
});

test("an explicit reset failure is reported and cannot be mistaken for a passing acceptance run", async () => {
  const mock = mockStagingFetch({ denyCleanup: true });
  const env = { ...safe, STAGING_MODE: "two-user",
    STAGING_MUTATION_APPROVAL: "ALLOW_TEMPORARY_TEST_CONTROL_MODE_ONLY",
    STAGING_USER_A_TOKEN: "jwt-a", STAGING_USER_B_TOKEN: "jwt-b" };
  await assert.rejects(() => runStagingAcceptance(env, mock.fetcher), /failed to restore and verify/);
});

test("staging acceptance cannot attest an unrelated Supabase backend project", async () => {
  const mock = mockStagingFetch({ wrongProject: true });
  await assert.rejects(
    () => runStagingAcceptance(safe, mock.fetcher),
    /Staging build identity or hosted GitHub write-safety metadata mismatch/,
  );
});

test("temporary tunnel acceptance requires an explicitly attested exact single origin", () => {
  const origin = "https://random-issued-host.tunnel.example";
  const env = { ...safe, STAGING_API_URL: origin, STAGING_WEB_URL: origin,
    STAGING_APPROVED_DOMAIN: "random-issued-host.tunnel.example",
    STAGING_TEMPORARY_ORIGIN: origin,
    STAGING_TEMPORARY_ORIGIN_ACK: "I_CONTROL_THIS_EXACT_DISPOSABLE_HTTPS_ORIGIN" };
  assert.equal(validateStagingConfig(env).api, origin);
  for (const change of [
    { STAGING_TEMPORARY_ORIGIN_ACK: "" },
    { STAGING_TEMPORARY_ORIGIN: "" },
    { STAGING_APPROVED_DOMAIN: "tunnel.example" },
    { STAGING_WEB_URL: "https://other.tunnel.example" },
    { STAGING_API_URL: "http://random-issued-host.tunnel.example" },
    { STAGING_TEMPORARY_ORIGIN: "https://random-issued-host.tunnel.example/wrong" },
  ]) assert.throws(() => validateStagingConfig({ ...env, ...change }), /./);
});

test("staging acceptance refuses an unavailable or falsely healthy database before using tokens", async () => {
  for (const [status, ready] of [[503, false], [200, false]]) {
    const mock = mockStagingFetch();
    const fetcher = (input, opts) => new URL(input).pathname === "/api/ready"
      ? Promise.resolve(new Response(JSON.stringify({ ready }), { status }))
      : mock.fetcher(input, opts);
    await assert.rejects(() => runStagingAcceptance(safe, fetcher), /readiness|expected HTTP 200/);
    assert.ok(mock.calls.every(x => x.user === null));
  }
});
