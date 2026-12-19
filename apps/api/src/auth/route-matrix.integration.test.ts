import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const apiDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function freePort(): Promise<number> {
  const socket = net.createServer();
  await new Promise<void>((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const address = socket.address();
  assert.ok(address && typeof address !== "string");
  await new Promise<void>((resolve) => socket.close(() => resolve()));
  return address.port;
}

async function launch(mode: "demo" | "supabase"): Promise<{
  url: string;
  stop: () => void;
}> {
  const port = await freePort();
  const child: ChildProcess = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    cwd: apiDir,
    env: {
      ...process.env,
      STORAGE_MODE: mode,
      PORT: String(port),
      API_HOST: "127.0.0.1",
      GH_CONTRIBUTOROPS_TOKEN: "",
      GITHUB_TOKEN: "",
      AUTO_CONTRIBUTE_ENABLED: "false",
      AUTO_WORKSPACE_ENABLED: "false",
      CREATE_DAILY_ISSUE: "false",
      SUPABASE_URL: "http://127.0.0.1:9",
      SUPABASE_SERVICE_KEY: "integration-test-not-secret",
      NODE_ENV: "test",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr?.on("data", (chunk: Buffer) => { stderr = (stderr + String(chunk)).slice(-2000); });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw new Error(`API exited prematurely with code ${child.exitCode}: ${stderr}`);
    try {
      const r = await fetch(`${url}/api/pricing`);
      if (r.status === 200) return { url, stop: () => child.kill("SIGTERM") };
    } catch { /* startup in progress */ }
    await new Promise((resolve) => setTimeout(resolve, 125));
  }
  child.kill("SIGTERM");
  throw new Error(`API failed to start in ${mode} mode`);
}

test("demo mode keeps public endpoints accessible and uses local-only identity", async () => {
  const api = await launch("demo");
  try {
    for (const endpoint of ["/api/health", "/api/ready", "/api/pricing", "/api/meta", "/api/launch-offer", "/api/control-mode", "/api/billing", "/api/portfolio", "/api/github/status", "/api/waitlist/stats"]) {
      const response = await fetch(api.url + endpoint);
      assert.equal(response.status, 200, endpoint);
      assert.ok(response.headers.get("content-security-policy")?.split(";").includes("connect-src 'self'"));
    }
    assert.equal((await fetch(api.url + "/api/create-planning-issue", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    })).status, 403, "demo API must not invoke the owner's GitHub PAT");
    // Public waitlist registration must not depend on demo identity or an auth header.
    const registration = await fetch(api.url + "/api/waitlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Route Matrix",
        email: `route-matrix-${crypto.randomUUID()}@example.test`,
        targetRole: "Backend Engineer",
      }),
    });
    assert.equal(registration.status, 201, "anonymous demo waitlist registration should succeed");
    // Invalid public portfolio slugs are rejected as not found, never as private 401s.
    assert.equal((await fetch(api.url + "/api/public/portfolio/bad%20slug")).status, 404);
    const callback = await fetch(api.url + "/api/github/callback?code=x&state=y", { redirect: "manual" });
    assert.equal(callback.status, 403, "demo mode must not accept real OAuth codes");
  } finally {
    api.stop();
  }
});

test("Supabase mode returns public health/pricing but rejects anonymous and invalid tokens", async () => {
  const api = await launch("supabase");
  try {
    for (const endpoint of ["/api/health", "/api/pricing", "/api/meta", "/api/launch-offer"]) {
      assert.equal((await fetch(api.url + endpoint)).status, 200, endpoint);
    }
    const readiness = await fetch(api.url + "/api/ready");
    assert.equal(readiness.status, 503);
    assert.deepEqual(await readiness.json(), { ready: false });
    for (const endpoint of ["/api/billing", "/api/portfolio", "/api/control-mode", "/api/discover", "/api/github/status", "/api/github/connect", "/api/github/complete", "/api/contribute/runs", "/api/usage"]) {
      assert.equal((await fetch(api.url + endpoint)).status, 401, endpoint);
    }
    const noToken = await fetch(api.url + "/api/billing/mock-select-plan", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: '{"plan":"team"}',
    });
    assert.equal(noToken.status, 401);
    const invalidToken = await fetch(api.url + "/api/portfolio", {
      headers: { Authorization: "Bearer invalid-token" },
    });
    assert.equal(invalidToken.status, 401);
    // Public routes reach validation without requiring a JWT.
    const invalidWaitlist = await fetch(api.url + "/api/waitlist", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    assert.equal(invalidWaitlist.status, 400, "public waitlist must validate before any database write");
    assert.equal((await fetch(api.url + "/api/public/portfolio/bad%20slug")).status, 404);
    assert.equal((await fetch(api.url + "/api/public/user/bad%20slug")).status, 404);
    const missingCompletion = await fetch(api.url + "/api/github/complete", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: "{}",
    });
    assert.equal(missingCompletion.status, 401, "OAuth completion requires an authenticated bearer identity");
    const invalidCallback = await fetch(api.url + "/api/github/callback?code=fake", { redirect: "manual" });
    assert.equal(invalidCallback.status, 400, await invalidCallback.text());
    assert.equal(invalidCallback.headers.get("cache-control"), "no-store");
  } finally {
    api.stop();
  }
});
