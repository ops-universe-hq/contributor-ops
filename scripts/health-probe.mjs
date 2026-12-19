/** Manual credential-free liveness/readiness probe; no scheduling or writes. */
import { pathToFileURL } from "node:url";
export function validateOrigin(value) {
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash ||
      !(url.protocol === "https:" || (loopback && url.protocol === "http:"))) {
    throw new Error("Use an exact HTTPS origin or a loopback HTTP origin without credentials");
  }
  return url.origin;
}
export async function probe(value, fetcher = fetch) {
  const origin = validateOrigin(value);
  const checks = [];
  for (const [path, field] of [["/api/health", "ok"], ["/api/ready", "ready"]]) {
    const started = performance.now();
    let status = null, passed = false;
    try {
      const res = await fetcher(origin + path, { redirect: "manual", signal: AbortSignal.timeout(5000) });
      status = res.status;
      passed = status === 200 && (await res.json())?.[field] === true;
    } catch { /* Never print provider errors or response bodies. */ }
    checks.push({ path, status, passed, latencyMs: Math.round(performance.now() - started) });
  }
  return { timestamp: new Date().toISOString(), passed: checks.every(c => c.passed), checks };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await probe(process.argv[2] || "http://127.0.0.1:8787");
    console.log(JSON.stringify(result, null, 2));
    if (!result.passed) process.exitCode = 1;
  } catch {
    console.error("Health probe configuration invalid.");
    process.exitCode = 1;
  }
}
