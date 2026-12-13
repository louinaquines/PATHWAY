# Safe-unsent recovery — local acceptance checkpoint

Scope: the approved multi-job plan's next local preparation step. No deployment, APK, real provider call, production records/settings, secrets or emails.

## Implemented contract

- `recoverUnsent` defaults to false. Existing one-shot authority behavior is preserved.
- A recovery-enabled authority records a delivery's `safe-unsent` outcome only after the exact runtime invocation returns and a transaction proves the job is queued, zero-attempt and unleased; neither permitted attempt identity exists in either accounting store; and job/source/consent binding plus control version are unchanged.
- Authentication and exact two-field request validation precede receipt access. Caller-supplied retryability flags are not accepted.
- Recovery uses a new wake ID. Old receipt identities/history are retained. No provider reservation, budget, stop, epoch or receipt is reset/deleted/refunded by this protocol.
- A private same-authority permit is created only after acknowledged settlement. It is consumed before a recovery transaction; an acknowledged refusal such as not-yet-due may preserve it, but an exception cannot. Lost claim/settlement acknowledgement and restart cannot unlock a retry.
- A new delivery must pass the same fresh database proof. A due date cannot be skipped. Stopped controls always refuse recovery-enabled claims.

## Integration boundary requiring user direction

Recovery-enabled authority does not admit even a distinct first delivery while the stored control is stopped. The existing runtime's successful same-process handoff deliberately leaves that stop set. Therefore the two opt-in modes are not yet unified after a successful provider attempt.

Automatic safety review rejected a patch admitting first deliveries under stopped controls because it could weaken the operator-stop boundary. That patch was not applied and no workaround was used. Existing default one-shot authority still supports the already-tested private runtime handoff. A future separately reviewed readiness gate needs explicit user direction; this checkpoint is not permission to relax the stop.

## Evidence and limits

Test-first evidence: `output/release/workplace-unsent-red.log`, `workplace-unsent-claim-red.log`, and `workplace-unsent-composition-red.log`. The last is a documented blocked composition design, not a claimed fixed test failure; the retained regression asserts stopped-control refusal.

Initial focused authority/adapter run: 18/18 passed (`output/release/workplace-unsent-green.log`), before the expanded runtime and uncertainty tests. Final integration/full-suite results will be recorded only after completion. Do not sum overlapping runs.

Runtime integration exercises real local submission routes and Firestore transactions with fake provider responses: busy worker, old-day budget exhaustion and next-day recovery, consent off/on/withdrawn, distinct-job handoff through default authority, exact receipt/job/accounting counts, source preservation and no unexpected concern notices.

No claim of hosted continuous availability, real-student readiness, durable restart recovery or completed mode unification follows from this checkpoint.

## Independent review

One independent read-only review found an Important contract issue: clock validation/reference construction could throw before the private recovery permit was consumed. A new real-emulator regression reproduces this before the fix. The correction must consume that permit before claim preparation can throw; it does not relax any stopped-control or accounting checks.

Deferred minor coverage from this review: (1) recovery-claim commit followed by lost acknowledgement, distinct from pre-commit failure and initial-claim/settlement ack loss; (2) explicit settlement spy on malformed runtime outputs and throwing-settlement error sanitization. Existing tests do not substitute for these exact additional cases. No second independent review is claimed.

The Important early-preparation finding was reproduced RED in `output/release/workplace-unsent-review-red.log` (restored clock incorrectly allowed a new wake). After moving permit consumption before clock/reference preparation, all **20/20 authority/adapter/recovery tests passed**, no failures/skips, in `output/release/workplace-unsent-review-green.log`.

Expanded runtime integration before that final small correction passed **49/49**, no failures/skips, in `output/release/workplace-unsent-integrated.log`. New opted-in sending-restart and forced final-validation transaction-retry tests are included in the full run; their final acceptance must use that run's observed result, not this earlier total.

## Final verification

- Complete backend `npm test`: **358/358 passed**, zero failures/skips, exit 0, approximately 638 seconds; `output/release/workplace-unsent-full-backend.log`.
- The complete run includes the final early-preparation regression, opted-in restart during uncertain generation, forced retry of final read-only validation, actual busy-worker and daily-budget recovery, actual submission/consent integration, and original default behavior.
- Final `git diff --check` for edited tracked implementation/tests/runner: exit 0; a line-ending normalization warning is not a whitespace failure.
- One independent read-only review; its Important finding is fixed and verified RED→GREEN. The two minor coverage additions listed above remain deferred. No second independent review is claimed.

Local safe-unsent recovery is verified under the explicit unstopped-control/same-authority contract. Cross-restart recovery, stopped-state mode unification, hosted operator integration and deployment are not completed or enabled. No APK, paid Claude call, production mutation, email, merge, push or commit occurred. Existing phone-demo data and unrelated working-tree changes were preserved.
