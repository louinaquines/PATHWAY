# Split-readiness local integration checkpoint

## Scope

Implements the approved readiness-gate design locally, with a separate worker interlock and unchanged absolute operator-stop flag. No hosted listener, scheduler, migration, operator rearm, APK, paid provider request, production mutation or email is installed/performed.

`createReadinessWorkplaceComposition` builds one shared private gate, runtime and authenticated wake authority. The gate requires explicit enablement and the split protocol. Legacy authority and runtime both refuse split controls rather than falling back. Existing v1 controls remain on their existing path; a stopped v1 record is never upgraded or cleared.

## Behavior implemented

- Atomic wake-receipt/job-pointer/interlock admission after current account, placement, source, consent, cutoff, due-time, worker-lease and both attempt-store checks.
- Successful provider output uses existing validation/accounting safeguards. Fresh acknowledged final verification may create only a same-process private successor permission. The durable worker interlock remains held; operator state does not change.
- Confirmed-unsent settlement atomically records safe-unsent receipt outcome and an `unsent-wait` interlock. Only acknowledged same-process permission can retry that exact unchanged job with a fresh wake ID when due. UTC rollover does not erase old daily totals or attempts.
- Restart, uncertain acknowledgement, operator revision change, invalid output, source change, expired ownership or unknown storage/clock failure cannot reconstruct permission from stored records.
- No operator `stopped:false` write, epoch reset, budget refund or receipt deletion is used to progress work.

## Review and evidence

One independent read-only review found two Important bugs: successor admission could outlive its predecessor deadline during awaited reads, and legacy authority could consume a split receipt before runtime refusal. Both reproduced RED in `workplace-readiness-review-red.log` and passed in the subsequent 37/37 affected integration run. A further author-found swallowed source-read exception reproduced RED in `workplace-readiness-source-red.log`; storage/clock exceptions now invalidate private permission rather than becoming normal recoverable refusal.

Final observed test totals will be recorded after the running verification finishes. Earlier focused results are overlapping and must not be added together. The prior 358-test suite belongs to the previous implementation and is not evidence for this protocol.

Deferred review coverage: the full split-path acknowledgement/concurrency matrix is not exhausted, particularly successful-finalization acknowledgement loss and concurrent same-instance recovery. Existing v1 tests and current split admission/settlement acknowledgement tests do not substitute for those exact cases. No second independent review is claimed.

## Operational limitations

This is not deployment approval, durable restart recovery or school-wide readiness. Private capabilities are deliberately process-local. Hosted operator authentication/integration, migration planning and explicit rollout authorization remain separate. Direct identical console writes are not an operator-stop protocol; use the revision-advancing stop API or emergency `enabled:false` disablement. Existing controls/data were not migrated.

Git whitespace verification was denied by filesystem access in this turn; no successful final Git check is claimed. JavaScript syntax and actual emulator evidence are reported separately.

## Final observed verification

- Focused final split gate/flow run: **18/18 passed**, zero failures/skips, exit0 (`output/release/workplace-readiness-final-local.log`).
- Complete backend `npm test`: **376/376 passed**, zero failures/skips, exit0, approximately 693 seconds (`output/release/workplace-readiness-full-backend.log`). This run includes the final source-read uncertainty correction and both independent-review regressions; the log explicitly records all three passing.
- `node --check` passed for the gate, runtime, authority and both new test files. No successful final Git whitespace check is claimed.
- One independent read-only review; both Important findings fixed test-first and verified in the full suite. The author-found source-read exception issue was likewise reproduced RED and verified GREEN. No second independent review was performed or claimed.

Local handoff/recovery integration is implemented and verified for these cases. The exhaustive planned split-path acknowledgement/concurrency matrix is not complete; the specific deferred review cases above remain. The source manuscript was not edited; implementation wording is recorded in the manuscript addendum only. Nothing is deployed or migrated; real operational rollout still needs separate review and authorization. No commit, push or merge occurred.

Follow-up: the two specifically deferred split-path cases (lost successful worker-finalization acknowledgement and concurrent same-instance due recovery) now have dedicated tests and passed 2/2 in `output/release/workplace-final-two-safety-tests.log`. Their closure and the subsequent hosted/client/rules local preparation package are recorded in `WORKPLACE-ITEMS-1-2-3-RELEASE-PACKAGE-2026-10-24.md`. This supersedes the earlier two-case deferral, not the operational deployment limitations or an exhaustive-concurrency claim.

The follow-up complete backend run subsequently passed389/389 with zero failures/skips (`output/release/workplace-items-1-2-3-full-backend.log`). The two named safety gaps are closed. Hosted handlers/operator-stop and client/rules release preparation remain uninstalled/unbuilt/undeployed as documented in that release package.
