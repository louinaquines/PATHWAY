# Coordinator workflow audit — October 26, 2026

## Confirmed live transport failure

The supplied screenshots use `https://pathway-57400.web.app`. Its deployed bundle points to the correct Render backend, but that origin is rejected by the live backend CORS policy. Both GET and OPTIONS receive HTTP 500 without Access-Control-Allow-Origin. Browser requests consequently fail before authentication, producing the errors across company directory, placement reviews, evaluations/clearance, and analytics.

The dedicated coordinator site is `https://pathway-portal.web.app`. Its four corresponding API preflights return 204 with the exact allowed origin; unauthenticated GETs return 401 with the same CORS header. This verifies browser transport and authentication enforcement, not authenticated record loading. No allowlist, production data, deployment, or application source was changed during this audit.

Evidence: `output/release/coordinator-public-origin-probe.json`; repeat with `node output/release/coordinator-public-origin-probe.cjs`. The probe sends no credentials and accesses no records.

The two sites also serve different bundles: portal `index-DTIQ3996.js`, older site `index-w9QqAZ3J.js`. Local current-source test results must not be represented as tests of every deployed bundle.

## Fresh local verification

- Coordinator web: 52 suites, 246 tests passed; exit 0. Includes placements, directory, sections, registrations/record helpers, requirements, journal review, messages, notifications, evaluations, clearance exports, analytics, authentication/session changes, and support UI.
- Additional coordinator analytics backend checks: 6 passed, 0 failed. Covers schedule validation, scope, credited hours, transfer during load, and unknown totals.
- Production web compilation: passed, exit 0. Existing large-chunk warning remains; this is not a functional build failure. No hosting deployment or APK build was performed.
- Full isolated backend emulator suite: running at this checkpoint; final result will be appended after completion. Fixtures use the demo project, local SMTP/asset/provider stubs, and test accounts.

Logs: `output/release/coordinator-audit-20261026.log`, `coordinator-analytics-audit-20261026.log`, `coordinator-build-audit-20261026.log`, and `backend-coordinator-audit-20261026.log` in the same directory.

## Live acceptance boundary

The owner supplied a phone screenshot showing successful coordinator sign-in at the dedicated portal. The phone session is not shared with the agent browser; no authenticated live-page inspection or live decision/messaging/delivery test is claimed. Confirm the four originally affected pages load actual records at the dedicated portal. Real student decisions and outbound communications were not exercised.

The phone screenshot shows the responsive navigation above page content. It does not establish a failed load; content is below the navigation. Small-screen navigation usability may warrant a separate design request, but was not changed as part of this functional audit.
