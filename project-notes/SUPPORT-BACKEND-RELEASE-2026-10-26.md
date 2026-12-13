# Missing workplace-support routes: backend release

## Evidence and scope

The installed APK's Inbox support-updates error and Workplace support recipient error share missing live backend routes. Public probes returned HTTP 200 for `/healthz`, but HTTP 404 for `/student/workplace-support/context`, `/student/workplace-support-notices`, and the coordinator support list. No authentication token or student records were used in these probes.

## Published repair

- Prepared a clean candidate based on remote `ee8f55af35908eda38884cc50c765a9bb327db74`, excluding the dirty primary workspace and mobile changes.
- Published support-only commit `0000cdf` to `louinaquines/PATHWAY` main.
- Adds authenticated support context, report, notice, attachment and coordinator workflow modules to server registration and Docker packaging.
- Includes the required support audit-action allowlist, assignment queue hook and bounded reconciliation/attachment cleanup.
- Exact candidate tests: **24 passed, 0 failed**, using local demo Firebase emulators. Initial candidate tests detected the missing audit registrations; those were added before the passing rerun and publication.
- Added two support query indexes to the existing `pathway-57400` database. Preserved all seven existing deployed indexes; readback confirms nine total, including two support indexes. No Firestore rules were changed.
- Synthetic evidence: `tmp/support-candidate-tests.log`. Index evidence: `tmp/support-index-deploy.log`, `tmp/support-indexes-after.json`.

## Live route verification

The available isolated browser session reached Render Sign In. Opened service `srv-db4iq96i0phs73cr7au0` in the app; the user manually deployed and confirmed Live. Fresh verification at 2026-10-26T10:13:34.900Z returned HTTP 200 for health and HTTP 401 with Authentication required for all five support endpoints (student context, notices and reports; coordinator notices and reports). These previously returned 404. Evidence: `output/release/support-live-route-verification-20261026.json`.

The missing-route deployment cause is repaired. Authenticated phone acceptance still requires refreshing Inbox and Workplace support in the current installed APK; no authenticated production records were read or submitted during server verification.

No APK was built for this repair. The current installed APK already calls these endpoints and should not need a rebuild for this backend change. No production support report, email, account change, or paid-provider request was submitted during the investigation.
