# Workplace Support Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans task by task. Track the checkboxes below.

**Goal:** Students privately submit workplace concerns and view status; their current assigned coordinator reviews, contacts, acts and resolves.

**Architecture:** Backend-owned immutable reports, private coordinator events, authenticated attachment delivery, and generic in-app notifications. Resolve access from the student's current section on every operation, not a historical recipient ID. Reuse existing authentication, uploads where safe, navigation and UI components.

**Tech Stack:** Express, Firebase Admin/Firestore/rules, existing Cloudinary integration subject to private-delivery verification, React web, Expo React Native.

**Spec:** Approved conversation specification reproduced below. Engineering defaults remain proposals for review.

## Global constraints and approved behavior

- Home CTA “Get workplace support” below the company placement card; immediate submission independent of logbooks.
- Required description in the student's preferred language; optional incident date, supporting attachment, and immediate-safety checkbox.
- Checkbox marks high priority. Warn that PATHWAY is not monitored continuously and is not an emergency service.
- Show current coordinator's name and: “Your report goes privately to your coordinator. Your company or supervisor will not be notified automatically.”
- Success copy: “Sent—awaiting coordinator review”. Preserve text on sending failure.
- Students can view initial report/attachments/status, but cannot edit, message or add files after submission.
- Workflow Review → Contact → Act → Resolve. Unreachable students stay open for follow-up.
- Student statuses: Submitted, Under review, Following up, Resolved. Private investigation notes never reach student responses.
- Access transfers to the new assigned coordinator, is revoked from the former coordinator, and is audited.
- In-app notifications only; no email or automatic company contact, AI calls, grading, attendance changes, placement changes or clearance decisions.
- Synthetic local/emulator development only; production release requires separate approval.
- Reuse the current visual language; no thick left-border cards. Read mobile AGENTS.md and exact SDK 54 documentation before mobile code edits.

## Proposed defaults requiring review

- One optional attachment, maximum 5 MB, PDF/JPEG/PNG. No public delivery URLs and no automatic content analysis.
- Description: 1–8,000 trimmed characters; optional valid calendar date no later than today's Philippine date.
- Existing authentication/password replacement safeguards remain. Do not apply attendance/placement/clearance eligibility locks to support requests.
- Missing coordinator: keep draft and show unavailable-recipient message; never claim delivery.
- No unencrypted persistent draft storage; preserve drafts in memory on failure. Students explicitly choose whether to submit without a failed attachment.
- First version entry is Home only. Automatic AI workplace detection and other analytics remain separate projects.

## Review focus

1. Reassignment during active sessions/downloads: old access must be denied immediately; previously downloaded files cannot be remotely revoked.
2. Notifications and logs must not leak descriptions, attachments or private notes.
3. Submission timeout/retry/concurrency must not duplicate reports or notifications.
4. Failed optional uploads must preserve text and must not silently drop the file.
5. Cleared/no-placement students and mixed-language text must not be blocked by unrelated OJT submission restrictions.

## Storage and interfaces

Create `workplaceSupportReports/{reportId}` containing studentId, department, sectionIdAtSubmission, immutable description/incidentDate/immediateSafety/attachment metadata, status, version and timestamps. Private notes/events live in a backend-only subcollection. Store opaque asset references, not delivery URLs.

Create `installWorkplaceSupport({app,db,requireUser,requireStaff,allowRate,audit,uploads})` in `PATHWAY-backend/workplaceSupport.js`; install from `server.js`.

- `GET /student/workplace-support/context`: current recipient display name and availability.
- `POST /student/workplace-support`: {requestId,description,incidentDate?,immediateSafety,attachmentIntentId?} → {id,status}. Server derives identity, priority and recipient; requestId is an idempotency key reused on retries, conflicting reuse is rejected.
- `GET /student/workplace-support?cursor=...` and `GET /student/workplace-support/:id`: paginated owner-only summaries/details, explicitly projected without private fields.
- `GET /coordinator/workplace-support?cursor=...` and `GET /coordinator/workplace-support/:id`: current assignment authorization; high priority first, newest first within priority.
- `POST /coordinator/workplace-support/:id/events`: {requestId,expectedVersion,action,note?,contactOutcome?}. Actions acknowledge/contact/record_action/resolve. Reject stale versions; unreachable contact sets Following up. Resolution requires recorded successful contact and a reason.
- Dedicated support attachment intent/finalization/download routes. Validate actual file metadata, signature, ownership, type/size, single use and current authorization; stream privately with no-store headers.

Notifications contain only type workplace_support, reportId, priority, generic title, time and read state. Read is distinct from acknowledged/resolved. Historical recipient IDs must not override current assignment permissions.

## Task 1 — Report API and permissions

**Files:** create `PATHWAY-backend/workplaceSupport.js`, `security-tests/workplace-support.test.js`; modify `PATHWAY-backend/server.js`, root `firestore.rules`, and test discovery in `security-tests/run-emulator-tests.js` if necessary.

- [ ] Write failing tests: required description, valid date, role/owner denial, immutable records, missing coordinator, idempotent same-payload retry and conflicting-payload rejection.
- [ ] Run `node --test security-tests/workplace-support.test.js` using isolated emulator fixtures; confirm missing implementation fails.
- [ ] Implement the named interfaces and transactionally read fresh student/section authorization during mutations. Deny direct client writes and all unauthorized report/private-event access in rules.
- [ ] Test no-placement, cleared and forced-password-change cases independently; reject unrelated students, unassigned coordinators and other roles.
- [ ] Run new tests and `npm run test:security`; inspect diff and commit only task-owned files once execution is authorized.

## Task 2 — Protected attachments

**Files:** create `PATHWAY-backend/workplaceSupportAttachments.js`, `security-tests/workplace-support-attachments.test.js`; modify report installer and only necessary shared helpers in `cloudinaryUploads.js`.

- [ ] First test oversize/type/signature mismatch, reused intents, other-student files, incomplete uploads, missing assets and reassigned downloads.
- [ ] Verify real provider private/authenticated delivery with synthetic assets before reusing helpers. A guessed/copied ordinary public URL must not retrieve the asset. Stop and report a blocker if this protection cannot be verified.
- [ ] Implement attachment routes, opaque asset references, authenticated streaming, bounded single-use upload intents, safe download headers and no-store caching.
- [ ] Bound orphan cleanup to uncommitted support assets; never touch existing requirement uploads. A failed attachment cannot silently become a successful attachment-free report.
- [ ] Run new tests and existing cloudinary metadata regressions; record mocked versus real-provider verification separately.

## Task 3 — Workflow, notifications and reassignment

**Files:** extend report module; create `PATHWAY-backend/workplaceSupportNotifications.js`, `security-tests/workplace-support-workflow.test.js`; inspect section reassignment writers before wiring transactional transfer handling in `server.js`.

- [ ] Write failing tests for transitions, stale versions, duplicate events, required resolution reasons and unreachable-contact resolution denial.
- [ ] Implement workflow events, private notes, version checks and audit summaries without sensitive text. Create retryable generic in-app notifications without duplicate reports/notices.
- [ ] Authorize every list/detail/event/download by current assignment. Transfer handling must notify the new coordinator and revoke old report and historical-notice access.
- [ ] Wire existing assignment writers transactionally where possible; if reassignment bypasses these writers, require a bounded reconciliation mechanism before release, not a page-open-only workaround.
- [ ] Test cross-department changes, deleted sections, stale old sessions, transfer during delivery, and failures between report creation and notification delivery.

## Task 4 — Student screens

**Files:** create `PATHWAY-master/screens/WorkplaceSupportScreen.js`, `services/workplaceSupport.js`; modify `App.js`, `screens/StudentDashboard.js`, and notification navigation in `screens/NotificationsScreen.js` as needed.

- [ ] Test description/date validation, optional files, no post-submit edits, double taps, network timeout idempotency and draft preservation using synthetic API responses.
- [ ] Add Home CTA and support form/history/detail navigation using existing AppText, theme, dialogs and keyboard avoidance. No unrelated avatar/theme changes.
- [ ] Show recipient/privacy/safety information before submission; exact success copy only after server confirmation. Preserve text/files on failure and make file removal explicit.
- [ ] Refresh status on focus; never expose coordinator notes or put sensitive report/draft data in plain localStorage/AsyncStorage.
- [ ] Check narrow screens, large fonts, keyboard coverage, long names, mixed-language text and offline/reconnect on device.
- [ ] Run `npx expo export --platform android --output-dir ../output/release/workplace-support-check`; treat this as bundling only, not device acceptance.

## Task 5 — Coordinator UI

**Files:** create `PATHWAY-web/src/components/WorkplaceSupportPanel.js` and `.test.js`; integrate in `src/pages/NotificationsTab.js` and `CoordinatorDashboard.js` with their affected tests.

- [ ] Write failing tests for priority sorting, name/company search, private notes, allowed transitions, required reasons, stale events and lost assignment.
- [ ] Add a distinct Workplace Support area within the existing notifications workspace, preserving announcements and using existing search/dialog/card components.
- [ ] Display Review/Contact/Act/Resolve actions and unresolved follow-ups. Company contact is never automatic. Server remains authoritative when a stale screen displays old permissions.
- [ ] Verify no sensitive browser persistence, accessible controls, empty/error/loading states and responsive layout.
- [ ] Run `npm test -- --runInBand` and `npm run build` from `PATHWAY-web`.

## Task 6 — E2E and release handoff

**Files:** after inspecting existing E2E tooling, create `PATHWAY-web/e2e/workplace-support.spec.js` with minimal necessary test configuration; record results in `output/release/workplace-support-acceptance.md`.

- [ ] Browser/emulator journey: submit → one coordinator notice → acknowledge → unreachable stays Following up → successful contact/action → resolution → student sees public status only.
- [ ] Reassign while old/new/student sessions are open; old detail/download/notice reads fail and new coordinator can continue.
- [ ] Test initial attachments, duplicate retries, unavailable recipient, offline failures, concurrent state changes and tenant isolation. Do not use real student reports.
- [ ] Obtain independent code/security review; fix blocking findings and rerun affected/full regressions.
- [ ] Report mocked, emulator, protected-provider, browser visual, Android export and installed-APK evidence separately. Do not claim visual/device success from bundle output.
- [ ] Present rollout and rollback steps for rules/indexes, backend, portal and one updated preview APK; obtain separate approval before deployment.
- [ ] After approved deployment, retest installed APK and portal. Rollback disables new submissions while preserving reports and protected access. No AI activation or email.

## Handoff

This document changes no product code or production settings. Confirm proposed file/description/date defaults and choose inline implementation with independent final review or subagent implementation with per-task review before execution. Private attachment protection and reassignment access tests are release blockers.
