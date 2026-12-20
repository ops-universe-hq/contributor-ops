// Explicit, loopback-only Lighthouse acceptance. No CI, uploads or provisioning.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, isAbsolute } from "node:path";

const base = new URL(process.env.SITE_ACCEPTANCE_URL || "http://127.0.0.1:4174/contributor-ops/");
assert.ok(base.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(base.hostname), "Loopback HTTP only");
assert.equal(base.pathname, "/contributor-ops/");
assert.ok(!base.username && !base.password && !base.hash && !base.search);
const cli = process.env.LIGHTHOUSE_CLI;
assert.ok(cli && isAbsolute(cli), "Set LIGHTHOUSE_CLI to an installed lighthouse/cli/index.js");
assert.ok(process.env.CHROME_PATH && isAbsolute(process.env.CHROME_PATH), "Set CHROME_PATH to a local Chromium executable");
const config = JSON.parse(readFileSync(new URL("../lighthouserc.json", import.meta.url), "utf8")).ci;
const budgets = Object.fromEntries(Object.entries(config.assert.assertions).map(([key, [, opts]]) => [key.replace("categories:", ""), opts.minScore]));
const temp = mkdtempSync(join(tmpdir(), "contributorops-lighthouse-"));
let failures = 0;
try {
  for (const item of config.collect.url) {
    const route = new URL(item).hash;
    const target = new URL(base);
    target.hash = route;
    const path = join(temp, "report.json");
    execFileSync(process.execPath, [cli, target.href,
      "--only-categories=performance,accessibility,best-practices,seo",
      "--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage --disable-background-networking --disable-sync --no-first-run",
      "--blocked-url-patterns=https://*",
      "--output=json", "--output-path=" + path, "--quiet"], { stdio: "inherit", timeout: 180000 });
    const report = JSON.parse(readFileSync(path, "utf8"));
    assert.ok(!report.runtimeError, "Lighthouse runtime error");
    assert.equal(report.requestedUrl, target.href);
    assert.equal(report.finalDisplayedUrl, target.href);
    assert.equal(report.configSettings.formFactor, "mobile");
    assert.equal(report.configSettings.throttlingMethod, "simulate");
    const requests = report.audits["network-requests"].details.items;
    assert.ok(requests.length > 0);
    let blockedExternalRequests = 0;
    for (const request of requests) {
      const url = new URL(request.url);
      if (url.origin === base.origin || ["data:", "blob:"].includes(url.protocol)) continue;
      // Lighthouse records attempted HTTPS fetches even when DevTools blocks them.
      assert.ok(url.protocol === "https:" && request.statusCode === -1 && request.transferSize === 0 && request.resourceSize === 0, "Unexpected non-local request: " + url.origin);
      blockedExternalRequests++;
    }
    const scores = Object.fromEntries(Object.keys(budgets).map(key => [key, report.categories[key].score]));
    const passed = Object.entries(budgets).every(([key, score]) => Number.isFinite(scores[key]) && scores[key] >= score);
    if (!passed) failures++;
    const metric = key => Math.round(report.audits[key].numericValue * 10000) / 10000;
    console.log(JSON.stringify({route: route || "home", lighthouse: report.lighthouseVersion, formFactor: "mobile", throttling: "simulate", scores,
      fcpMs: metric("first-contentful-paint"), lcpMs: metric("largest-contentful-paint"), tbtMs: metric("total-blocking-time"),
      cls: metric("cumulative-layout-shift"), networkRequests: requests.length, blockedExternalRequests, passed}));
    rmSync(path);
  }
  console.log(JSON.stringify({routes: config.collect.url.length, failures, budgets}));
  if (failures) process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
