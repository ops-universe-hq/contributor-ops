# Production release readiness

Audit baseline: `19781f86532ba0b294045321eb7c0e09bccfcb06` (Ops Universe HQ, 2026-12-19).
Scope: public Vite site, React workspace, Express API, Supabase migrations,
workflow definitions, installation/build scripts, security contracts, and roadmap.
This is engineering readiness work, not certification of a deployed SaaS product.

## Release decision

| Surface | Decision |
| --- | --- |
| Public Pages site / fictional preview | Existing public preview; static build and content gates exercised locally |
| Local demo / developer app | Local regression and build gates exercised; isolated browser flow exercised; operator acceptance still required |
| Hosted read-only workspace | HOLD — live deployment and two-account acceptance required |
| Hosted GitHub writes | HOLD — per-user execution authorization and security review required |
| Paid plans and teams | HOLD — no verified payment provisioning, team isolation or commercial acceptance |
| Hourly radar and daily scheduling | Remain manual-only; no schedule reactivation authorized |

## Remediation in this revision

- Canonical repository and Pages metadata, environment defaults and setup docs.
- Allowlisted HTTP logging excludes auth headers, cookies, OAuth query parameters,
  response headers and error details. Request IDs are server generated.
- Stable 400/413 input errors and 409 missing GitHub connection diagnostic.
- Workspace initialization waits for authentication; private account state comes
  from protected endpoints, not public health. Changes of account remount
  the account workspace; public portfolio links derive from the user's actual slug.
- Usage reads use the same owner-scoped source as plan generation and exports.
- Disposable PostgreSQL CI includes migration 005 and tests existing and
  future tables against seeded client TRUNCATE grants.
- Staging harness self-tests belong to the normal CI gate.

## Verification and remaining gates

The designated ContributorOps Staging project was restored on 2026-12-19 and confirmed ACTIVE_HEALTHY. See the dated [staging evidence and local validation](./security/production-readiness-evidence-20261219.md). Migration 005 is now applied; all 20 public tables have RLS enabled and neither client role retains TRUNCATE. Hosted browser OAuth and real HTTP two-account acceptance remain HOLD until a first-party HTTPS origin is configured. See the [zero-cost staging runbook](./security/zero-cost-staging.md); no new hosting has been provisioned.

Local tests don't prove real OAuth, RLS through the deployed Supabase API, or
live GitHub connectivity. Review the current commit's Actions results separately. Local validation: 64 API tests, 13 staging-harness self-tests, all three TypeScript checks/builds, site and growth checks, runtime npm audit (zero reported vulnerabilities). The previous P0 commit completed GitHub CI, PostgreSQL contract, CodeQL and Pages before Actions were disabled. Do not trigger further workflows. Local route splitting reduced the main minified JavaScript entry from about 600 kB to 315.65 kB; the public-route smoke sweep passed 75 checks. The public site automated accessibility sweep passed 138 route/theme scans plus 54 documentation scans (six overlapping overview states), and four demo workspace states were scanned with zero detected violations. Keyboard-driven Chromium checks and simulated-mobile Lighthouse local acceptance are documented in the dated [local performance and keyboard evidence](./security/production-readiness-evidence-20261220.md). Manual assistive-technology accessibility, real-device/deployed performance, and deployment acceptance remain separate gates. A manual health probe and its three self-tests are available; hosted monitoring and backup/restore remain HOLD.

A further API-only table-access migration and a successful disposable PostgreSQL cold backup/restore rehearsal are documented in [local recovery and database-access evidence](./security/production-readiness-recovery-20261220.md). The recovered, expanded local PostgreSQL recovery runner and its measured receipt are documented in [21 December local evidence](./security/production-readiness-recovery-20261221.md). The new migration is **pending hosted application**; actual hosted backup/rollback capability must still be verified. The release stays HOLD.

1. Confirm all CI, PostgreSQL 16 migration contracts (001–005 and API-only access), Pages, dependency
   and code-scanning checks for the release commit.
2. Confirm dedicated staging project identity, schema migration history, advisor
   results and restricted grants. No changes against unrelated projects.
3. Configure a first-party HTTPS web/API origin, GitHub OAuth credentials,
   Supabase secrets via the server environment, and release SHA.
4. Execute the [staging acceptance operation](./security/staging-acceptance-operations.md)
   using two distinct real users. Capture redacted OAuth, route, tenant isolation,
   hosted-write denial and billing evidence; test account switching and the
   workspace startup on desktop/mobile.
5. Exercise live issue discovery, no-token and provider failures, first
   contribution walkthrough, accessibility, public portfolio privacy and
   share URLs in the real browser. Capture real screenshots.
6. Establish an operational owner, monitor errors and availability, define
   retention and alerting, verify backups and rehearse rollback before public
   hosted onboarding.
7. Follow the [production operations runbook](./security/production-operations.md) and review external contributions, preserve genuine case-study provenance,
   and collect real adoption signals. No claims of customers or conversions
   without evidence.

Use [P0 security gates](./security/P0-hosted-api-release-gates.md) for the
full security acceptance contract. Do not loosen authorization, re-enable
scheduled jobs, activate hosted GitHub writes, or connect payments to make
a checklist appear green. The legacy exact-patch workflow's old-repository
guard is intentionally not migrated: standing authorization needs independent
review before activation in this organization.
