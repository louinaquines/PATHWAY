# Requirement auto-check and auto-approve — proposed design (Nov 12, 2026)

Status: **proposal only. No code, rules, deployment or paid AI calls were changed by this document.**
Author: Claude, at Adrian Cortes's request. Basis: manuscript Program Spec (e) "AI-Assisted Requirement Validation" (Green/Yellow/Red) plus the current code (`documentAiReview.js`, `DocumentTriagePanel.js`, per-requirement expected-text settings in `reviewAnalysis.js`).

## 1. What exists today
- Coordinators configure requirements per section (name, category, deadline) and can store **expected text terms** per requirement.
- Coordinator can run an **optional, manual** Claude triage on a reviewed text excerpt of a PDF. Result is advisory; Red only sends guidance, never rejects.
- Images and scanned PDFs are manual-review only. No reference/template file, no name check, no automatic approval.
- Gap vs. manuscript: no automatic check on upload and no auto-approve.

## 2. Goal
1. Coordinator uploads a **reference file** (a sample of what a correct document looks like) for each requirement.
2. Coordinator turns on **Auto-check** per requirement. Optionally also **Auto-approve**.
3. When a student uploads, the system automatically checks it against the reference and confirms the **student's name appears on the document**.
4. Clear passes are approved automatically (if allowed); anything uncertain goes to the coordinator.

## 3. Coordinator setup (Requirements → Edit requirement)
New "Automatic checking" block on each requirement:

| Setting | Values | Default |
|---|---|---|
| Reference file | PDF/JPG/PNG, max 5 MB, private Cloudinary (authenticated) | none |
| What must appear | short list of required phrases, e.g. "Certificate of Good Moral Character", "Registrar" (reuses existing expected-text terms) | empty |
| Name must match student | on/off | on |
| Auto-check on upload | on/off (needs a reference file or required phrases) | off |
| Auto-approve when all checks pass | on/off (only available when auto-check is on) | off |
| Notes for the checker | e.g. "must have dry seal and signature" | empty |

- "Apply to all sections" button reuses the existing section-defaults flow.
- Reference file preview + "Test with a sample" button (coordinator uploads any file and sees the result without saving anything).
- Changing the reference file creates a new **reference version**; old results keep pointing to the version they used.

## 4. What happens when a student uploads
1. Upload goes through the existing signed, single-use Cloudinary flow (unchanged).
2. Backend saves the submission as **In review** and queues one check job (same durable queue/lease/budget pattern as the journal worker; never blocks the upload).
3. **Text extraction** (server side): PDF text layer first; images/scanned PDFs are rendered to images.
4. **Name check — deterministic code, not AI:**
   - Compare the student's profile name (first, middle, last) with the document text.
   - Normalise: lowercase, remove accents/punctuation, handle "LAST, FIRST M." order, middle initial vs full middle name, "Ma." = "Maria", suffixes (Jr., III).
   - Pass = first + last name found (middle optional). Close-but-not-exact (1–2 letter difference) = **Needs review**, never a pass.
   - Image-only documents: Claude reads the name, code still does the comparison.
5. **Document check — Claude (claude-haiku-5-5, vision allowed for images/PDF pages):** sends the reference file + the submission + requirement name + required phrases + coordinator notes. Claude returns strict JSON:
   - `documentTypeMatches` (yes/no/unsure), `requiredPhrasesFound[]`, `missing[]` (e.g. signature, seal, date), `nameOnDocument`, `issueDate`, `concerns[]`, each with a quote or page reference.
   - Invalid/unparseable output = **Needs review**, never a pass.
6. **Result colour (decided by code from the checks):**
   - **Green** — type matches, all required phrases found, name matches, no missing items, not expired.
   - **Yellow** — anything unsure, partial name match, unreadable/low-quality scan, AI unavailable.
   - **Red** — clearly a different document, or name clearly belongs to someone else.
7. **Action:**
   - Green + auto-approve on → status **Approved (auto)**, student notified, audit log written.
   - Green + auto-approve off, or Yellow → stays **In review**, coordinator sees the colour and reasons first in the queue.
   - Red → stays **In review** with a "Likely wrong document" flag; student gets a guidance notice to check and re-upload. **Never auto-rejected**; rejection stays a coordinator decision with a reason.

## 5. Coordinator Requirements page improvements
- Queue sorted by colour: Red → Yellow → Green pending → Approved.
- Filter chips: All / Needs review / Auto-approved / Flagged / Missing.
- Per-student row: colour badge, one-line reason ("Name mismatch: document says Juan Santos"), uploaded time.
- Review drawer: submission and reference **side by side**, extracted name highlighted, checklist of what passed/failed, Claude's quoted evidence.
- Buttons: Approve, Reject (reason required), **Undo auto-approval** (returns to In review, notifies student, audited).
- Bulk approve for Green items.
- Section summary: % submitted, % approved, # needing review.

## 6. Safeguards (needed for the defense and real use)
- **Consent/disclosure:** students must be told documents are sent to Anthropic for checking (Data Privacy Act RA 10173). Coordinator can keep auto-check off.
- **Authenticity limit:** AI cannot prove a document is genuine (signatures/seals can be faked). Paper wording: "AI-assisted pre-screening", not "verifies legitimacy".
- **Auto-approve is reversible**, audited (who/what/when/reference version/AI result), and can be switched off per requirement instantly.
- **Budget:** reuse daily attempt/spending caps; when the cap is hit → Yellow "check delayed", never a pass.
- Only the student's own file, the reference file and the requirement settings are sent. No other profile data.
- Reference files are private (authenticated delivery) and visible only to assigned coordinators.

## 7. Implementation plan (estimate)
| Step | Work | Files |
|---|---|---|
| 1 | Requirement settings fields + reference upload/download API | `server.js` / new `requirementAutoCheck.js`, `cloudinaryUploads.js`, `SectionsTab.js` |
| 2 | Name-match helper + tests (Filipino name formats) | new `nameMatch.js` + tests |
| 3 | Check job queue/worker with budget & lease (reuse journal worker pattern) | new worker module |
| 4 | Claude adapter (vision, strict JSON, quote validation) | extend `documentAiReview.js` |
| 5 | Auto-approve / guidance notices / audit / undo | `server.js` decision route |
| 6 | Requirements page UI (queue, drawer, side-by-side, bulk) | `CoordinatorDashboard.js` requirements area, new components |
| 7 | Student disclosure + status labels in app | `RequirementsScreen.js` |
| 8 | Evaluation: 20–30 synthetic documents (right/wrong type, name mismatch, blurry) and report results honestly | project-notes |

## 8. Manuscript wording to update
- Program Spec (e): "...classifying each submission into Green (passes automated checks; may be auto-approved if the coordinator enables it), Yellow (needs manual review) or Red (likely wrong document; coordinator decides)".
- Add: reference-file configuration, deterministic name matching, reversible auto-approval, consent and authenticity limitations.

## 9. Open decisions for the team
1. Allow auto-approve at all, or only "pre-check + bulk approve"? (Recommended: allow, default off.)
2. Which requirements are eligible (e.g. not MOA/endorsement letters with signatures)?
3. Name rule: is first + last enough, or must middle name match too?
4. Expiry rules (e.g. medical certificate valid 6 months)?
