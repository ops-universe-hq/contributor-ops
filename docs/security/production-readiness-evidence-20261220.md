# Local keyboard and Lighthouse acceptance — 2026-12-20 (IST)

Baseline source revision: `19149666901342066f116dfbbecba0586f6c453f`.
Scope: public site only. The baseline already contained the API, staged migration,
demo, and automated accessibility evidence in the [previous evidence record](./production-readiness-evidence-20261219.md).
No previous release gates are waived.

## Keyboard navigation

An actual Chromium keyboard regression exposed two issues: Tab could leave
the search dialog at its last control, and the mobile navigation toggle
preceded page content in keyboard order rather than leading into its already
earlier-in-DOM navigation links. The corrections wrap forward/reverse focus
inside the search dialog, focus the first visible mobile menu item upon
opening, and move focus to main content upon mobile route selection.

Final built-site acceptance: 13 checks, 240 forward/reverse search focus
traversals, zero focus escapes at 1366×768, 390×844, and 320×640.
Checks include skip-to-main, appearance selection and Escape, Ctrl+K search,
populated and zero-result dialog states, mobile navigation opening, Escape,
and route selection. The test blocked all non-loopback browser requests.
See `scripts/site-keyboard-acceptance.cjs`.

## Simulated mobile performance

Lighthouse 12.8.2, local Vite production preview, Chromium headless,
simulated mobile throttling, one run per configured route. The baseline
showed layout shift of approximately 0.4046 in all seven lazy-loaded
routes. Lighthouse identified the footer moving from the short loading
placeholder to below the page content. Reserve viewport height specifically
for the in-flight lazy route status, not the error state. No budgets changed.
The new offline runner reads the exact existing configured thresholds
(performance 0.80, other categories 0.90), checks the requested/displayed URL,
and rejects non-local responses. HTTPS requests are blocked; attempted
external fetches are accepted only as failed zero-byte records.

| Route | Baseline performance | Corrected performance | Accessibility | Best practices | SEO | FCP (ms) | LCP (ms) | TBT (ms) | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| home | 0.98 | 0.98 | 1.00 | 1.00 | 1.00 | 1808 | 1962 | 53.0 | 0.0000 |
| demo | 0.77 | 0.97 | 1.00 | 1.00 | 1.00 | 2018 | 2228 | 33.0 | 0.0000 |
| launch | 0.78 | 0.97 | 1.00 | 1.00 | 1.00 | 2022 | 2238 | 39.5 | 0.0000 |
| adoption | 0.78 | 0.94 | 1.00 | 1.00 | 1.00 | 2169 | 2475 | 127.5 | 0.0000 |
| showcase | 0.78 | 0.97 | 1.00 | 1.00 | 1.00 | 2022 | 2239 | 40.5 | 0.0000 |
| contribute | 0.76 | 0.97 | 1.00 | 1.00 | 1.00 | 2010 | 2216 | 37.0 | 0.0000 |
| try | 0.79 | 0.98 | 1.00 | 1.00 | 1.00 | 1931 | 2057 | 25.0 | 0.0000 |
| quality | 0.78 | 0.97 | 1.00 | 1.00 | 1.00 | 1932 | 2210 | 26.5 | 0.0000 |

8/8 routes met all unchanged Lighthouse thresholds. All seven deep-route
CLS values fell from approximately 0.4046 to 0 in this controlled run.
Two attempted GitHub API requests on Adoption were blocked (no response,
zero bytes); all actual network responses were local. The route therefore
exercised the metrics-unavailable state, not live GitHub metrics.

Site production build, 76/76 site quality checks, and 21/21 growth integrity
checks passed. No API, database or workflow files changed in this revision.

## Explicit limits / release decision

Local keyboard testing is not a manual screen-reader or physical-device audit.
Simulated Lighthouse scores are not deployed performance or field Core Web
Vitals. Hosted HTTPS, genuine OAuth, real two-account tenant isolation,
live-browser acceptance, hosted monitoring, tested backup/restore, rehearsal
of hosted rollback and release-commit external CI remain HOLD. No new
resources or payments were provisioned; no workflows or scheduled jobs
were enabled or manually triggered.
