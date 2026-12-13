# Staff review under candidate journal rules — October 24, 2026

## Result

Focused real-emulator run: 3/3 journal-named security tests passed, zero failures/skips/cancellations, 7845 ms, script exit 0. This includes the new real-endpoint candidate approval test. It is not a full backend regression or deployed acceptance.

Test-only addition: PATHWAY-backend/security-tests/security.test.js, 'candidate journal rules deny staff direct edits while coordinator API approval remains authorized'. No application code or rule-file changes.

## Verified selected behavior

- Seeded one invented journal through the isolated test fixture, then installed the candidate in the test emulator project without changing on-disk rules.
- Authenticated admin and assigned coordinator can read that journal but cannot directly update its status through Firestore.
- Admin and foreign coordinator POSTs to the real review endpoint receive 403, and journal data remains unchanged after those denied operations.
- Assigned coordinator POST approval receives 200. Original/refined notes, hours, source revision and analysis-status fields remain unchanged; status/review attribution are saved.
- Duplicate approval receives 409. Exactly one audit for this entry and one newly created student in-app approval notice are observed, excluding existing notices.
- Finally reloads original rules and checks both active and candidate decoded UTF-8 source strings unchanged. No live rule deployment.

## Evidence

RED baseline under current rules: direct admin update unexpectedly succeeded, causing assertFails to fail as expected. Log: output/release/staff-journal-candidate-red-2026-10-24.log. Candidate loading/restoration completed the test scenario; this is test-harness coverage of existing backend behavior, not a production bug fix.

GREEN command inside demo emulators: `node --test --test-concurrency=1 --test-name-pattern=journal security-tests/security.test.js`. Log: output/release/staff-journal-candidate-green-2026-10-24.log. Separate Auth 9299/Firestore 8280/hub 4491/logging 4591/websocket 9250 avoided the active phone demo on 9099/8080. All candidate switching and seeding targeted the isolated ports. Audit emulators shut down afterward. Syntax and scoped diff checks passed; no full-suite rerun is claimed.

## Boundaries

Independent read-only review found no Important/Critical gap for this selected scope. Deferred minor checks: compare literal file buffers rather than decoded text; assert every audit actor/student/status and notice sender field; add a distinct same-department-but-unassigned coordinator case (the tested foreign coordinator is in another department). These are not silently claimed as covered. Review was static, not an independent test rerun. Ruling on review boundaries: emulator evidence supports only the selected local contract; production permissions, operational writer policy and hosted/native release readiness remain separate gates.

This closes the selected local candidate-plus-real-coordinator-approval and explicit admin-refusal check. It does not approve minimum-version enforcement, operational/manual admin workflow removal, backup restoration, hosted scheduling, deployed permissions or deployment. Candidate rejection workflow is not separately executed by the new test; existing current-rule approval/rejection coverage remains distinct. No production data/settings, email, paid Claude calls, APK build or installed standalone app change.
