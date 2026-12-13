# Attendance deployment — 2026-10-21 (Philippine time)

The user authorized the existing pathway-57400 project and confirmed all accounts/records are synthetic/test-only. No student records were inspected to make that confirmation; it is the user's attestation. The user then explicitly authorized backend/portal deployment and automatic scheduler setup, with no paid services or APK.

## Verified deployment

- Reviewed source pushed to louinaquines/PATHWAY main, first 7fdcd7a, then index-only correction ed9319c. Unrelated uncommitted local edits were not staged or pushed.
- Render service srv-db4iq96i0phs73cr7au0 deployment dep-dbcdh13rjlhs73bl04kg succeeded with source 7fdcd7a. Logs visibly confirmed the new Docker COPY modules and backend startup. The later commit changes only index metadata, not backend runtime code.
- Backend /healthz HTTP 200. Unauthenticated coordinator status HTTP 401. Disabled scheduler POST HTTP 503, without authenticated evaluation or record access.
- Clean reviewed portal source built in the retained attendance-schedule worktree using only whitelisted public production configuration for pathway-57400 and the live HTTPS backend. No APK built. Existing large-chunk warnings remain.
- Firebase Hosting release to pathway-portal succeeded. Live https://pathway-portal.web.app returned HTTP 200 with the reviewed index-DTIQ3996.js asset.
- Firestore rejected the two newly declared role/recipient-plus-document-name composites as unnecessary (HTTP 400). Removed only those two definitions and retried without force. Index deployment then succeeded; existing seven deployed composites were preserved. No Firestore rules deployment was performed.

Logs in primary output/release: attendance-production-build.log, attendance-index-deploy.log (initial failure), attendance-index-deploy-retry.log, attendance-portal-deploy.log. Health evidence: health-2026-10-21T15-27-36-940Z.

## Activation pending secure user handoff

GitHub ATTENDANCE_BACKEND_ORIGIN is the existing HTTPS Render origin. ATTENDANCE_DEMO_SCHEDULE_ENABLED remains 0 in GitHub. No scheduler secret was generated or displayed by the assistant. Render's environment editor has unsaved ATTENDANCE_DEMO_PROJECT_ID=pathway-57400, ATTENDANCE_DEMO_SCHEDULE_ENABLED=1, and an empty ATTENDANCE_SCHEDULE_SECRET value awaiting user entry. Existing environment values were not revealed or changed.

The user must generate a fresh 32-byte hex scheduler secret, save it to GitHub with gh secret set through stdin, paste the same value into Render themselves, and choose Save and deploy. Only after that deployment is verified should the GitHub enable variable become 1. No valid authenticated worker invocation has been made; the first actual automatic run and its notices/status remain unverified. Do not describe the schedule as active or successfully processing students yet.

Previously exposed Firebase CLI sessions were revoked with sanitized result counts. The newly authenticated account identity was checked without outputting tokens. Do not use login:list --json or print credential objects for future verification.

## Activation update — 2026-10-22 (Philippine time)

The user generated the shared secret, saved it to GitHub, and confirmed saving/deploying it in Render. Verification found the GitHub secret name present (no value read), workflow attendance-risk.yml active (ID 391862010), and the deployed scheduler endpoint returning HTTP 401 without a token rather than the disabled HTTP 503. This verifies the backend's configuration guard and authentication boundary, not that both secret values match.

Set GitHub ATTENDANCE_DEMO_SCHEDULE_ENABLED from 0 to 1 and read it back as 1. Automatic scheduled execution is now enabled. No manual dispatch or valid authenticated manual evaluation was performed; the user requested automatic checks only.

The latest visible scheduled runs 39692489153 and 39667776974 were skipped before activation. No successful post-activation automatic run has been observed yet. Wait for a naturally scheduled execution before claiming end-to-end processing, matching secrets, generated notices, or updated coordinator last-success status. Free-host/scheduler delays remain possible.
