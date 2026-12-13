# Synthetic cutover safeguard rehearsal — October 24, 2026

## Verified result

31/31 tests passed, zero failed/skipped/cancelled, 77006 ms. Firebase CLI reported script exit 0 and emulator shutdown. Only local demo Firebase projects and synthetic records were used. Hosted-runtime tests inject fake provider responses; no paid Claude calls or production changes.

Evidence: output/release/workplace-cutover-rehearsal-aligned-2026-10-24.log.

Test command inside the isolated Auth/Firestore emulator session:

`node --test --test-concurrency=1 security-tests/student-journal-submission.test.js security-tests/workplace-journal-consent.test.js security-tests/workplace-cutover-candidate.test.js security-tests/journal-submission-mobile.test.js security-tests/workplace-hosted-runtime.test.js`

The session used demo-pathway-security, active firebase.json with local ports 8080/9099, PATHWAY_FIRESTORE_PORT=8080, and demo project environment identifiers. The candidate rules test uses its own demo-pathway-cutover-candidate project. No deployed rules were loaded or changed.

## What passed

- Consent off saves journals without an analysis job; current consent queues one inert job atomically. Replayed requests recover the same receipt, while changed payloads and stale edits conflict.
- Submission helper retains request identity after uncertain responses without a direct-write fallback; consent retry preserves its choice identity.
- Withdrawal and stale consent revisions prevent future sharing. Consent audit failures roll back; account, placement and password checks reject invalid submissions.
- Current local rules preserve the tested legacy direct-write path and owner reads, while private operational collections deny client access.
- The separate candidate preserves owner reads but denies direct create/update/delete by both students and administrators. This is intentional incompatibility: an available updated client and approved transition must precede actual rule cutover.
- Durable local authority preserves reservations through lost acknowledgements, refuses duplicate sends on restart, stops at daily ceilings and quarantines expired sending jobs while remaining stopped.
- The candidate test checks active firestore.rules bytes remain unchanged. No application code or active rule configuration changed in this rehearsal.

## Interrupted launch and warnings

The first launch was interrupted and is not counted as passing. Inspection found a test default of 8180 versus the chosen emulator port 8080; the completed launch explicitly aligned those ports. Its historical log is workplace-cutover-rehearsal-2026-10-24.log. Expected PERMISSION_DENIED messages in the successful log belong to negative rules assertions. Metadata lookup warnings appeared, but the completed run passed against local emulators; they are not service-outage evidence.

## Remaining boundaries

This is a safeguard/component rehearsal, not an end-to-end native old/new installed-app test or full operational rollback. It does not exercise a sequential deployed-rules swap and restoration, native offline/restart draft persistence, staff UI write-path inventory, hosted authenticated scheduling, real backup restoration, or production rollback.

Next local implementation work: add one explicit current-rules → candidate → current-rules rollback scenario, checking that backend-submitted records, pending jobs and accounting survive, and that restored legacy writes do not silently create analysis jobs. Keep the provider fake and all projects demo-only. Do not mark rollbackRehearsal, legacyClientTransition or boundedRecoveryAndScheduler verified for release solely from this test run.

No deployment, APK, source journal deletion, email, credentials displayed or new paid request. The original twelve-example model evaluation remains separate evidence.
