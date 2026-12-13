# Multi-job execution checkpoint — October 24, 2026

Plan: `2026-10-24-WORKPLACE-MULTI-JOB-PLAN.md`.

## Task 1 finding: operator-stop authority is unresolved

Inspection confirms that `workplaceHostedRuntime.js` currently owns the only application writer to `workplaceHostedControl/control`. It writes `stopped`, `stopSession`, and `stoppedAt`; there is no protected operator-control API or monotonic revision contract.

A console/Admin SDK operator write of `stopped: true` may preserve the worker's existing `stopSession`. Checking that session alone would then allow successful completion to clear an operator's stop. Client Firestore rules cannot enforce an Admin SDK revision protocol.

Per Task 1's explicit safety gate, successful automatic release has not been implemented or enabled. Existing one-shot behavior is unchanged. Tasks 2 and 3 remain pending; no new verification pass or completion claim is made.

## Recommended resolution

Use Firestore's server-assigned document update time as the ownership fence, rather than relying only on a manually incremented revision. Capture the exact acknowledged version after acquiring the interlock. Release in a transaction only when the current snapshot has that exact version, plus all planned job, consent, source, accounting and day checks. Any intervening control write—including an identical operator stop—must invalidate release.

This is a proposed amendment to the approved monotonic-revision design, not an implemented guarantee. Before implementation, verify the Admin SDK timestamp/update-time behavior against the local emulator, including same-value writes, competing writers, transaction retries and lost acquisition acknowledgements. If those checks cannot prove the fence, retain the stop and require a protected operator-control protocol instead.

## Scope preserved

No application code, deployment, APK, provider request, production record, budget, receipt, control state, secret or active phone-demo data was changed by this checkpoint. Existing unrelated working-tree edits were preserved.

## Continued execution (local only)

The user authorized continuation after this checkpoint. Application and test changes are now in progress; the previous scope paragraph describes the initial checkpoint only.

Ruling: replace the proposed manually monotonic control revision with the server-assigned acknowledged CAS write version. Acquisition uses `DocumentReference.update` with `lastUpdateTime` from the initial control snapshot and retains the returned `WriteResult.writeTime`, never a later reread that could absorb an intervening operator write. Every continuation/release transaction must match that exact version. Cost if wrong: an operator stop could be cleared; same-value writes and lost acknowledgements require explicit regression coverage before acceptance.

Pre-flight: Task 2 must consume the final Task 1 control-mode/version contract. No delivery-recovery implementation is accepted until its exact protocol has been documented and tested. Existing one-shot receipt behavior remains unchanged meanwhile.

Task 1 RED: the new successive-job and missing-mode tests failed against the original runtime, as expected (`output/release/workplace-multi-job-red.log`). The emulator startup initially required sandbox escalation; no service outage is inferred.

Task 1 additional RED: lost finalization acknowledgement produced a processed job but incorrectly released the stop (`output/release/workplace-multi-job-intermediate.log`). The runtime now retains a local uncertainty flag for rejected worker transactions, including errors the worker catches internally. Such an invocation cannot release its interlock.

Independent review identified two Important flaws in the first prototype: a release acknowledgement could be lost after `stopped:false` committed, and time authorization could expire during release reads/commit. A compensating stop is not a sufficient guarantee because it can fail too.

Ruling: replace durable interlock release with stop-preserving, same-process handoff. Successful finalization is verified by a read-only transaction; only after its acknowledgement and fresh time/day checks does the existing runtime instance retain a private in-memory permit bound to the exact acknowledged stop version, session, UTC day and lease deadline. No release writes `stopped:false`. A following job consumes this permit and CAS-replaces the still-stopped interlock with a new stopped session. A new runtime instance/restart has no permit and remains stopped. Cost: restarts and expired handoffs require explicit operator review rather than automatic continuation. This is intentionally narrower than durable multi-job scheduling.

The release transaction rechecks time/day/pricing after awaited source reads; post-transaction checks must also succeed before any permit is retained. A lost read acknowledgement, failed worker transaction, cancellation, source/consent change, invalid output, overflow or operator write cannot create a usable handoff. Reviewer minors covered by additional CAS-ack and between-job same-value-stop tests; additional commit/read timing coverage is tracked below.

Correction to the initial version-only ruling: the emulator run found that an unchanged-value write is not a reliable document-version fence. A commit's write time alone must not be treated as evidence that an identical operator write changed the snapshot version. The protected operator API is required after all.

Final local control contract:

- Opt-in requires `successfulNextJob: true`, `operatingMode: successful-next-job-v1`, `stopProtocol: operator-revision-v1`, and a nonnegative safe-integer `operatorRevision`. Missing/malformed controls refuse before reservation.
- `workplaceHostedControl.js` provides an uninstalled, default-off internal `stop()` dependency. Each authenticated operator integration must call this helper: it transactionally advances `operatorRevision` and changes the stop session even if already stopped. The helper itself is not a public authenticated endpoint. No endpoint has been installed.
- Direct console/Admin SDK writes of only `stopped:true` are NOT a supported operator-stop protocol in multi-job mode. Emergency console disabling must change `enabled` to `false`. This operating contract and operator integration must be established before any hosted enablement; no IAM or production settings were changed here.
- Runtime checks both operator revision and acknowledged CAS snapshot version. The stored control stays stopped throughout successful same-process handoffs. Restarts have no private permit and cannot continue automatically.

Ruling: require the protected revision API in addition to server version fencing; the earlier version-only proposal is superseded. Cost if operators bypass the protocol with identical direct writes: that intent is not observable, so it cannot invalidate a handoff. Multi-job mode therefore remains local preparation, not approved for hosted installation without its operator integration.

## Task 2 implementation brief (local implementation; composition blocked)

Execution started after the user's next-step authorization. Concrete interface: `createWorkplaceWakeAuthority({recoverUnsent:false,...})` adds optional internal `settleWake({jobId,wakeId})`; the adapter awaits it only after a valid exact-job runtime response. Default one-shot claims and the two-field HTTP body stay unchanged.

Ruling: safe-unsent settlement is not enough by itself to authorize recovery. The same authority instance must hold the acknowledged settlement privately in memory, bound to the last wake, source fingerprint and control version. Unknown claim/settlement acknowledgements or restarts have no such permit and remain consumed. Cost: clearly unsent jobs do not auto-recover across process restarts. This preserves the approved conservative uncertainty rule without an endless acknowledgement handshake.

Recovery-mode proof reads both permitted attempt identities (1 and 2) in both accounting stores, requires queued/zero-attempt/unleased state, unchanged job/source/consent fingerprint, unchanged enabled/unstopped revision-protocol control, valid cutoff and a due time that has arrived for reclaim. Settlement may record a future daily-limit due time but cannot bypass it. No provider records or counters are deleted/refunded. Recovering a job under a stopped control is deliberately refused; this authority never manufactures the runtime's same-process handoff.

Task 2 RED evidence: `workplace-unsent-red.log` caught missing safe-unsent settlement/recovery. `workplace-unsent-claim-red.log` caught reuse of a private recovery permit after an uncertain claim; that permit is now consumed before awaiting the transaction and restored only after an acknowledged refusal, never after an exception.

Blocked composition change: `workplace-unsent-composition-red.log` showed that recovery-enabled authority refuses a distinct next job while the runtime's persistent stop remains set. Automatic safety review rejected a patch permitting first deliveries under stopped controls as weakening the stop boundary. That patch was NOT applied or bypassed. The safe alternative is retained: all recovery-enabled claims require an unstopped control; default one-shot authority still composes with the runtime's established private handoff. Unifying those modes requires explicit user direction and a reviewed readiness contract, not a hidden relaxation. Cost: recovery-enabled composition cannot automatically move to a distinct job after a paid/fake-provider success leaves the control stopped.

- Preserve `createWorkplaceWakeAuthority` one-shot defaults. Add explicit `recoverUnsent: false` option and internal `settleWake({jobId,wakeId})` dependency; adapter invokes settlement only after its exact runtime invocation returns. Do not accept client retryability claims.
- Retain immutable wake receipt identity/history; recovery uses a fresh wake ID, never deletes claims, and never resets provider or worker accounting.
- Store a job/source/consent revision fingerprint at claim. A durable delivery outcome may be classified as safe-unsent only through a transaction proving the exact same job is queued with zero attempts and no job lease, and both worker-budget and hosted-attempt records for that job are absent. No other outcome is retryable.
- Recheck all those facts transactionally at recovery claim, plus the explicit operating mode, enabled control, cutoff, and due time. The runtime's private same-process handoff must remain the authority for a stopped control; the authority must not reopen it or infer permission from successful job state. Changed fingerprint, operator stop, any reservation, sending state, or a prior claim lacking a verified safe-unsent outcome must refuse recovery.
- Unknown claim acknowledgements remain consumed. A new wake ID must never bypass them. Specify and test settlement acknowledgement handling explicitly before accepting the protocol; do not infer safety from the HTTP result alone.
- Required tests: cross-instance concurrent recovery, busy unrelated worker, daily-limit delay without per-job reservation, unknown claim/settlement acknowledgement, fingerprint change, new reservation between settlement and recovery, and stopped control. Real emulator transactions plus fake transport only.

Task 3 remains pending beyond the Task 1 regression/review evidence. No real scheduler, endpoint or continuous processing has been installed.

## Verified checkpoint results

- Focused runtime/adapter/authority integration: **32/32 passed**, no skips, exit 0; `output/release/workplace-multi-job-final.log`. This run preceded the three additional operator-control tests below; do not add overlapping totals together.
- Complete backend `npm test`: **332/332 passed**, no failures/skips, exit 0, approximately 640 seconds; `output/release/workplace-multi-job-full-backend.log`. The complete run includes default-off operator control, concurrent revision increments/lost stop acknowledgement, malformed protocol refusal, successive jobs, operator-stop invalidation, CAS/finalization/read-ack uncertainty, and expiry during final reads/acknowledgement.
- `git diff --check` for the changed runtime and runtime test file: exit 0. Git emitted line-ending normalization warnings, not whitespace errors.
- One independent read-only review found two Important issues in the earlier prototype. The stop-preserving handoff removes the durable-reopen failure window; final-read and post-ack expiry tests pass in the final suite. No second independent review was claimed. The protected operator helper was added during this fix pass and tested in the complete suite.
- Deferred review coverage: explicit opted-in restart *during sending* and forced retry of the final validation transaction remain additional tests; existing default-mode sending quarantine, opted-in restart after success, lost acknowledgements, and concurrent protected-stop transaction tests do not replace those exact cases.

Task 1: local stop-preserving same-process handoff milestone verified under the superseding rulings above. This is not durable restart recovery or hosted readiness. Task 2 and its Task 3 recovery acceptance remain unfinished. No deployment, APK, paid provider request, production data/settings change, budget reset/refund, or active phone-demo mutation was performed. No merge, push or commit was made; unrelated working-tree edits remain preserved.

## Next-step acceptance superseding the previous checkpoint

Task 2 safe-unsent recovery is now locally implemented and verified only under unchanged, enabled, unstopped controls and acknowledged same-authority settlement. Full backend `npm test`: **358/358 passed**, zero failures/skips, exit 0 (`output/release/workplace-unsent-full-backend.log`). Independent review's early-exception permit-retention finding was reproduced RED and fixed GREEN. The final run also closes the previous Task 1 sending-restart and forced final-validation-retry coverage gaps.

Task 3's actual submission, busy/day-limit recovery, consent, accounting and separate handoff tests pass. Recovery-enabled authority and stopped-state runtime handoff are NOT unified; auto-review blocked that relaxation and it was not applied or bypassed. User direction plus a separately reviewed readiness contract is required before proceeding on that part. Remaining minor coverage and scope details: `WORKPLACE-UNSENT-RECOVERY-2026-10-24.md`. No deployment or paid calls.
