# Manuscript alignment review — October 25, 2026

## Scope and source

Read-only content review of selected workflow, architecture, AI and analytics passages in `PATHWAY-OJT-Management-System-with-AI-Analytics-1.docx`. Source SHA256: `DCA32951D6F22BA13BE2A73CB0E0DE6DEDC81C88DC51CF8D8351584B88975F77`.

The original Word document has not been edited. This is not a full-paper, figure, pagination or visual-layout audit. Locate passages using the quoted phrases below; no page numbers are asserted. Proposed text describes the locally prepared implementation and must not be presented as an already deployed release.

## Required corrections

| Find this wording or section | Issue | Recommended correction |
|---|---|---|
| “Natural Language Processing engine powered by the Gemini API” | Other passages specify Anthropic/Claude; the provider claims conflict. | Use Anthropic Claude consistently for the implemented AI features. Separate potential workplace-concern detection from sentiment polarity. |
| “automatically flagging negative emotional polarities and toxic workplace keywords in real time” | Negative sentiment is not proof of workplace harm; bounded queued processing cannot promise real-time response. | Describe consent-gated analysis that may identify a potential concern for private human review. State that PATHWAY is not continuously monitored or an emergency service. |
| Program Workflow paragraph mentioning “mobile account registration and preliminary profile reviews” | Onboarding wording needs confirmation against the final authorized-roster and account flow. | Confirm the current account-provisioning workflow before rewriting this sentence. Do not invent open registration. |
| “hardware-enforced GPS location verification” | Overstates location assurance. | Describe configured location/geofence checks and their limitations; GPS readings do not establish tamper-proof attendance. |
| Logbook passages saying Claude “automatically transforms” notes before submission | The student screen explicitly requests refinement and accepts an optional suggestion. This is separate from queued concern analysis. | Describe student-triggered optional refinement, preservation of original notes, and student review of the suggestion. |
| Requirement triage describing Red as “rejected” | AI triage and an official coordinator decision are different. | Green/Yellow/Red are advisory triage results. The coordinator remains responsible for approval, rejection and required corrections. Do not claim document authenticity is guaranteed. |
| DTR passages attributing comparison to Claude | OCR extraction, time arithmetic, discrepancy comparison and optional AI interpretation are different operations. | Identify deterministic normalization/comparison separately from OCR and optional AI assistance. Discrepancies require coordinator review; they must not silently change credited attendance. |
| Journal completeness based on “submission frequency, average entry length, and activity variety” | Does not match the implemented weighted evidence rubric. | Replace with the rubric below. Do not equate a completeness score with verified professional competency. |
| “Claude API classifies” Low/Medium/High risk from hours velocity | Core attendance risk uses explicit software rules. | Attribute thresholds and calculations to deterministic code. Optional AI explanations do not override the calculated classification. |
| High Risk alerts requiring “immediate follow-up” | An alert does not guarantee immediate contact. | State that in-app notifications support coordinator review; response timing depends on staff availability. Keep attendance alerts distinct from workplace-concern cases. |
| High Priority Alert Modal describing a toxic workplace finding | A detector result is an unverified concern, not a factual judgment about a person or company. | Use “potential workplace concern”; describe private coordinator review → contact → act → resolve, with follow-up and a reason recorded when dismissed. |
| Network Model / Network Topology using Cloud Functions for application logic | Conflicts with the Node/Express backend described elsewhere and with the prepared backend submission flow. | Describe the actual Node/Express API and its hosted service. Do not claim that the uninstalled hosted worker composition is already running. |
| Topology connecting Anthropic sentiment analysis to a Gmail report to partner companies | Conflicts with the agreed private workplace-support workflow. | Workplace-concern notifications go privately to the assigned coordinator in-app. Company/supervisor emails belong to separate explicitly initiated workflows; they are not automatic welfare-report recipients. |

## Ready-to-adapt replacement text

### AI and calculations

PATHWAY uses Anthropic Claude for supported language-analysis tasks. Calculated attendance measures, risk thresholds and weighted completeness totals are implemented by application rules. AI output is advisory and may be unavailable or incorrect. Original journal text remains distinct from an optional refined suggestion and from structured analysis. Workplace-concern analysis requires the applicable consent and processing safeguards; its output indicates a potential concern for human review rather than a verified incident.

### Journal completeness

The journal completeness rubric assigns 30 points to tasks, 25 to learning, 20 to outcomes and 15 to challenges. Each criterion receives full, partial or missing credit using evidence from the original notes. Metadata contributes up to 10 points: five for a valid supported date range and five for plausible reported hours. The software computes the total from these assessments. Scores of at least 80 indicate sufficient detail, 50–79 indicate a need for more detail, and below 50 indicate incomplete detail. Missing submissions and unavailable analyses are shown separately rather than treated as demonstrated zero-quality work. This rubric does not certify competency, truthfulness or language proficiency.

Use the implementation's supported date normalization when explaining yearless entries; do not imply ambiguous dates can always be resolved. Narrative criteria still require evidence and are not a word-count or English-fluency test.

### Attendance risk

Attendance analysis uses up to the latest 20 completed scheduled workdays and excludes today. Percentage-based classification requires at least five reliable eligible workdays. Attendance below 80% raises High risk; attendance from 80% to below 90% raises Medium risk. Two consecutive unexplained absences raise Medium risk and three or more raise High risk. Completion projections and deadline conditions can also raise the classification according to the documented rules. Completed progress and insufficient or unavailable evidence are represented separately. Optional AI explanations do not replace these calculations, and projections are estimates rather than guarantees.

### Student journal and support workflow

After signing in, students use their assigned workflow to submit requirements, record attendance and prepare journal entries. Optional AI refinement is requested by the student and reviewed before use. The prepared journal migration saves the submission and its analysis job through the backend. Separate consent and operational safeguards determine whether later workplace-concern analysis may run. A potential concern can create a private coordinator review item and in-app notification; it does not automatically notify the company or supervisor.

Students can also use “Get workplace support” without waiting for AI detection. A description is required; the incident date, attachment and immediate-safety checkbox are optional. Supporting proof is not required to ask for help. The form identifies the assigned coordinator and explains privacy and monitoring limitations. Successful submission shows “Sent—awaiting coordinator review”; a failed submission preserves the draft. Coordinators review, contact, act and resolve the concern, keeping it open when follow-up is needed.

### Architecture and release status

The client uses authenticated backend submission for the prepared journal workflow. The Node/Express backend stores the journal and analysis job together. Consent, input limits, spending reservations, duplicate prevention and stop controls govern the prepared worker path before any eligible provider request. Coordinator case access and notifications remain private. Hosted worker installation, updated installed-client verification and the controlled Firestore-rule migration are separate release steps; locally passing tests do not establish production activation.

### Evaluation limitations

The completed preliminary evaluation contains 12 synthetic examples: four each in English, Filipino and Cebuano. All 12 genuine Claude predictions agree with the draft labels human-approved by Loui Jay Naquines. These are AI-assisted, human-reviewed reference examples, not an independent blind test. Agreement on this small invented set is not evidence of general 100% accuracy or reliable real-world safety detection. Report software regression tests separately from provider evaluation and future participant/usability results. See `WORKPLACE-REVIEWED-EVALUATION-RESULTS-2026-10-24.md` for the recorded evaluation evidence.

## Still requires human/document work

- Apply and review these corrections in a working copy of the paper, then update corresponding figures and captions consistently.
- Confirm final onboarding, actual release status and supported DTR escalation behavior before writing definitive workflow claims.
- Preserve separate legitimate company invitation, evaluation and announcement workflows; the privacy restriction here concerns workplace-support and detected-concern reports.
- Do not invent participant results, research citations, adviser approval, production readiness or deployment evidence.
- Perform a rendered Word/PDF layout review after the eventual manuscript edits.

## Implementation follow-up outside this content review

The remaining release work is the controlled hosted/client/rules cutover and installed-release verification, operational backup/key-custody and attachment-restore evidence, and broader independent language evaluation. These are not completed by correcting the manuscript. No deployment, APK or paid provider request is authorized by this document.
