# Staff journal-write audit — October 24, 2026

Subsequent evidence: [candidate staff-review acceptance](STAFF-JOURNAL-CANDIDATE-ACCEPTANCE-2026-10-24.md) now verifies a real coordinator approval under candidate rules, explicit admin/foreign-coordinator API refusal, direct staff mutation denial, source preservation and singular audit/notice. Focused journal security run 3/3 passed. Earlier pending references below describe this audit's prior checkpoint, not the current selected integration result. Operational/manual writer confirmation and release authorization remain open.

Scope: current PATHWAY-web/src staff pages/components, PATHWAY-master screens/services, and PATHWAY-backend application modules. Read-only source inventory and focused local tests. Archived builds, installed historical APKs, external scripts and Firebase Console/manual operational edits are not covered.

## Current call paths

| Workflow | Current implementation | Candidate-rule effect |
|---|---|---|
| Coordinator approve/reject | LogbookTab.handleAction posts to /coordinator/students/:studentId/logbook/:entryId/decision | No client journal write; backend Admin SDK transaction is not governed by client rules |
| Backend review | server.js requires coordinator role, fresh same-department/assigned-section ownership, open records and pending entry; writes decision, student in-app notice and audit in one transaction | Intended route remains available; combined candidate+real review integration still needs explicit rehearsal |
| Coordinator journal display/export/notifications | Firestore reads in LogbookTab, SubmissionNotifications and studentRecordsExport | Candidate preserves the current read conditions; selected owner read verified separately, not every staff query |
| Journal analysis and review settings | journalAiReview reads original notes and returns advisory results; reviewAnalysis writes review checks or section keywords, not journal content | No direct client journal write found; AI requests are separate paid/permission boundaries and were not invoked |
| Web admin screen | No journal edit/approve/delete action found; direct updateDoc writes its own profile fields | No existing journal UI to migrate in inspected source |
| Native admin screen | Dashboard counts/navigation; no journal-writing implementation found | No existing journal UI to migrate in inspected source |
| Student submissions | Backend submission API or explicitly retained legacy direct-write branch | Legacy student path is the known incompatible writer under candidate rules |
| Workplace processing | Server-side worker reads originals and writes operational jobs/cases, not staff client journal edits | Candidate does not establish hosted readiness or alter server-side authority |

No current staff client logbook setDoc/addDoc/updateDoc/deleteDoc/batch/transaction write was found. Other direct staff writes found concern user profile fields, message-read flags and notification-read flags, not logbook documents. This is a bounded source audit, not proof that every deployed/external writer has been inventoried.

## Role-policy difference to preserve explicitly

Current Firestore rules allow some administrator journal updates directly. The candidate denies all direct logbook writes, including staff. The protected journal decision endpoint explicitly permits coordinators only; an admin cannot use it as an equivalent general edit override. No inspected admin screen depends on that override, so no new admin endpoint was added. Before actual cutover, the owner must confirm no operational/admin-console workflow relies on direct journal edits. Do not silently broaden staff authority to make a rule deployment pass.

## Fresh verification

- Backend command inside separate demo emulators: node --test --test-concurrency=1 --test-name-pattern=coordinator.logbook.reviews security-tests/security.test.js. Result: 1/1 passed, zero failed/skipped/cancelled, 5885 ms, script exit 0. Exercises unauthenticated and student/foreign-coordinator refusal, invalid status, assigned approve/reject, stored decision, audit and in-app notification. No admin-role request assertion is claimed from that test; coordinator-only admin refusal is a source finding.
- Emulators used Auth 9299, Firestore 8280, hub 4491/logging 4591 and websocket 9250, separate from phone-demo 9099/8080. CLI warned about the same demo project ID running twice; explicit endpoints kept test storage separate. The audit emulators shut down normally. No reset or test seeding was run against the phone-demo ports.
- Web command: node node_modules/jest/bin/jest.js --runInBand --watch=false --runTestsByPath src/pages/LogbookTab.test.js. Result: one suite/one test passed. This checks attendance display and journal navigation, not executable approve/reject component coverage.
- Evidence: output/release/staff-journal-audit-backend-2026-10-24.log and staff-journal-audit-web-2026-10-24.log. Test emulator configuration is output/release/staff-journal-audit-emulators.json; active firebase.json and rule files were not changed.
- Initial attempted combined-filter shell command failed parsing before emulator startup; not counted as a test result. Corrected focused command above completed successfully.

Prior candidate direct-write denial and sequential rollback tests remain separate dated evidence. Neither this fresh focused backend test nor the web component test ran a real staff-review request while candidate rules were installed. No full backend/web suite, hosted release, paid AI call, email, APK build or production write is claimed.

## Outcome and next step

The inspected current staff screens have no direct journal writer requiring migration. Preserve coordinator-only decisions and the existing authorization checks. Next local integration check: prove an actual authorized coordinator backend decision still succeeds under the candidate while direct staff mutation remains denied; verify admin API refusal explicitly. Actual rollout remains blocked on installed-client transition, operational writer confirmation, hosted/backup evidence and deployment authorization.
