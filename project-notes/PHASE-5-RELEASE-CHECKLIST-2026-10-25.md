# Phase5 release preparation checklist — October 25, 2026

Phase4 follow-up: backend-only dependency remediation passed full candidate checks (122integration plus3caller tests, audit0) before local promotion. Full mobile Metro candidate exports successfully but remains unpromoted; node-forge remains unresolved. See `PHASE-4-SECURITY-CLOSURE-2026-10-25.md`. Phase5 gates below remain required; no artifact/deployment authorization is implied.

Prepared locally; no release authorization, APK, deployment, secret provisioning or real-data operation occurred. The official manuscript remains unchanged. Preparation is complete as a checklist; executing/verifying its open gates is not complete.

Executed local Phase5 results:512regression+14operations tests passed, production-only install/audit/module checks passed within documented Windows/npm-policy limits, provider private-delivery QA passed, and current-source Expo Go PDF/JPEG/PNG submission/opening passed on the connected Redmi. Selected75-file hashes match. See `PHASE-5-ACCEPTANCE-2026-10-25.md` and `output/release/phase5-local-release-evidence.json`. Full release acceptance remains blocked by the unchecked artifact/security/hosted gates below.

## Gate1 — source and security

- [ ] Resolve dependency blockers or obtain explicit, scoped residual-risk acceptance for the intended demo. Do not apply a capstone-only decision to real students.
- [ ] Verify selected source hashes against `output/release/phases-2-4-integrated-source-snapshot.json` and `workplace-release-manifest.json`; record the actual deployable revision/artifact after approved changes. These are selected-file manifests, not a full image freeze.
- [ ] Confirm backend build installs production dependencies only; inspect the final image/install graph rather than relying solely on the source Dockerfile. Audit the actual release dependencies.
- [x] Confirm locally that approval/disabled/password epoch, assignment transfer, private support, source replacement, duplicate requests, consent withdrawal and worker budgets still pass after dependency changes:512synthetic tests passed,0failed/skipped; `phase5-backend-regression.log`. Hosted/final-artifact checks remain separate.

## Gate2 — updated client and older-client transition

- [ ] Separately authorize creation of the intended client artifact when ready. Current app Android versionCode7; prepared journal-client candidate8 is a proposal, not an installed build.
- [ ] Verify the updated artifact uses backend journal submission, preserves draft text on failures, respects consent, opens workplace support and downloads only authorized attachments.
- [ ] Exercise native PDF/JPEG/PNG selection/download/open, keyboard, back/discard protection, session changes and loss/recovery of network. Expo web checks are not native-device acceptance.
- [ ] Inventory any installed older clients and deliver an update path before enforcing minimum build or removing their journal-write ability. Keep `updatedClientAvailable:false` and `enforceMinimumVersionNow:false` until evidence supports changing them.

## Gate3 — provider and operations

- [ ] Revalidate final protected-provider helper with separately authorized synthetic files: anonymous denial, authorized byte readback, revoked assignment denial, cleanup of only the test assets. No real student files.
- [ ] Verify backend host origin/CORS/health checks and secret handling without printing secrets. Keep provider keys out of public frontend variables and bundles.
- [ ] Verify scheduled attendance behavior and host sleeping/restart limitations. Do not promise immediate or continuous safety monitoring.
- [ ] Check actual backup scope and restore evidence for the release. The verified encrypted synthetic Drive backup and local emulator snapshots do not prove production recovery.

## Gate4 — approved rollout order

This is a proposed sequence; no commands in this list have been executed by this preparation.

1. Approve exact backend/client/portal artifacts, dependency disposition, rollback artifacts and synthetic acceptance scope.
2. Release compatible backend routes first, with ordinary AI processing/default worker activation still disabled. Verify public health and unauthorized/private-access rejection.
3. Release the portal and updated client, then verify the actual client against the hosted backend and the support/triage/DTR workflows.
4. Verify old-client/update readiness before a separately approved Firestore candidate migration. Current root and candidate rules deliberately differ for legacy journal writes. Verify indexes from `firestore.indexes.json`; the separate candidate configuration references the same index file.
5. Change the client contract/rules only when the migration gates are satisfied. Preserve existing records and private reads. Do not bulk-rewrite historical journals or requeue old analysis jobs.
6. Enable hosted AI processing only under a separate approved policy/configuration step, verified limits and exact-job authorization. Follow the existing hosted release package; this checklist does not register or activate its installer.

## Gate5 — rollback and acceptance

- [ ] Record previously deployed backend/portal artifacts and rules before rollout. Preserve current credentials and data; do not reset accounts or erase new reports as rollback.
- [ ] Stop new affected processing/writes using a verified read-preserving control before reverting a broken incompatible component. Do not blindly restore legacy rules after enforcing a new client contract.
- [ ] For AI work, stop admission without clearing held leases/receipts or refunding uncertain reservations; never replay uncertain provider requests automatically.
- [ ] Hosted synthetic acceptance: sign-in, requirement submission/replacement, placement gates, attendance, journal/consent, private support lifecycle, DTR verification notification, unauthorized-role denial, network retry and session/assignment changes.
- [x] Record observed local results and unresolved limitations in `PHASE-5-ACCEPTANCE-2026-10-25.md`. Release readiness still requires the open gates; a compiled build or zero runtime audit alone is insufficient.

Dependency experiment update: backend-only remediation was promoted locally after the full application candidate reported0audit findings and passed122integration tests plus3caller checks. The separate coherent Metro candidate exports successfully but remains isolated pending native compatibility; its signing dependency is unresolved. Phase5 production-only installation and provider evidence are recorded in `PHASE-5-ACCEPTANCE-2026-10-25.md`. No automatic deployment follows from these checks.
