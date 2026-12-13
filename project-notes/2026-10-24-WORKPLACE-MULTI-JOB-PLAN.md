# Conservative multi-job workplace processing implementation plan

> For agentic workers: use executing-plans inline, test-first, with one integrated review before completion. No deployment or paid calls.

Goal: an explicitly selected local-test mode can process successive eligible jobs after verified success, without reopening uncertain attempts or changing budgets.

Architecture: preserve current one-shot behavior by default. Opt-in successful-next-job mode retains the existing pre-generation durable stop as an owned interlock and may release only that exact interlock after verified worker finalization. Any uncertainty leaves the interlock stopped; unrelated/operator stops can never be released. Wake delivery receipts remain separate from provider-attempt reservations.

Tech stack: existing Node modules, Firestore transactions/emulators and fake transport. No dependencies or Expo changes.

Spec: user's approval in this chat: automatic after submission, unchanged daily/spending limits, persistent stop on uncertainty, no automatic provider retries/reset, recovery for clearly unsent work only. This plan prepares execution semantics locally, not a real scheduler or endpoint installation.

## Global constraints

- Default runtime stays disabled; existing enabled one-shot fixtures retain their behavior unless explicitly opted in.
- New runtime option: successfulNextJob=false by default. Enabled mode additionally requires control.operatingMode equal to successful-next-job-v1; mismatched control refuses execution.
- Ten attempts and 100000 microUSD per UTC day, reservation 9560 microUSD, unchanged price profile and consent/source checks. No ledger resets/refunds/new epochs as workarounds.
- No server registration, public endpoint, production record, secret provisioning, workflow activation, provider calls, APK or deletion.
- All tests run on alternate-port local emulators; active phone demo and its data remain untouched. Isolate hub locators if export/import is involved; none is required here.

## Review focus

1. Operator stops or concurrent control changes during finalization must win over successful completion.
2. Lost finalization/interlock-release acknowledgements must never replay the completed provider attempt.
3. A cancelled/withdrawn or invalid-output job is not successful completion, even if runBatch reports processed:1.
4. Budget-blocked or busy unsent work must not be permanently consumed by a wake delivery receipt.
5. Restart during generation must remain stopped; expiry only quarantines uncertain work without sending.

## Task 1: verified-success interlock release

Files: workplaceHostedRuntime.js; security-tests/workplace-hosted-runtime.test.js.

Interfaces: createHostedWorkplaceRuntime gains successfulNextJob=false. Existing wake({jobId}) result shape stays unchanged. No provider API change: createGeneralJournalProvider still invokes stop before generation, and stop on failure.

- [ ] Add failing real-emulator tests: explicit new-mode control plus option processes two different jobs with four total fake calls and two retained reservations; default mode still stops after first job. Wrong/missing operatingMode never permits release.
- [ ] Add a control revision/ownership invariant: interlock acquisition transaction records the session, job ID and a monotonic control revision. Every external stop/control update must advance that revision; if this cannot be guaranteed without introducing a protected control API, do not enable successful release—report the unresolved authority boundary.
- [ ] After runBatch returns, release only in a fresh transaction verifying the job state is processed, validated usage is within bounds, matching hosted attempt is at generation, source/consent binding and day remain valid, no price brake is active, and control still has the exact owned session/revision/epoch/cutoff/mode. Preserve attempt and budget records. Other states never release.
- [ ] Watch tests fail, implement minimally, rerun GREEN. Do not infer success from result.processed alone. A pre-generation error/unknown response leaves stop intact.
- [ ] Add operator stop/control-change race tests, source/consent change after response, invalid output/usage overflow and midnight/lease expiry. Expected: no next provider sharing and no receipt deletion/refund.

## Task 2: classify safe delivery recovery without replaying attempts

Files: workplaceHostedWake.js, workplaceWakeAuthority.js, their test files; integrated hosted-runtime tests.

Interfaces: retain current one-shot claim behavior as default. New mode needs an explicit separate delivery receipt protocol with bound job/wake identity and terminal outcome, not deletion of old claims. Exact names/signatures must be fixed in an implementation brief before this task's code is written, after Task 1 settles the control revision contract.

- [ ] Write failing tests for busy/budget-blocked jobs that have never reserved or entered count/sending: a later authorized delivery may recheck that exact job without consuming another provider attempt. Existing claims remain immutable history.
- [ ] Conversely, any provider-attempt reservation/stage, sending state, unknown claim/finalization acknowledgement or uncertain prior delivery must refuse automatic sharing. New wake ID cannot bypass those records.
- [ ] Use transactional outcome/lease checks tied to job revision and existing attempt identity; do not trust a caller-supplied retryable flag or an in-memory status. Authentication still precedes all storage access.
- [ ] Verify concurrency across distinct authority instances, crash/lease expiry, lost commit acknowledgement and control stop. Preserve original tests/default one-shot semantics.

## Task 3: integration, review and evidence

Files: runtime/adapter/authority tests above; run-emulator-tests.js only as needed to include new focused suites; project-notes acceptance/manuscript notes.

- [ ] Test submission-created jobs with consent on/off and withdrawn before dispatch; run successive exact-job wakes through actual adapter/authority/runtime with fake provider responses. No historical scan.
- [ ] Test recovery of clearly unsent work separately from uncertain sending quarantine, operator stop races and lost acknowledgements; assert exact journal/job/notice/receipt counts and both accounting stores.
- [ ] Run complete affected integration set, then full backend npm test with evidence captured. Never use the active phone emulator ports for destructive fixture resets. Review any production code changes independently once, fix important findings test-first.
- [ ] Record actual totals, limitations, control protocol, no-sharing recovery outcomes and manuscript wording; do not claim free-host timing, continuous hosted availability or deployed behavior.

## Preparation status and blocking design detail

Initial planning status: no application code had changed. Source inspection found no protected monotonic operator-stop revision API; simply checking stopSession could not distinguish a fresh operator stop that retained that field.

Continued local implementation: Task 1 now includes the default-off internal revision-advancing operator control API and a narrower stop-preserving same-process handoff. Independent review showed that durably clearing the stop cannot meet the lost-acknowledgement requirement. The stored stop is therefore never automatically cleared in opt-in mode; acknowledged successful validation creates only a private, short-lived permit in the same runtime instance. Restart remains stopped. See `WORKPLACE-MULTI-JOB-EXECUTION-2026-10-24.md` for the superseding rulings, tests, remaining limitations and Task 2 brief. The checkbox wording above records the original plan and is not a claim that durable automatic release was implemented.

Current next-step status: Task 2 safe-unsent recovery is locally implemented under an unchanged unstopped-control/same-authority contract. The complete backend run passed 358/358 tests, including actual submission, busy/day-limit recovery, consent and accounting checks. See `WORKPLACE-UNSENT-RECOVERY-2026-10-24.md` for evidence, the review fix and deferred minor coverage.

Task 3 mode unification remains blocked: recovery-enabled authority refuses stopped controls, while the successful runtime handoff keeps the durable stop set. Automatic safety review rejected admitting first deliveries under that stopped control. The rejection was not bypassed; a separately reviewed readiness design requires user direction. Hosted enablement still requires protected operator integration and cannot rely on an identical direct console write as a stop signal.

Recommended execution: inline implementation to minimize repeated context, one final independent review. Owner review of this plan is required before altering the one-shot runtime; existing local preparation approval is not authority to silently clear an operator stop.
