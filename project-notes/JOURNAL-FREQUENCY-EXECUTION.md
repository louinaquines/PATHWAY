# Department journal frequency — execution ledger

Approved scope: Sections Management title action, Daily/Weekly and Save only; immediate department-wide changes; Weekly default; student UI, review, notifications, analysis and duplicate protection; preserve existing entries/drafts and attendance credit; test, deploy web/backend and one preview APK.

Ruling: work on dedicated codex/department-journal-frequency branch in the existing checkout to retain the owner's large uncommitted accepted UI baseline. Use a clean release candidate for publication; do not include unrelated dirty work in the backend release.

Ruling: new mobile app uses a separate period-aware submission endpoint. Existing consent/worker migration remains independent. Once a department explicitly saves a frequency, legacy direct journal writes must be blocked so older APKs cannot bypass the policy. Existing entries remain readable and revisable through the period-aware backend.

Tasks: backend settings/period enforcement; coordinator control/review; student live settings/draft handling/history; regression/browser verification; isolated release; one EAS preview build.

Baseline: coordinator web 246/246; backend emulator 514/514; analytics 6/6; production web build passed. These are baseline evidence, not feature verification.

Implementation status (Oct 27): backend settings and period-aware endpoint implemented; coordinator title action/dialog and review/export updated; student polling/focus refresh, draft confirmation, historical titles, backend-only submission implemented. Android versionCode is now 8.

Verification: new focused emulator 11/11 pass; actual mobile recovery/consent 9/9; full web 54 suites/252 tests pass; production portal build passed. Full backend suite is running, session 80740, log output/release/journal-frequency-backend-full.log.

Review: Pasteur agent 01a178eb-6130-7272-8e4e-497fc1b94759 found three P2 cases; all patched and regression tested: retry immutable unresolved receipt before changing reporting context; continue legacy saved drafts through submitDraft with reservations; deny missing departments in legacy API/rules. Follow-up review requested and pending. Department is bound into context/payload to detect transfer even when revisions match.

Release worktree: C:/Users/Lenovo/.codex/worktrees/journal-frequency-release/PATHWAY-main, based on origin/main 0000cdf. Created/attached through app tool; active app cwd changed, so ALWAYS pass explicit primary workdir for normal work. Outside-workspace writes/Git operations require escalation. Primary branch codex/department-journal-frequency retains pre-existing dirty work. Candidate preparation script tmp/prepare-journal-frequency-release.cjs already ran once (not idempotent); candidate tests passed 11/11 using tmp/run-journal-frequency-candidate.cjs, ports 9298/8288/4498/4598. Tests use primary dependencies via NODE_PATH.

Live rule baseline fetched read-only via existing Firebase CLI auth to output/release/journal-frequency-live-baseline.rules; release projects/pathway-57400/rulesets/9bacc583-565a-46d8-bd44-e30ace9d18dc, SHA256 0c2a715f3c8c508b4700e198adb36ca7b7a09d908efb69a76ae26bd05ddad105. Candidate differs by journal guard plus explicit deny-only attendance private matches from Git baseline; prefer rebuilding candidate rules from exact live baseline with only journal guard before deployment.

Deployment access: CUA Render tab renderTab id 2 is signed in, opened service https://dashboard.render.com/web/srv-db4iq96i0phs73cr7au0 (PATHWAY-backend). No deploy/push yet. Do not inspect environment secrets. Need wait tests/review, publish minimal backend revision, manual deploy using existing service, verify new endpoints return 401 with portal CORS, deploy exact rules, one EAS preview build, portal hosting at pathway-portal.web.app. Recommend expose coordinator setting only after APK artifact is ready so older clients aren't prematurely blocked.

Remaining: exact-live rules patch/test; final review; actual browser responsive dialog QA; Android export bundle preflight; minimal release candidate packaging check/commit/push/Render live verification; rules/portal deployment; one APK build and artifact validation. No production records or settings have been modified yet.
