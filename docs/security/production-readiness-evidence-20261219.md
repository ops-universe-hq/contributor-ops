# Production readiness progress — 19 December 2026

Baseline commit: `91e32c03f7910b886c47a324d6ee9b38009de711`.
GitHub Actions remains repository-disabled. The four earlier workflows on this
baseline (CI, CodeQL, Pages, hosted API migration security) completed successfully
before the disable policy was saved. New validation runs are local only.

## P1 — staging database (verified subset)

- Designated project `tckrlgsercznivfayffb`, originally inactive, restored to
  ACTIVE_HEALTHY; no new project or paid resources provisioned.
- Initial inventory: migrations 001–004, 20 public tables, every table RLS
  enabled, zero application rows reported.
- Applied committed migration 005; inventory confirmed all five migrations
  including version `20261219154843`.
- Verified effective client TRUNCATE privileges: 0 of 20 tables.
- Executed committed 003/004 contract in a single rollback-only transaction
  with two synthetic auth fixtures: OAuth identity uniqueness, owner state,
  service-only privileges, forbidden client subscription mutation, restricted
  trigger execution, and profile/subscription provisioning checks passed.
- Executed 005 contract including a temporary future table and rollback.
  Independent cleanup query confirmed zero auth/profile/subscription fixture
  records and no future test table remained.
- Pre-migration advisor inventory: six INFO default-deny server-only RLS
  tables; zero health findings. No policies were added or weakened.
- These SQL checks are not actual authenticated browser OAuth, live PostgREST
  sessions, or end-to-end HTTP tenant isolation. Hosted acceptance remains HOLD.

## P2/P3 — local application and public site

- Public website route code-splitting: initial main minified JS 599.75 kB to
  315.65 kB (~47% smaller); route loading status and recovery on chunk failure.
  Docs article renderer now loads separately. This is output size, not an
  observed real-network latency improvement.
- Headless Chromium browser smoke: 23 public routes including unknown route,
  at 1366x768, 390x844 and 320x640, plus demo completion and restart at every
  size: 75 checks, zero failures. All non-loopback requests blocked. No real
  contribution or account action was performed.
- 62 API tests and 11 staging harness tests passed; TypeScript checks, all
  builds, site and growth gates passed locally.
- Actual browser accessibility audit, live discovery, profile publication and
  deployed multi-user workflow remain unverified.

## P4 — operational engineering

- Separate database readiness probe, 3-second abort timeout and coalesced
  cached requests; verified 200 healthy mock and 503 unavailable mock paths.
- Graceful SIGTERM/SIGINT shutdown path; bounded 15-second drain.
- Documented local-only acceptance, monitoring, backup and rollback gates in
  [production operations](./production-operations.md).
- No externally deployed monitoring or restore/rollback rehearsal yet.

## P5 — certification decision

HOLD. A first-party HTTPS staging origin/deployment, two real accounts, OAuth
negative scenarios, live issue discovery and hosted workflow evidence, accessibility
audit, operational monitoring, backup/restore and rollback evidence remain required.
Do not re-enable Actions, scheduled jobs, GitHub writes or payment features.

### Local workspace acceptance follow-up

- Fixed free-tier startup requesting an entitlement-restricted contribution-run
  endpoint, and a cold-start demo JSON race. Demo reads no longer create
  fallback files; atomic file replacement prevents partial JSON visibility.
  This does not make concurrent read-modify-write operations transactional.
- Added status/empty-state, keyboard skip navigation, reduced-motion and form
  label improvements; hosted pricing does not offer mock plan switches.
- 63 API tests passed, including a fresh-storage/concurrent atomic-write
  regression. The compiled API and workspace were exercised in a disposable
  loopback fixture with no GitHub token, no external network requests from
  the browser and no live payment or GitHub mutation.
- Reusable workspace acceptance: `scripts/workspace-browser-acceptance.cjs`.
  It requires Playwright, axe-core and a fresh local demo server. Optional
  environment variables: PLAYWRIGHT_MODULE, AXE_MODULE, CHROMIUM_PATH and
  WORKSPACE_ACCEPTANCE_URL. Use only a disposable copy of compiled
  apps/api/dist and apps/web/dist, with a linked node_modules and empty data/
  directory, run with a clean environment (STORAGE_MODE=demo, PORT=4190,
  API_HOST=127.0.0.1). The test mutates and deletes synthetic data only.
- No existing Railway project was available to reuse; no new hosting was
  created. The external HTTPS/OAuth, payment, monitoring, recovery and
  production certification gates remain HOLD.
- Final browser rerun: 11/11 functional/viewport/denial checks passed, zero
  JavaScript page errors, and zero axe WCAG 2/2.1 A/AA violations on the four
  scanned states (dashboard, pricing, portfolio editor, proof of work).
  This is not a full accessibility certification.

## P1/P3/P4 follow-up (2026-12-20 IST)

- Restricted served SPA connection CSP to self and configured Supabase origin,
  protected responses and OAuth callback are no-store. Hosted startup rejects
  external-write automation flags and invalid callback origins.
- Session initialization and sign-out, error recovery and onboarding callback
  status races improved. A synthetic hosted browser run before the environment
  restart passed OTP failure/retry, session restore and logout; no real
  OAuth or live Supabase authentication is certified.
- 64 API tests and 13 staging harness tests passed again after reconstruction
  in the persistent checkout. Real loopback HTTP against fake Supabase verified
  session revocation for A without affecting B, readiness 200→503→200,
  liveness during dependency failure and normal SIGTERM exit.
- Explicit exact one-origin temporary staging option added. No payment or
  infrastructure provisioned; readiness, project identity, commit and separate
  mutation consent remain mandatory.
- Initial website sweep across 138 page/theme states found 160 rule/page
  instances in four categories. Fixed search name, code scroll keyboard
  accessibility, demo progress semantics and docs contrast. The pre-restart
  corrected sweep verified zero findings in all 69 dark-mode states; full
  post-restart sweep is required before claiming all combinations pass.
- Live OAuth, two genuine staging users, hosted backup/restore and monitoring
  remain HOLD. No workflow activation.

### Post-restart browser and local operations acceptance (2026-12-20 IST)

- Restored checkout: API 64/64 and staging harness 13/13 passed. All
  three TypeScript/build gates, public site quality 76/76 and growth 21/21
  passed. Public site functional browser sweep 75/75.
- Public route axe sweep: 138 scans (23 routes including not-found, six
  mode/palette combinations), zero detected WCAG 2/2.1 A/AA violations.
  Additional documentation sweep initially found code contrast and scrolling
  defects; corrected code colors, keyboard focus and hash-router heading
  links, restored Architecture sidebar entry and handled inline-code headings.
  Final docs sweep: 54 scans (overview plus eight articles, six combinations),
  zero detected violations; all TOC targets resolved, heading click/reload
  focus verified in each theme. 192 total scan executions, with six overlapping
  overview states; not manual WCAG certification.
- Actual compiled demo browser flow: 11/11, zero page errors, no violations on
  the four scanned states. Synthetic hosted auth browser flow: 5/5 checks,
  zero page errors; OTP refusal/retry and session restore/sign-out against a
  loopback mock, not live OAuth.
- Added credential-free manual health probe with three passing self-tests.
  Local compiled demo probe returned HTTP 200 on /api/health and /api/ready.
  Operational and staging harness tests: 16/16. No continuous monitoring
  service installed or scheduled.
- Reproducible scripts: scripts/site-accessibility-acceptance.cjs,
  scripts/auth-browser-acceptance.cjs and scripts/health-probe.mjs.
  All external services blocked during browser acceptance; no paid resources,
  live account authentication, external writes or workflow activation.
