# Local sequential rules rollback — October 24, 2026

## Scope

Test-only change to PATHWAY-backend/security-tests/workplace-cutover-candidate.test.js. No application code, rule-file contents, deployment configuration, credentials, API calls to Anthropic, APK or production records changed. Existing user changes are preserved; no Git commit or push in this step.

## Actual scenario

The test uses the real backend submission installer and a local Firestore emulator under demo-pathway-security. It installs current rules, switches to the separate backend-only candidate, then restores the original rules in that same emulator project without clearing data between phases.

It proves these selected contracts:

1. Current rules allow an eligible synthetic legacy journal write. A backend submission with current consent atomically creates one journal, receipt and queued job.
2. Candidate rules deny a legacy write but preserve owner reads. Existing journal/receipt/sequence/job snapshots remain unchanged. Replaying the first backend request returns its existing result; a distinct backend request can still create a second queued job.
3. Restoring current rules leaves all captured journal, pending-job, receipt, sequence and seeded accounting/stop records unchanged. A legacy direct write becomes possible again but does not create analysis jobs, receipts or sequence changes. The original backend receipt remains recoverable.
4. Both on-disk rule files remain byte-identical to their initial contents.

Accounting/stop records in this test are explicitly seeded synthetic preservation sentinels, not fresh paid reservations or a runtime-generated uncertain request. Separate hosted-runtime tests cover the authority logic. No worker/provider is invoked by the new test. Restoring legacy writes without queue creation is a limitation of rollback, not reliable automatic analysis for older clients.

## Verification

Focused command inside demo Auth/Firestore emulators: `node --test --test-concurrency=1 security-tests/workplace-cutover-candidate.test.js`.

Observed result: 2/2 passed, no failures/skips/cancellations, 10691 ms; script exit 0. Evidence: output/release/workplace-rules-rollback-2026-10-24.log.

This adds coverage for existing behavior; no production implementation was added and no new feature RED-to-GREEN claim is made.

Affected regression: 32/32 passed, no failures/skips/cancellations, 74854 ms, script exit 0; output/release/workplace-rules-rollback-regression-2026-10-24.log. This covers submission, consent, mobile helpers, candidate rules and hosted authority; it is not the full backend suite and counts overlap the focused runs.

Independent read-only review found an Important gap: snapshots could accept altered accounting as a new baseline. Added literal seed comparisons after both backend-submission phases. Regraded the journal-count-only finding as Important coverage and added comparison of all prior journal contents after the restored legacy write. Final strengthened focused test: 2/2 passed, no failed/skipped/cancelled tests, 10426 ms, script exit 0; output/release/workplace-rules-rollback-final-2026-10-24.log. The 32-test run preceded these final assertion-only changes; do not call it a post-fix full regression. Syntax and scoped diff checks passed; Git emitted only its CRLF-normalization warning.

Deferred minor: explicitly replay the second, candidate-created request after restoration. Its saved receipt is currently compared byte-for-data across restoration, while executable replay covers the original request. This does not prove every native retry path.

Ruling on review boundaries: production authentication, deployment, worker/provider behavior and asynchronous triggers remain outside this fixture. It uses test middleware and does not install scheduling. No hosted/native readiness claim follows; those remain release gates.

## Remaining release limitations

An emulator rules swap is not deployed rollback, authenticated hosted scheduling, installed old/new native-app acceptance, independent backup restoration, or full staff-write-path inventory. It cannot authorize cutover or clear any live stop. Broader detection validation and explicit release approval remain separate gates.
