# PATHWAY phases 1–4 acceptance — October 25, 2026

Dependency follow-up: `PHASE-4-DEPENDENCY-RISK-ASSESSMENT-2026-10-25.md` records five underlying packages behind the6mobile/9backend-tool findings, inspected runtime/tooling boundaries and closure requirements. Assessment is complete; remediation/real-use security sign-off remains open. No application or dependency change was made by that assessment.

Single evidence checklist for the authorized scope audit, local workflow/failure testing and security pass. Latest result: local support integration and scoped browser acceptance completed; independent security findings fixed and verified. Backend506/506 plus affected-path final95/95, portal234/234, final helper/packaging8/8. Counts overlap. Phase4 release sign-off remains open for residual dependency findings and installed/provider release gates. See “Integrated local acceptance” below; earlier sections are historical checkpoints. Official Word manuscript/diagrams remain untouched. No deployment, APK, paid Claude request, production mutation or real email is part of this batch.

## Scope / workspace ruling

Audit target: existing main checkout `C:/Users/Lenovo/PATHWAY-main`, base HEAD `63524ec`, with substantial existing modified/untracked work. User asked to keep one project and test current changes. Preserve all prior edits; do not reset, stage, commit, merge or push. Read-only Git inspection required sandbox escalation; no new worktree is created from an older committed snapshot that would omit the changes under test.

Current source is not a frozen installed release. Tests, source hashes and final findings must identify this boundary. The existing release manifest covers selected workplace sources, not all repository/dependency/Dockerfile contents.

## Phase 1 — implementation inventory

| Required area | Current source and verification boundary |
|---|---|
| Authorized roster/accounts/sections | Backend provisioning/registration/reset and coordinator/admin interfaces exist; core security suite exercises ownership, reimport and initial-password requirements. |
| Requirements/upload/resubmission | Server-signed single-use upload intents, private download and review APIs exist. Intent limit is 60/hour per student; other operations have separate limits. Provider transport in local tests is fictional. |
| Company/placement/endorsement/final approval | Backend ownership, proposal revision, official assignment, approval gates and private endorsement APIs exist; portal components have tests. Real email is excluded. |
| Attendance/hours/location/risk | Server attendance/geofence checks, projections, risk notices and scheduled checks exist; deterministic calculations and emulator tests are distinct from live GPS/device proof. |
| Journals/scoring/consent/queue | Optional refinement, original notes, completeness scoring, v2 consent and backend queueing exist. Legacy direct-write mode remains pending controlled release migration. |
| Potential-concern detection/review | Prepared default-off worker/runtime and local-only coordinator review exist. Synthetic providers do not establish semantic detection accuracy. |
| Direct “Get workplace support” | **Not integrated in this checkout.** Exists in parked `workplace-support` worktree. Earlier all-implemented summaries and demo instructions overstated its availability. Preserve parked work; integration requires compatibility review and respect for earlier no-merge boundaries. It cannot pass end-to-end here. |
| DTR | Comparison and coordinator review exist. Inspected `dtrReview.js` saves comparison/audit on coordinator request; it does not create an automatic mismatch escalation queue or notification. That promised automatic workflow remains a gap. |
| Document triage/resubmit | Inspected `documentAiReview.js` and DocumentAiAssistance return optional advisory findings from reviewed excerpts. No automatic Green/Yellow/Red resubmission workflow is established by those modules. Manual rejection/resubmission is separate. |
| Evaluations/clearance/messages | Backend role/scoping and completion gates and portal components exist; complete installed/hosted acceptance remains separate. |
| Recovery | Selected synthetic encrypted Drive custody round trip passed previously; not full production recovery. |

## Phase 2 — actual local workflow evidence

- [x] Initial core backend emulator suite: 391/391 passed, exit0. This is the initial run, not the final source freeze after fixes.
- [x] Expanded backend run: **405/405 passed**, zero failures/skips/cancellations, exit0, approximately782 seconds. Post-review core-account/candidate verification passed51/51; explicit strengthened candidate checks passed2/2. The long run began before the final account-helper review fix; use subsequent affected API/helper runs as final-fix evidence, not a claim that every test loaded one identical frozen source snapshot.
- [x] Portal component suite: 46 suites / 201 tests passed, exit0; this includes mobile journal components in host shims, not a real APK.
- [x] Vite configuration/environment tests: 5 passed.
- [x] Hosting configuration tests: 3 passed; no Hosting publish performed.
- [x] Production-path portal compilation succeeded with synthetic demo identifiers and non-routable HTTPS API origin; no deploy or runtime backend contact. Large JavaScript chunk warning remains a performance observation. An initial localhost production build was correctly refused by the configuration guard.
- [ ] Real browser walkthrough: blocked because local browser automation is disabled in Work settings. Owner said they would enable it; a subsequent browser discovery still reported disabled. Do not bypass this restriction or substitute component tests for observed clicks.
- [ ] Direct student support journey: blocked by parked feature, independent of browser availability.

## Phase 3 — failures and edge cases

Main emulator run covers stale authorization/reassignment, duplicate requests, failed/uncertain delivery, consent withdrawal, interrupted worker execution, date rollover, spending ceilings, stopped restart and retained accounting. Record its final count rather than assuming the previous 391-test pass.

Broader helper run reproduced two real packaging failures: missing `workplaceRealUsePolicy` transitively and absent server entry-point dependencies in Dockerfile. Existing tests failed before the fix. Docker COPY list now includes the required policy, dispatch and concern modules. Strengthened package test imports dispatch and review modules from the isolated packaged directory. Focused packaging/preflight verification passed **9/9** after the fix. This is simulated Docker COPY/load coverage, not a built container.

The normal backend runner previously omitted these packaging checks. It now includes journal packaging, production preflight and runtime dependency checks. Extended non-shared-emulator helper regression passed **281/281**, exit0; these counts overlap other focused checks and must not be summed blindly.

Reproduced/fixed requirement rate mismatch: upload intents allowed60/hour but requirement finalization allowed20/hour. New API regression failed at attempt21 before the change; now attempts1–60 reach payload validation and61 receives429 with Retry-After. Invalid payloads avoid real uploads/writes. This verifies admission in one server process, not 60 successful provider uploads, timed expiry or a distributed multi-instance limiter.

## Phase 4 — security findings and treatment

Initial npm production-dependency audits (package/version metadata only):

- Backend: one high body-parser compressed-request denial-of-service finding and moderate Nodemailer recipient-parser findings.
- Portal: zero reported vulnerabilities.
- Mobile dependency tree: seven high findings including propagated Expo/CLI findings, image-size, undici and node-forge. These do not establish seven independent APK runtime vulnerabilities; assess tooling/runtime exposure separately.

Backend dependency regression tests were added and observed failing for the vulnerable installed versions. After the initial suite finished, compatible patches installed body-parser2.4.0 and runtime Nodemailer10.2.1. Fresh backend production-dependency audit reports zero findings. Focused packaging/preflight/dependency verification passed12/12. The local compressed-body robustness probe passed both before and after patching; it is not a successful exploit reproduction. Vulnerable-version assertions supplied the RED evidence. No dependency was updated during the initial suite. `npm audit fix --force` was not used.

Mobile undici6.29.0 was updated to6.29.1 without package scripts or APK construction. Fresh mobile dependency audit now reports six high propagated/tooling findings, not zero. Offline Expo SDK compatibility check reports dependencies up to date but warns offline validation is unreliable; it does not certify native release compatibility. Backend development-tool audit retains21 reported findings (12high/9moderate), including nested test-only Nodemailer10.0.13. These are separate from the clean backend production tree.

Reproduced/fixed disabled-profile access: a profile flag alone did not deny the shared backend or direct rules path. Added `disabled` checks to main API auth and current/candidate rules. Initial two focused API tests passed. Independent review then found account bootstrap/password endpoints used separate auth, and staff assertions had been using an already forbidden student-only endpoint. Stronger test now proves valid enabled access first, then disabled-specific API rejection, private profile/password bootstrap rejection and direct-rule denial. Account-path reproduction failed200-vs403 after isolating backend ports; one earlier run failed baseline401 while concurrent suites shared port3110 and is not valid security RED evidence. Test server supports an explicit alternate port. The account helper now checks disabled profiles before both routes and rechecks before password-operation reservation. Post-review verification passed, including the original initial-password replacement/recovery flow.

## Final phase disposition

| Phase | Result |
|---|---|
| 1 — scope audit | Completed for this checkout. Missing/parked integration and advisory-versus-automatic behavior are explicitly identified. This is not a claim all required features exist. |
| 2 — local workflows | Automated API/component checks and production-path portal compilation passed. Complete interface acceptance is blocked by disabled browser access and unintegrated required workflows. |
| 3 — failure cases | Automated interruption, retry, consent, ownership, lease, accounting and boundary checks passed. Actual browser network interruption/phone behavior remains unobserved in this batch. |
| 4 — whole-system security | Confirmed defects fixed and tested; backend production and portal dependency audits clean. Mobile/tooling and backend development dependency findings remain unresolved. Not full security sign-off. |

Required next implementation decisions: integrate the parked manual support feature after compatibility review; implement or explicitly defer automatic document triage/resubmission and DTR escalation rather than claiming optional review is equivalent. Required verification access: enable supported browser automation for the actual interface walkthrough. Keep production processing and rules unchanged meanwhile.

Snapshot: `output/release/phases-1-4-source-snapshot.json` records18 selected source/configuration/lock hashes after the fixes; it is not an installed artifact or entire-repository freeze. Official DOCX hash remains unchanged. No commit/push/merge, deployment, APK, real email or paid provider call occurred. Test emulators terminated normally; no user-owned services were intentionally stopped.

Independent review was static, scoped and read-only; not full-system security certification. Its two Important findings were addressed in one fix pass: separate account-path checks and stronger role-valid API assertions. No second independent review is claimed. Post-review full core API/security plus candidate verification passed **51/51**, including disabled-specific denials, original provisioning/password replacement and recovery, private download, placements, evaluations and coordinator decisions. Subsequent explicit candidate disabled student/admin/coordinator checks plus rollback passed **2/2**. Final pure account-helper/package/dependency checks passed **14/14**. These sets overlap; do not add their counts to the whole-suite count.

Packaging checks load selected copied modules, not an actual container startup or every lazy path. A separate read-only static closure traversal found all45 selected application dependencies reachable from server.js represented in Docker COPY (excluding explicitly local test-runtime paths). No Docker container was built. Nine compiled portal text assets were scanned for two recognized secret patterns (Anthropic key shape and private-key delimiters), with no matches; this is not exhaustive secret scanning. Read-only Git filename checks found no tracked .env/credential-file matches under the selected patterns, not proof of no historic secret exposure. Scoped `git diff --check` passed with line-ending warnings only.

Root/candidate files were edited locally only; historical `firestore.messages-only.rules` snapshot and deployed rules were not changed. Production adoption requires its separately approved rules release. The explicit `disabled` profile flag is distinct from pending/approved onboarding status; these tests do not claim every admin activation setting revokes Firebase sessions.

The saved workplace manifest was refreshed after source changes, with the prior copy retained as `workplace-release-manifest-before-phases-1-4-2026-10-25.json`. Verification returns `matches:true`, `readyForDeployment:false`, `processingEnabled:false`. Its selected-file scope does not freeze the entire repository, Docker image or all dependency locks.

The registry currently reports node-forge1.4.0 as latest, while the advisory includes that version; no available published fix was confirmed. Do not invent a patched version, disable signature verification or silently accept it. Image-size1 has no patched same-major release in the registry; a major override requires API/Metro compatibility proof rather than blind replacement.

Primary body-parser advisory: https://github.com/expressjs/body-parser/security/advisories/GHSA-27r3-jxmh-p828 (patched2.4.0/1.20.9). Audit JSON captures exact finding URLs/ranges. Treat current source policy/config tests as distinct from actual hosted settings. No credentials or student records are inspected.

## Evidence files

`output/release/phases-1-4-backend.log`, `phases-1-4-web.log`, `phases-1-4-helpers.log` (initial failing packaging run), `phases-1-4-extended.log`, `phases-1-4-vite.log`, `phases-1-4-hosting.log`, and the backend/web/mobile `phases-1-4-*-audit.json` files. Read final process exit/counts before marking any running item passed.

## Completion rule

### Continuing phases 2–4 — local checkpoint, October 25

Fresh focused triage/DTR emulator run passed 27/27, zero skips, exit 0 (`phases-2-4-triage-dtr-green.log`). New reproduction tests first failed because coordinator approval withdrawal and changed requirement labels still allowed triage completion; both now discard the result. This run covers private direct-client denial, source replacement, coordinator reassignment, provider failures, atomic rollback and DTR concurrent deduplication. No provider calls occurred.

Fresh portal regression passed 47 suites/206 tests, exit 0 (`phases-2-4-web-current.log`). A real local API regression reproduced a saved decision retry returning success after records were cleared (200 instead of 409); moving the records-open check before receipt replay passed the focused test (`phases-2-4-decisions-green.log`). That test also checks one notification on replay and rejection after document replacement. The full core API/security regression passed 50/50 with zero skips and process exit 0 (`phases-2-4-core-current.log`). Its delivery fixtures use a local SMTP test server, not external email. Separate pure document adapter/schema and Docker module-packaging checks passed 12/12. Counts overlap and are not additive. Scoped whitespace checks passed.

Document triage is coordinator-triggered on a reviewed excerpt with explicit sharing confirmation. Red automatically creates advisory student guidance, but official rejection remains a separate reasoned human decision. DTR escalation follows saving a source-bound reviewed comparison; it is not unattended OCR processing. These distinctions remain part of acceptance.

Support integration is now explicitly authorized locally. The integration worker stopped at an account usage limit before adding support modules; no completed integration is claimed. Browser walkthrough and final combined independent review remain open. Earlier release manifest/source snapshot hashes predate these changes and must be refreshed after integration/code freeze. Official DOCX SHA256 was checked again and remains `DCA32951D6F22BA13BE2A73CB0E0DE6DEDC81C88DC51CF8D8351584B88975F77`.

Scope audit may complete with blockers identified. Required user journeys do not pass merely because an API or component test passes. No phase 2–4 full-completion or deployment-readiness claim while required integration, actual walkthrough or high security findings remain unresolved. Continue all unblocked checks/fixes within this batch; request owner action only for a concrete permission, access or policy boundary.

## Integrated local acceptance — October 25, 2026

This section supersedes the earlier parked-support/browser-blocked checkpoint, not the historical test records.

Support is selectively integrated into the current checkout: Home/Gate “Get workplace support”, immutable student form/history/detail, optional protected attachments, private generic notices, coordinator Notifications → Workplace Support, bounded loaded-report search/pagination, and Review → Contact → Act → Resolve. Existing journal consent, budget and migration logic was preserved. Root rules explicitly deny raw support collections; candidate rules retain equivalent implicit denial while preserving their intended journal migration difference. No deployment or candidate rules activation occurred.

Fresh verification: complete synthetic backend run **506/506**, zero failures/skips, exit 0 (`phases-2-4-backend-integrated.log`); portal **49 suites/234 tests**, exit 0 (`phases-2-4-web-integrated.log`); portal production-path compilation succeeded with a synthetic `.invalid` HTTPS backend (`phases-2-4-portal-build.log`). Large-chunk warnings remain. The broad backend run preceded the last shared staff-password guard; its affected-path serial rerun is recorded separately below. Eight final local packaging/transaction-admission/persistence/startup checks also passed. Counts overlap and must not be added.

### Browser evidence

- Real Expo web Home → Get workplace support showed the assigned coordinator, privacy wording, no-proof requirement and continuous-monitoring warning. A mixed-language TEST-only safety report reached “Sent—awaiting coordinator review”; coordinator saw one private generic notice and high-priority report.
- Coordinator review, simulated unreachable contact, successful contact, action and reasoned resolution were exercised. Resolve remained disabled after unreachable contact and before recording action; an empty resolution reason disabled Save. No real contact occurred. Student refresh showed Resolved and original description without coordinator notes/action/reason or editing/follow-up controls.
- A real connection failure was induced by stopping only a disposable loopback backend. The coordinator’s exact note remained intact, “Retry same event” appeared, and reconnection saved one Review event. Controller tests separately cover student draft/attachment recovery and uncertain committed replay.
- Private synthetic PDF delivery/text extraction loaded the source-bound triage UI. A clearly labelled **synthetic saved AI result**, not a Claude call, demonstrated that Red alone did not reject the file; a reasoned human confirmation requested replacement. Source/permission/receipt/provider-response behavior is covered by synthetic API tests.
- A synthetic submitted Form 48 workbook was imported and reviewed through the actual UI. Saving its comparison produced “Potential discrepancy — Needs verification” and a generic DTR coordinator notification. Attendance and document status remained unchanged. A manually entered comparison without submitted-source binding could not be saved.
- Disabling only the disposable synthetic student caused denied refresh to clear private details. Refreshing the list still loaded the other authorized student’s report; the disabled candidate did not abort the page. The test flag was restored.
- The safety checkbox exposed missing web `aria-checked`; the browser reproduction failed, the explicit ARIA state was added, and check/uncheck passed with `aria-checked=true`. Coordinator support controls were inspected at an actual390px viewport (document scroll width384px); no horizontal overflow was observed. The large preexisting mobile coordinator navigation remains. No native keyboard, large-font or installed-APK acceptance is claimed.

Visual proof is saved under the permitted visualization folder: `support-student-resolved.png`, `triage-human-replacement.png`, `dtr-needs-verification.png`, and `support-coordinator-390.png`. Browser tabs and this turn’s walkthrough services were closed after the checks.

### Independent review and fix pass

One independent read-only combined review found three Important issues, no Critical finding in its inspected scope. All three received reproducing failures before fixes: disabled candidate aborting a global page, missing fresh coordinator approval/password checks on support routes, and official document decisions reading assignment outside their transaction. Candidate students are now filtered without treating them as the requesting actor; support actors and recipients are freshly checked; the actual decision transaction reads actor/section before receipt replay. New tests verify transactional admission reads and stale assignment/approval/password denial. This is scoped review plus regression evidence, not an independent second review or whole-system certification.

A final shared-API reproduction also showed coordinator password locks/epochs were enforced only for students. The shared backend guard now applies those restrictions to every role. One rerun accidentally placed the Node concurrency option after filenames, allowing shared fixtures to interfere; that failing invocation (`phases-2-4-final-auth-support.log`) is invalid acceptance evidence. The corrected serial invocation (`phases-2-4-final-auth-support-serial.log`) passed **95/95**, zero failures/skips, process exit0, including the final shared guard, all core API paths and all support suites. This is the post-final-auth-change verification; the506-test run is the earlier broad baseline.

### Local backup recovery correction

Concurrent emulator projects exposed Firebase CLI registry selection choosing a test suite for the demo’s periodic export. Only exports generated by this turn were reversibly quarantined outside `.emulator-data`; older snapshots were preserved. The persistence helper now addresses loopback hub4400 directly and verifies Auth9099/Firestore8080 before exporting; wrong/unavailable services fail closed without registry fallback. Mocked negative/positive checks and a real export through the pinned hub passed. Verified latest demo snapshot: `.emulator-data/2026-10-24T21-07-07-352Z-ad52475f`. Walkthrough services were stopped after that snapshot. This is local synthetic QA persistence, not a production backup/restore certification.

### Remaining release gates

Dependency follow-up: the full backend candidate reports0audit findings and passed122integration tests plus3caller checks before backend-only local promotion. Mobile remains unchanged; its separate Metro candidate exports successfully but still has an unpatched node-forge finding. See `PHASE-4-SECURITY-CLOSURE-2026-10-25.md`; the audit counts below are the historical pre-remediation baseline.

| Scope | Current disposition |
|---|---|
| Phase2 local integration | Implemented and exercised for support, reviewed-excerpt triage and reviewed-comparison DTR escalation. This does not implement unattended raw-upload triage/OCR. |
| Phase3 local verification | Browser journeys and synthetic automated checks completed within the stated evidence boundaries. Native installed-client/provider acceptance remains a release gate. |
| Phase4 security | Combined review/fixes performed; security release sign-off remains **open** because dependency findings remain. |

Fresh registry audits: backend production/runtime0 findings, portal0, mobile6 high, backend all-dependency/development tree9 (5high/4moderate). Do not use an incompatible Expo downgrade or unverified major override to hide them. Earlier compatibility investigation found no confirmed safe published fix for the selected node-forge/image-size findings; exploitability of every residual finding was not independently established. These are not silently accepted for real students.

Still required before release: resolve or explicitly assess the remaining dependency risks; verify the installed updated client and older-client transition; validate final protected-provider delivery/native attachment behavior; approve hosted/rules rollout and rollback, then run hosted synthetic acceptance. No new paid Claude calls, real emails, production mutations, APK, commit/push or deployment occurred. Official Word/manuscript remains unchanged at SHA256 `DCA32951D6F22BA13BE2A73CB0E0DE6DEDC81C88DC51CF8D8351584B88975F77`.

Release records: prior selected manifest retained as `workplace-release-manifest-before-support-integration-2026-10-25.json`; refreshed manifest verification returned `matches:true`, `readyForDeployment:false`, `processingEnabled:false`. `phases-2-4-integrated-source-snapshot.json` freezes49 selected integration source/test files and verified with no mismatches; it is not a deployed or installed artifact. Final scoped whitespace checks passed with line-ending warnings only. No new independent second review is claimed for the final helper/shared-guard fix; the reproducing tests and post-change regressions are its evidence.
