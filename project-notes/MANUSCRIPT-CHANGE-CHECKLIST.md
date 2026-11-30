# Manuscript change checklist: scoring, alerts, and workplace support

Local workplace-concern preparation (2026-10-22): a pure structured decision contract, default-off synthetic worker/case integration, private coordinator API/component, and local bounded retention cleanup are implemented and synthetically verified locally (164 backend tests and 193 web tests passed); they are not deployed. Distinguish exact-quote/schema validation from actual model accuracy: English/Filipino/Cebuano mocked-response fixtures do not validate linguistic detection performance. Cases are potential concerns requiring human review; High needs explicit immediate-danger evidence and remains advisory. Genuine resolution requires review, successful contact, action and a reason. An AI false positive may instead be dismissed with a required reason without student contact (user-approved). Excerpts and free-text review notes are hidden at the 90-day post-closure boundary even if cleanup is late, then removed by local cleanup; original journals follow their separate unchanged policy. Minimal audit lifetime, real Claude request bounds/safety evaluation, updated student disclosure, hosted dispatcher/cleanup, live navigation and deployment remain release gates. Do not describe this local synthetic feature as deployed automatic Claude detection or continuous emergency monitoring. See 2026-10-22-WORKPLACE-DETECTOR-ALERTS-PLAN.md and WORKPLACE-DETECTOR-ALERTS-PROGRESS.md for actual verification results.

Local journal migration preparation (2026-10-22): versioned opt-in/withdrawal, backend-owned transactional journal submission and inert queued jobs are being added behind an off-by-default mobile compatibility path. Do not describe this as deployed automatic concern analysis: provider worker, alerts and direct-write cutover are separate gates. See JOURNAL-BACKEND-CUTOVER.md for source-revision/hash checks, release ordering, old-client limits and withdrawal semantics. New journals and rejected-entry revisions are migrated; admin/draft write paths need separate cutover inventory. No backfill or live rule closure is performed here.

Date: 2026-10-21
Status: baseline approved. Attendance backend and UI implemented, verified and whole-change-reviewed locally; ready for local integration. Final results:165 UI tests,85 backend tests and58 separate Node tests passed. Other scoring/AI escalation phases remain pending. Production packaging/scheduling gates remain open; nothing here establishes deployment.

## Purpose and evidence boundary

Track the implementation rules we approved and the corresponding paper revisions. This is not a claim that every item below is absent from the manuscript. The current DOCX has not been rechecked paragraph by paragraph for this checklist. Earlier discussion identified broad diagram features but not exact scoring rules. Confirm each proposed change against the latest adviser-approved manuscript before editing the paper.

Manuscript candidate: `PATHWAY-OJT-Management-System-with-AI-Analytics-1.docx`.

Do not describe planned functionality as implemented, validated, or deployed. Workplace Support was implemented and tested in a separate local worktree; it has not been integrated into the primary checkout or deployed. Its release gates remain open. No preview APK is requested at this stage.

## Paper revision map

| Topic | What the approved design adds or clarifies | Paper sections to check |
| --- | --- | --- |
| Journal completeness | Weighted rubric, partial-credit rules, original-text assessment, unavailable-analysis state | Methodology, AI processing, instruments, system outputs |
| Attendance risk | Three tiers, observation window, denominators, missing-data treatment, deterministic calculations | Analytics methodology, conceptual framework, dashboard descriptions |
| Workplace concerns | AI-generated potential concerns versus direct student support reports; priority and human review | Student/coordinator workflows, NLP scope, privacy, limitations |
| Document triage | AI colour is advisory and separate from official approval; Red does not automatically reject | Requirements workflow, decision layer, diagrams |
| DTR comparison | Numerical discrepancy thresholds, OCR uncertainty, manual adjudication | OCR methodology, validation, escalation flow |
| Notifications | Trigger, recipient, timing, recovery, deduplication and reassignment rules | Architecture, notification workflow, functional requirements |
| Workplace Support | Optional evidence, private immutable reports, review/contact/action/resolution, student-visible states | Scope, use cases, flowcharts, data model, confidentiality |
| Verification | Distinguish unit/mock, emulator, browser, real provider, export and device evidence | Testing, results, limitations |

## Approved scoring and alert baseline

### 1. Journal completeness: 100 points

| Criterion | Weight |
| --- | ---: |
| Tasks performed | 30 |
| Learning or skills applied | 25 |
| Outcome or accomplishment | 20 |
| Challenges, or explicit statement that there were none | 15 |
| Valid reporting dates and hours | 10 |

Each criterion earns full points if complete, half if partial, and zero if missing. Total bands: at least 80 Sufficient detail; at least 50 but below 80 Needs more detail; below 50 Incomplete. No submission is Not submitted, not a scored zero. User approved independent scoring and the Sufficient detail wording on 2026-10-22; missing criteria do not automatically cap the band. This is a completeness policy, not verified AI accuracy or academic approval.

Assess the original submission. Claude proposes narrative criterion judgments; application code applies weights. Validate structured dates/hours deterministically. Preserve original text and coordinator review. Do not reward length, English fluency, or AI-refined wording. AI failure is Analysis unavailable, never an automatic zero.

Paper change: disclose this rubric and the distinction between AI judgment and arithmetic. These weights are proposed project policy, not empirically validated educational measures.

### 2. Attendance risk

Use the last 20 scheduled workdays, excluding today, holidays, approved leave and recorded non-working exceptions.

`attendance rate = days with valid attendance / eligible scheduled days * 100`

| Tier | Trigger |
| --- | --- |
| Low | Attendance at least 90%, no consecutive-absence trigger, and projected hours meet deadline |
| Medium | Attendance at least 80% but below 90%; or two consecutive unexplained absences; or projected completion shortfall |
| High | Attendance below 80%; or three consecutive unexplained absences; or deadline passed with hours incomplete |

Use the highest applicable tier. Require five eligible days for percentage classification; otherwise show Insufficient data. Missing schedules/deadlines cannot silently produce Low. Missing checkout is Needs verification, not an automatic absence. Completed is separate progress status, not a fourth tier.

Completion projections use server-credited hours from the previous 28 completed calendar days and remaining scheduled workdays. Existing checkout credits are not proof of coordinator verification; the pending review status is preserved. Show assumptions. Code calculates metrics and tiers; Claude can explain but cannot alter them.

Paper change: specify denominators, exceptions, threshold rationale and insufficient-data states. Do not claim predictive accuracy until evaluated.

### 3. Workplace concerns

- Direct student reports notify the current coordinator. The immediate-safety checkbox marks High priority.
- Separately, Claude examines original journals for reported threats, harassment, discrimination, coercion, unsafe conditions or mistreatment.
- An AI flag includes a short supporting passage and explanation. Keywords alone do not establish toxicity.
- Ambiguous concerns enter normal-priority review; explicitly reported immediate danger receives High priority.
- Label AI flags Potential workplace concern—needs review. AI failure is unavailable analysis, not absence of concern.
- Never automatically accuse a company, contact a supervisor or alter placement, grades or clearance.

Paper change: distinguish disclosure, model flag, priority and coordinator-confirmed finding. Explain false positives/negatives, language limitations and human review. PATHWAY is not continuously monitored or an emergency response service.

### 4. Green/Yellow/Red document triage

| Colour | Advisory meaning |
| --- | --- |
| Green | Readable and apparent expected-document match; coordinator approval still required |
| Yellow | Uncertain, incomplete, ambiguous match or unreadable extraction; manual review |
| Red | Apparent wrong document or missing mandatory content supported by evidence |

Reject unsupported/oversized files through upload validation before AI. Red sends guidance that a replacement may be needed; it does not delete or officially reject the document. Mandatory resubmission requires coordinator confirmation.

Paper change: revise any diagram that equates AI Green with official approval, or AI Red with automatic final rejection. This human-confirmation safeguard is a deliberate difference from fully automatic resubmission.

### 5. Significant DTR mismatch

Compare only uploaded-DTR dates using Philippine time. Queue review if daily duration differs by more than 15 minutes, monthly totals differ by more than 60 minutes, a shift appears in only one source, or duplicate/overlapping entries occur.

Ambiguous/unreadable OCR means Needs verification, not confirmed mismatch. Coordinators decide outcomes. Never automatically change credited hours.

Paper change: disclose thresholds and OCR uncertainty, distinguish flagged discrepancy from adjudicated error, and describe the review queue.

### 6. Notifications

- Current assigned coordinator: attendance risk, workplace concerns and DTR discrepancies.
- Student: document guidance and confirmed resubmission requests.
- Journal/document/DTR notifications follow successful submission and analysis. Attendance is evaluated daily after the Philippine workday closes.
- Attendance: alert at first Medium/High classification and escalation; send one recovery update when an open risk clears.
- Deduplicate by student, source record/version and alert type. Retries update the same alert.
- Analysis changes alone do not repeatedly notify unless priority rises or evidence changes.
- Reading is separate from acknowledgment/resolution. Historical recipients cannot retain access after reassignment.
- In-app only: no automatic email or company contact. Immediate means queued after detection, not guaranteed immediate human attention.

Paper change: specify event-driven versus scheduled processing, timing assumptions, delivery limitations and duplicate prevention.

## Separate locally implemented Workplace Support feature

Home entry: Get workplace support. Required description in the student's preferred language; optional incident date, one PDF/JPEG/PNG up to 5 MB, and immediate-safety checkbox. Show assigned coordinator and privacy/safety explanations. No proof is required.

Student statuses: Submitted, Under review, Following up, Resolved. Students view original report/status but cannot edit, message or add files after submission. Preserve in-memory drafts on failure; uncertain deliveries reuse request identity. Reports and attachments are private to their owner and current assigned coordinator; investigation notes are coordinator-only.

Coordinator workflow: Review → Contact → Act → Resolve. Unreachable students remain open. Resolution requires successful contact, recorded action and a reason. In-app notices only. No automatic company contact or OJT eligibility changes.

Paper change: confirm whether this direct-report workflow is in scope and describe it separately from automatic AI journal concern detection. The latter has not been completed by implementing the support form.

## Work sequence

1. Write the detailed attendance-risk and coordinator-alert implementation plan against existing code.
2. Implement deterministic attendance calculations, tiering and deduplicated coordinator notifications locally.
3. Implement journal scoring and advisory workplace-concern analysis.
4. Implement advisory document triage and confirmation-based resubmission notifications.
5. Implement significant DTR discrepancy detection and coordinator escalation.
6. Run integrated privacy, access, retry and correctness checks; compare observed behavior with manuscript claims.
7. Update paper diagrams, methodology, limitations and results using actual evidence.

No production deployment or preview APK is included in this approval.

## Decisions still needed before their implementation phase

These operational details were not settled by approving the baseline:

- Journal criterion examples, partial-credit boundaries and coordinator correction/audit rules.
- AI model/prompt/schema version, language evaluation and processing consent/privacy requirements.
- Per-document mandatory-field definitions and OCR reliability rules.
- DTR rounding, break periods, overnight shifts and handling incomplete comparison records.
- Source/version identifiers and processing/retry details for later journal, document and DTR notifications.

Record decisions explicitly; do not present them as already defined in the manuscript.

## Attendance decisions now approved and implemented locally

### Automatic scheduling extension — synthetic capstone demonstration

The user approved automatic-only scheduling after the original local integration. A new default-off hosted-demo path is implemented in the attendance-schedule worktree, separate from the existing local emulator timer. A scheduled GitHub workflow targets 00:15 Philippine time and makes hourly catch-up attempts, authenticated with a dedicated backend-only secret and an exact configured demo project. Activation/deployment has not been performed.

Paper update needed: describe bounded batches, durable cursor and lease, hourly retries, duplicate prevention and coordinator-visible last successful check. Distinguish a completed processing scan from reliable student source data. State that this is a synthetic-account capstone deployment with free-hosting delays, not a continuously monitored service, emergency response, school-wide capacity measurement or exact-time guarantee. No manual check button is included; calculations remain deterministic, with no Claude call or email generated by the schedule. See 2026-10-21-AUTOMATIC-ATTENDANCE-CHECKS-PLAN.md for activation gates and budgets.

The original phase evidence below remains historical; the scheduling extension has its own acceptance results and is not yet live.

- Daily due time: 00:15 Philippine time, excluding the current date. Before that cutoff the latest previous due context applies. Startup catches up the latest context only. Unresolved overnight punches remain uncertain.
- Latest20 eligible workdays can extend beyond28 calendar days. Holidays/non-working exceptions and coordinator-managed, versioned excused dates are excluded. This is not a new student leave-request/approval workflow.
- Uncertain punches prevent percentage classification and reliable recovery; independently established higher triggers may remain. Unknown does not mean Low or absent.
- Projection: server-credited hours over eligible scheduled days in the prior28 completed calendar days, requiring at least5 eligible days and complete reliable credit coverage. Confirmed absence contributes zero. Zero reliable velocity with remaining work is a projected shortfall, not an invented completion date.
- Reliable Low/Completed closes an open episode once. Unknown/Needs verification does not. First Medium/High and distinct High escalation notify the current coordinator in-app. Reading is neither acknowledgment nor resolution.
- Risk state, notice and audit are atomic per student. Source/assignment inputs are read transactionally; deterministic IDs prevent duplicate transitions. Separate durable, rotating retries allow healthy students to progress despite a failing student record. Current assignment, not historical recipient identity, authorizes access.
- The worker is default-off and hard-pinned to local demo emulators in this phase. Its in-process timer requires an awake host; it is not a production cron or availability guarantee. Release scheduling, packaging, indexes and capacity remain separate gates.

Paper changes: document these as project policy and implementation safeguards, not adviser-provided numerical rules or measured predictive accuracy. Describe Completed separately from Low/Medium/High, distinguish unknown from zero, and explain the limitations of checkout-based credits and projections.

Observed local evidence: backend85/85, focused risk26/26 and separate calculator/input/analytics58/58 passed after the worker fixes; independent review cleared the three worker findings. Coordinator UI159/159 across40 suites and synthetic web build passed; task review approved it. Do not add overlapping counts. The real local synthetic browser walkthrough, repeated on UI commitd947845, exercised read/no duplicate, escalation, uncertain completed totals/no false recovery, recovery and student-only reassignment. Full-server reassignment check returned empty history and403 on an old read for the former coordinator. Whole-change review remains pending. Build chunk/import and emulator/SDK warnings remain documented. This is not evidence of production delivery or validated prediction accuracy; see ATTENDANCE-RISK-LOCAL-ACCEPTANCE.md for conditions and release limits.

## Revision tracking

### Journal scoring update — 2026-10-22, isolated local implementation

Implemented in the journal-scoring worktree, not merged or deployed. Coordinator-requested journal analysis now includes the approved 30/25/20/15/10 completeness rubric. Four narrative criteria receive full/half/zero judgments with explanations; full and partial judgments require exact quotes from original notes. Missing criteria require an empty quote and an explanation. Application code, not Claude, applies weights and bands; half points are preserved.

Examples: “worked on software” mentions an activity without meaningful detail (partial task evidence); “tested the login form with invalid passwords” clearly describes the task (full task evidence). An explicit statement of no challenges can satisfy the challenge criterion. These are project-defined review guidelines, not validated academic grading standards. Concise or original-language writing does not receive a length or English-fluency penalty from the calculator.

Metadata contributes five points for an explicit, valid, ordered ISO reporting period of up to seven calendar days, and five for finite numeric weekly hours greater than zero and no more than 168. These checks establish plausibility only, not verified attendance. The authorized local follow-up now records new mobile journals as explicit Monday–Sunday Philippine-time ISO periods in the existing weekRange field. A valid new entry can earn all 100 points. Legacy yearless labels are not rewritten or assigned guessed years: those entries still cannot receive the five date points (maximum 95), and the UI explains why. Revisions preserve the original reporting period and display that original period in the dialog. No historical migration is performed.

Original text is required: refined-only legacy entries show Analysis unavailable with no total and are not sent to Claude for scoring. Provider/schema failure is unavailable, never an automatic zero. No submission is Not submitted, not zero. Results are transient and discardable; no stored grade, journal mutation, official approval or coordinator correction/audit workflow is added. Existing evidence-backed possible competency and tone findings remain advisory. This is not a claim of competency verification or sentiment diagnosis.

Processing remains explicitly user-triggered and permission-gated, not automatic after student submission. Assignment is checked before provider sharing and again before returning results. This phase does not implement journal workplace-concern flags or alerts.

Verification history: 39 focused backend/provider/packaging tests and 100 full backend emulator tests passed. Independent review found one stale metadata-score issue, fixed with four RED→GREEN cases; all 10 journal component tests pass. Subsequent full web runs initially failed one attendance-navigation test; tracing and a region-scoped query resolved its synchronization failure without altering attendance application logic or increasing the timeout. Latest follow-up results: 178/178 web tests across 42 suites and 59/59 affected Node tests, including Philippine-time date boundaries and mobile-helper-to-calculator 100-point scoring. The 100-test emulator suite was not rerun for the date/helper-and-test-only follow-up. Provider responses are synthetic; multilingual fixtures demonstrate schema/arithmetic handling, not actual Claude language accuracy or model reliability. See JOURNAL-SCORING-ACCEPTANCE.md for review status, evidence and limitations. No real-provider call, production change, deployment or APK build was performed.

- [ ] Locate exact current manuscript paragraphs/figures for each topic.
- [ ] Classify each item as already covered, clarification, addition or conflicting claim.
- [ ] Record manuscript page/section and adviser-approved replacement wording.
- [ ] Implement and test locally before writing completed-result claims.
- [ ] Include test conditions, failures, limitations and unverified release checks.
- [ ] Confirm final manuscript describes actual deployed behavior separately from planned/local behavior.

### Workplace concern Claude adapter — bounded local pilot, 2026-10-22

Describe the separate, default-off Claude adapter and fixed synthetic-only evaluation, not a deployed automatic alert feature. Backend consent and journal submission feed the local queue; validated possible concerns create private coordinator cases and in-app notices. Current assignment controls access; original source quotes support human review, not an automatic finding against an employer.

Document durable paid-attempt reservations, no automatic provider retries, persistent failure stop, exact job targeting, stale-source/consent/lease rejection and UTC accounting as engineering safeguards. The input reservation is not a provider-certified token ceiling or account billing limit. Do not claim multilingual or emergency-detection accuracy from schema tests or nine synthetic examples. Use WORKPLACE-CLAUDE-PILOT-RESULTS.md for actual results and remaining release gates; real-provider evidence must be distinguished from fake-HTTP integration evidence.

### Workplace safeguards update — 2026-10-23, local only

The user approved retaining evidence/review notes while a case is open, removing those sensitive details 90 days after closure, and keeping only a minimal audit for 12 calendar months after closure. This supersedes earlier notes that audit lifetime was undecided. UTC anniversary arithmetic clamps February 29 to February 28; these are project policies, not legally mandated periods or rules supplied by the manuscript.

The local implementation separates API visibility expiry from bounded physical cleanup. At 90 days, quotes and free-text notes are omitted, while safe action/actor/timestamp and validated outcome/priority metadata remain. At 12 months, case and linked notification access expires; cleanup drains matching terminal jobs, concern receipts/notices and concern-only audit events before retiring the case. Open cases, original journals, consent records and unrelated audit events are preserved. Unsafe jobs and malformed metadata require follow-up; asleep hosts and bounded scans can delay physical deletion. No continuous monitoring, immediate deletion, hosted enablement or production purge is claimed.

Expiry is rechecked after assignment reads and at final whole-page projection. A transactional operational timestamp prevents clock rollback from restoring already-observed expired data; it contains no case/person references. Forward clock errors and shared-clock contention remain operational limitations. Prior backup exports and original journal text have separate retention and are not erased by concern cleanup.

See WORKPLACE-SAFEGUARDS-ACCEPTANCE.md for actual verification, failures/fixes and remaining limitations. Automatic local fixed-fixture dispatch is not real Claude detection. No native APK, paid provider request or deployment is included.

### Controlled Claude dispatch preparation — 2026-10-23, not live

Distinguish the fixed-fake automatic simulation, separately recorded historical paid pilot, and new controlled local runtime. The new path is restricted to one newly submitted canonical synthetic fixture, one explicitly selected demo student/request, a maximum-15-minute UTC window and at most one external attempt. It does not enable analysis of arbitrary student writing or hosted automatic processing.

Explain receipt-derived job binding, fresh consent/source/lease checks, both existing daily reservation layers and durable pre-send stop. A reservation can remain spent without a successful request; no uncertain refund or automatic retry is promised. Window expiry prevents new sharing, not recall of text already sent. Timing and engineering cost bounds are implementation safeguards, not scoring rules supplied by the manuscript, emergency monitoring or an account-wide billing guarantee.

Use WORKPLACE-CONTROLLED-CLAUDE-ACCEPTANCE.md for current verification and the later paid-test authorization sheet. This implementation approval authorizes synthetic HTTP responses only; no new paid result or production behavior may be claimed. General-input token bounds, linguistic/safety evaluation, original-journal/backup retention and release verification remain separate work.
# October 25 content-review follow-up

The source Word manuscript was subsequently checked read-only for selected workflow, architecture, AI and analytics claims. See `MANUSCRIPT-ALIGNMENT-REVIEW-2026-10-25.md` for exact phrase anchors and proposed corrections, including mixed Gemini/Claude wording and private coordinator alert routing. This follow-up does not claim a complete paragraph-by-paragraph or visual audit. The original Word file remains unchanged; the paper edits and corresponding diagram/layout review remain to be done.

