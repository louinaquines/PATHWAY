# Workplace readiness gate — proposed local design

Status: design only, awaiting owner approval. No application code, control record, deployment, APK or paid provider call is authorized by this document.

## Intent and current boundary

Connect successful same-process job handoff with safe-unsent delivery recovery without treating an operator stop as permission to proceed.

The current runtime uses `workplaceHostedControl/control.stopped` both for an operator stop and for its own durable pre-generation interlock. Successful handoff retains that flag. The recovery-enabled authority correctly rejects it. Automatic safety review rejected an exception admitting fresh deliveries under that stopped control. That rejection remains in force; this proposal does not implement or quietly reintroduce that exception.

## Recommendation and alternatives

Recommended engineering choice: an opt-in, versioned split-control protocol, prepared only against synthetic local fixtures. An operator stop and a worker interlock become distinct facts. A readiness gate evaluates them but cannot itself send, rearm, reset counters or grant provider authority.

Keeping the modes separate remains the safe default and needs no product change. Simply exempting a fresh job from the current `stopped:true` rule is rejected, not an implementation alternative. Adding a second permissive flag while ignoring the old stop is also rejected.

## Scope and non-goals

- Existing v1 defaults, two-field authenticated wake body and one-shot receipts remain unchanged.
- A proposed new factory option is `readinessGate: false`; true additionally requires `readinessProtocol: split-operator-interlock-v1` in the explicitly prepared local control. Missing, incompatible or mixed protocols deny gated execution. Never silently fall back to a more permissive path.
- No current v1 stopped record is upgraded, reinterpreted, cleared or copied into an enabled v2 record. Any future migration requires separate owner authorization and operational review. Until then the new protocol is testable only with newly seeded, explicitly synthetic local controls.
- Do not change the epoch to evade a stop, reset a budget, delete a receipt or replay an old attempt. Local fixtures may seed a synthetic protocol using the same pinned fixture epoch; the application must not invent a new one.
- No scheduler, public endpoint, operator UI, authentication expansion, APK, dependency or real journal/provider integration is installed in this design task.

## Separate control facts

The operator plane remains `workplaceHostedControl/control`: `enabled`, `stopped`, `operatorRevision`, `stopProtocol`, `epoch`, `notBefore`, and the explicit readiness protocol. In the proposed protocol, `stopped:true` is always an absolute denial. Automated code never writes it false. Workers no longer use this operator flag as their routine in-flight hold in the new protocol; existing v1 code retains its current behavior.

Use a separate backend-only `workplaceHostedInterlock/control` record for worker ownership: `state` (`bootstrap-idle`, `held`, `unsent-wait`, `quarantined`), owning session/job ID, operator revision, epoch/cutoff, UTC day, lease deadline, monotonic safe-integer generation and a unique ownership nonce. Generation/nonce plus the current operator document revision/version fence ownership. Generate a candidate nonce before the transaction, and retain only its acknowledged exact binding; never adopt a later reread as proof of an earlier write. Missing, overflowing or malformed ownership state denies execution.

`bootstrap-idle` exists only in an explicitly seeded new synthetic fixture; the application never recreates it after work or uncertainty. An expired `held` interlock is not idle and cannot auto-reopen. `unsent-wait` is non-admissible without this exact process's acknowledged safe-unsent capability.

Protected operator stops continue advancing `operatorRevision` and changing the stop session through the internal stop API. A direct emergency console change to `enabled:false` also denies work. An operator stop invalidates all previously held local capabilities. A stop prevents subsequent transport authorizations; it cannot recall text already sent or promise cancellation of an already in-flight request.

## Readiness decisions

These are internal candidate classifications, not public success promises or provider permissions.

| State | Decision |
| --- | --- |
| Any v1 stopped control | Deny; no gated migration or exception |
| Any disabled, operator-stopped, malformed or mixed-protocol control | Deny; no receipt claim or provider call |
| Operator allows work, interlock bootstrap-idle, target queued/zero-attempt/unleased and eligible | Fresh-delivery candidate |
| Operator allows work, interlock held by this exact process, acknowledged successful predecessor and valid private handoff | Same-process transfer candidate for a different eligible job |
| Interlock held without its private acknowledged capability, including restart or expiry | Deny; quarantine/review only, never resend |
| Target has any worker/provider attempt reservation or sending/terminal state | No safe-unsent retry |
| Interlock unsent-wait, exact acknowledged safe-unsent capability present, same target unchanged/due/unleased/unreserved, operator allows admission | Recovery candidate in the same authority instance only |

Eligibility retains current student/account/placement, source revision/hash, current consent disclosure/revision, created-at cutoff, pricing and due-time checks. No historical journal scan is introduced. Busy is not success, and a `processed:1` response is not evidence of successful analysis.

## Transaction and acknowledgement boundaries

The gate is internal to one composed runtime/authority instance. Private capabilities cannot come from the HTTP request, a status string, a caller-provided retry flag, a database `processed` field alone or a different process. Do not serialize them to clients or logs.

Admission and receipt claim must be a single transactional boundary: re-read operator control, target binding, interlock, worker lease, relevant delivery history and both allowed attempt identities in both accounting stores. Atomically claim that exact wake/job and acquire or transfer its held interlock, advancing generation/nonce. Separate read-then-claim authorization is not sufficient. A busy worker must not be treated as available; deny before creating a new delivery receipt when it is already known busy.

Consume any local admission/handoff/recovery capability before preparation or an awaited operation can throw. A lost claim acknowledgement cannot invoke runtime transport or reconstruct a capability from stored rows. The durable held interlock is already present before any transport, so a restart without its acknowledged private capability remains blocked.

Provider execution retains fresh authorization checks, both durable accounting reservations and acknowledged ownership/stage claims before each transport. The gate never substitutes for these checks. UTC-day, pricing or lease expiry during a transaction retry, awaited read or acknowledgement must fail closed before a transport or new local capability is available.

After successful validated output, acknowledge actual worker finalization and perform fresh read-only success verification. Only then may the same process retain a short-lived private transfer capability bound to the exact interlock generation/nonce, operator revision/version, epoch/cutoff, day, deadline and predecessor. Keep the durable interlock held; do not publish a durable general-purpose ready flag. Lost finalization/verification acknowledgements, cancellation, withdrawal, source change, invalid output, overflow and unknown outcomes produce no transfer capability.

Safe-unsent settlement changes only its own held worker interlock to `unsent-wait`, atomically with the safe-unsent receipt outcome, after proving zero attempts, no job lease and no reservation in either accounting store. Advance generation/nonce and bind the original job/wake, source/consent fingerprint, operator revision/version and due timestamp. This is not an operator rearm: the operator plane remains unchanged and must still allow work.

Only after that transaction is acknowledged does the same authority/runtime instance retain its private retry capability. Lost acknowledgement leaves a durable non-admissible `unsent-wait` with no private capability; even a fresh process cannot admit a different job or reconstruct permission. No compensating stop is needed to close an admission window, because none opened. A retry claims a fresh wake ID and transfers this interlock back to `held` in the same atomic admission transaction; it cannot transfer to a different job.

Unlike a successful-analysis transfer, a confirmed-unsent retry capability may wait across UTC midnight for its pinned due time, provided its exact operator/interlock/source bindings remain unchanged. At retry, recheck current day, pricing, eligibility, both attempt stores and due time, and acquire a new bounded worker lease for that day's normal accounting. It never carries old-day provider authority, resets old totals or bypasses a due time. A malformed or changed due time invalidates the capability.

## Limits and invariants

- Preserve 10 reserved attempts and 100000 microUSD per UTC day; reservation remains 9560 microUSD. Never refund/reset after uncertainty. Token/count/output and pricing expiry rules stay unchanged.
- Preserve exact source/consent bindings and manual coordinator review. No company/supervisor email or automatic notification is added.
- Preserve delivery receipt identity/history and both accounting stores. A new wake ID cannot bypass an old attempted or uncertain job.
- No idle, ready or handoff state may become usable merely because a database commit happened when its acknowledgement was lost. A new process cannot regain private capability by reading the database.
- A true operator stop always wins over candidate readiness, transfer, settlement and retries. Private proof must be checked against the current operator revision and document version, not just a cached decision.

## Required proof before claiming implementation

Use real alternate-port local Firestore transactions and synthetic journals/fake provider transport. Test: explicit defaults/protocol refusal; operator stop before/after each admission read and at finalization; concurrent claims across instances; same-process transfer to a distinct submitted job; zero replay after restart/sending expiry; actual busy/day-limit unsent recovery; consent/source changes; both accounting stores at attempts 1 and 2; all uncertain claim/finalization/settlement acknowledgements; exceptions before transaction setup; UTC/pricing/lease boundaries during reads, retry and acknowledgement.

Include the currently deferred recovery-commit acknowledgement-loss case and explicit malformed/throwing-settlement sanitization cases. Assert exact provider call counts and retained receipt/job/accounting counts. Run the affected integration set, then full backend regression, then independent review. Existing 358/358 results are historical evidence for the current implementation, not proof of this proposed protocol.

## Ownership of decisions and approval

Engineering recommendation, not an already approved implementation choice: split operator and worker control planes, retain process-local capabilities and require atomic gate/receipt/interlock admission. This costs an explicit protocol transition and means restarts/uncertainty still require operator review rather than seamless recovery.

Owner approval of this complete design is required before an implementation plan or product-code changes. A subsequent implementation approval would still be local-only: no deployment, paid calls, migration or rearming of current controls. If review cannot establish a fail-closed acknowledgement protocol for every release/admission path, keep the current modes separate.

Review status: one independent, read-only builder check completed on October 24, 2026 and returned “nothing important left” to clarify before planning. This is a design-completeness check, not implementation verification, permission to deploy, or a guarantee of future safety-review approval. No application code or operational state changed in this design task. No tests or paid calls were run. This document does not override the earlier automatic safety rejection.
