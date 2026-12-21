# ContributorOps production operations and release HOLD

This runbook is for owner-controlled staging/production hosting only. GitHub Actions
is disabled by the maintainer until all phases pass and explicit reactivation
approval is given. Do not trigger workflows, automate GitHub external writes,
schedule discovery or enable payments. Use local build/test commands.

## Local release checks

Run in a clean checkout with Node 22 or an explicitly supported newer version:
`npm ci`, `npm run test:api`, `node --test scripts/staging-acceptance.test.mjs`,
`npm run typecheck`, `npm run build:all`, `node scripts/site-quality.mjs`,
`npm run growth:quality`, and `npm run security:audit:runtime`.
For website browser acceptance use a loopback-only static preview at the Pages
base path. Install Playwright outside the committed dependency tree, or use an
existing installation. Run `node scripts/site-browser-acceptance.cjs` with
`SITE_ACCEPTANCE_URL` set to the local preview URL and optionally
`PLAYWRIGHT_MODULE` / `CHROMIUM_PATH`. The runner rejects non-loopback origins
and blocks third-party requests. Verify its full report; browser smoke coverage
is not equivalent to a WCAG audit or hosted account acceptance.

## Service configuration and monitoring

- Use same-site, owner-controlled HTTPS origins and the designated staging
  project; configure server-side secrets in the deployment secret store.
- `GET /api/health` = liveness; `GET /api/ready` = readiness (200 only when
  the hosted database probe succeeds; otherwise 503). Readiness checks use a
  bounded database request, coalesce concurrent checks and cache for five seconds.
  Never include credentials, tenant data or provider errors in probes.
- Monitor liveness, readiness, HTTP 5xx proportion and latency. Proposed initial
  alerts: two consecutive failed probes, 5xx > 1% over 5 minutes with at least
  20 requests, p95 latency > 2 seconds over 5 minutes. Validate thresholds in
  staging and tune based on actual traffic; these are not measured SLAs.
- Keep structured logs with request IDs, route paths and statuses. No auth headers,
  cookies, bodies, OAuth queries or raw provider errors. Define restricted access
  and a 14-day initial staging retention policy with the hosting owner.
- Confirm deployed SHA through `/api/meta` and verify readiness before traffic.
  On SIGTERM/SIGINT the server closes idle connections and allows active requests
  up to 15 seconds to finish before a nonzero forced shutdown.

## Rollback and backup gates

1. Record last known-good app SHA, deployment image/artifact digest, Supabase
   migration history, environment variable names (not values), and owner.
2. Before a schema change, verify restore capability and the existing backup
   policy on the isolated project. Free tiers may not include automated backups;
   document actual backup/restore capability, never assume it.
3. If readiness or authorization fails, stop rollout, route no additional
   traffic, redeploy the exact prior artifact, and rerun health/readiness,
   metadata, authentication, and tenant-isolation probes.
4. Never apply a destructive reverse migration automatically. If old app
   compatibility fails, keep hosted access on HOLD and obtain a reviewed
   forward fix or verified backup restore procedure. Test restore in isolation.
5. Capture observed timestamps, status codes, previous/current SHAs, backup
   receipt, restore result and sign-off. Do not record credentials or private data.

These are implementation and operator procedures, not evidence of a deployed
monitoring service, an exercised hosted rollback or a successful backup restore.
All three still require actual staging acceptance before release.

### Additional browser checks (local, optional)

Install Playwright and axe-core separately from the committed dependencies,
or use existing installations. For the built site served at a loopback URL:

- `node scripts/site-accessibility-acceptance.cjs` scans the 23 public route
  states in both modes and all three palettes.
- `SITE_ACCEPTANCE_DOCS=1 node scripts/site-accessibility-acceptance.cjs`
  scans the documentation overview and eight articles and tests heading links.
- `node scripts/auth-browser-acceptance.cjs` builds the workspace against a
  synthetic loopback identity service, launches the compiled local API and
  exercises OTP denial/retry and sign-out. Run in a clean checkout without
  local Vite environment files, after compiling the API. It does not use real
  credentials or contact GitHub or Supabase.

Use `PLAYWRIGHT_MODULE`, `AXE_MODULE`, `CHROMIUM_PATH`, and
`SITE_ACCEPTANCE_URL` to specify local tooling if needed. Automated axe results
do not replace manual keyboard/screen-reader or actual hosted OAuth acceptance.

Run `npm run test:ops` for offline staging/health probe regressions. Run
`node scripts/health-probe.mjs http://127.0.0.1:8787` for a single manual
liveness/readiness check (or use the approved staging HTTPS origin). It reports
HTTP statuses, latency and success only and exits nonzero on failure. It does
not schedule requests, transmit credentials or configure paid monitoring.

### Keyboard and local performance acceptance

With the same local preview, run
`node scripts/site-keyboard-acceptance.cjs`. This exercises skip-link focus,
appearance controls, search dialog focus cycling (including no results),
and mobile navigation open/select/Escape at three viewport sizes.

For performance, install Lighthouse 12.8.2 outside the repository (or use an
existing installation); set `LIGHTHOUSE_CLI` to its absolute
`lighthouse/cli/index.js` path and `CHROME_PATH` to a local Chromium binary.
Run `node scripts/site-lighthouse-local.mjs` with the loopback preview URL in
`SITE_ACCEPTANCE_URL`. The runner reads routes and thresholds from
`lighthouserc.json`, uses simulated mobile throttling, blocks HTTPS requests,
rejects non-local network responses (records blocked HTTPS attempts only),
and reports scores and key timing metrics.
It removes temporary reports, does not upload results or invoke LHCI/GitHub
Actions, and fails if any route misses the configured score thresholds.
This measures the local build, not deployed Pages performance, real mobile
hardware, or real-world user Core Web Vitals.

### Disposable PostgreSQL recovery and privilege acceptance (local only)

Use a non-root execution account with a PostgreSQL 16 or 17 distribution installed
locally, the `pg` Node driver installed outside the repository, and `tar`.
Set `POSTGRES_BIN` to the absolute directory containing `postgres`,
`initdb` and `pg_ctl`, and `PG_MODULE` to the absolute installed `pg`
module path. Run `node scripts/postgres-recovery-local.mjs`. When required
by the local binary distribution, configure its library path before running.
The script creates two isolated disposable local database directories and a
loopback-only listener with an ephemeral password, demonstrates the unsafe
baseline, rehearses migration rollback and checks ACLs, policy definitions
and synthetic data, then applies all reviewed migrations, verifies role contracts, simulates
loss of synthetic fixtures, restores an independently extracted cold archive,
and verifies data and grants. It does not accept a database URL or use hosted
credentials, upload archives, schedule operations or run Actions. The
archive checksum and elapsed restore time describe that individual synthetic
rehearsal, not production RPO/RTO. Never use a live database directory for
this procedure. Hosted backup and restore still require their own evidence.
