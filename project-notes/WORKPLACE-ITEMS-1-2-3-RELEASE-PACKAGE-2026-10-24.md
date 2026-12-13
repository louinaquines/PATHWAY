# Items 1–3: local safety, hosted preparation and client/rules package

Scope authorized: finish local verification and preparation in one pass. No production deployment/settings/data changes, APK build, paid Claude calls, live secrets or email. Nothing in this package enables processing.

## 1. Close the two safety coverage gaps

`security-tests/workplace-readiness-flow.test.js` now tests:

- Successful worker-finalization commit followed by a lost acknowledgement: job may be processed, but held interlock remains, same/new processes cannot admit a successor, one wake receipt and one retained 9560-microUSD reservation remain; no provider replay.
- Concurrent same-instance due recovery: exactly one successful delivery and one refusal, exactly one count/generation pair, one provider reservation, one worker reservation and retained historical receipt.

Focused result: 2/2 passed, zero failures/skips, exit0 (`output/release/workplace-final-two-safety-tests.log`). These close the two specific deferred review cases; they do not prove every possible concurrency interleaving.

## 2. Hosted-operation preparation

`workplaceHostedService.js` exposes default-off, explicit-dependency handlers and an optional HTTP installer. It is NOT imported/registered in server.js. No remote listener or scheduler was started. Tests install routes only on an ephemeral localhost server with fake provider transport and isolated emulator data.

- `POST /internal/workplace/wake`: exact JSON `{jobId,wakeId}`, independent workplace-only 64-hex bearer credential, existing transactional receipt/gate checks. No historical scan, arbitrary notes, forced retry or rearm flag.
- `POST /internal/workplace/stop`: exact JSON `{action:"stop"}`, a different operator-only 64-hex bearer credential. Calls the revision-advancing protected stop API. Wake credentials cannot stop/rearm; operator credentials cannot deliver jobs. No resume endpoint exists.
- Bounded 2KB JSON parsing, sanitized malformed/oversized/storage errors, no-store responses. Existing transport timeout, lease, pricing, consent and accounting limits remain authoritative.
- One service instance retains the private same-process handoff/recovery state. Restart loses that state and cannot automatically reopen held/unsent-wait work.

### Future installation sequence — not executed

1. Verify this package's content hashes, pricing validity and matching deployed source revision. Provision two separate strong credentials through the hosting platform's secret mechanism; never paste them into chat, code, screenshots or this file.
2. Require separate deployment approval before registering the installer in the hosted backend. Keep processing disabled and all existing stopped controls unchanged. Do not copy/rewrite a stopped legacy control into enabled split state.
3. Use authenticated exact-job delivery only after committed backend journal submission. Mount the bounded installer before any broader global JSON parser, or enforce an equally strict upstream limit; otherwise an already-parsed body can bypass a later parser's byte limit. Verify request body limits, TLS, server access restrictions and credential rotation at the host. Never put either credential in the mobile/web app or a public frontend variable.
4. Verify unauthorized/wrong-credential rejection with zero receipts, then perform only a separately authorized synthetic hosted rehearsal. Verify stop and host interruption before considering provider activation. Local HTTP tests do not prove the host is configured correctly.
5. Never promise a free sleeping service will execute immediately or at a fixed interval. The current protocol deliberately does not resume private capabilities after restart; an unattended restart-recovery service is NOT part of this preparation. Do not install a timer that clears held state or repeats a reserved attempt.

### Operator stop / interruption procedure

1. An authorized operator sends the exact stop action using only the operator credential. Verify the returned revision and stored `stopped:true`; a read failure or lost acknowledgement is uncertainty, not permission to continue.
2. Stop delivery attempts and provider activation. Emergency host-side disablement may set `enabled:false` under separately authorized operational control. Do not treat an identical console `stopped:true` write as the revision-advancing protocol.
3. Preserve operator revision, worker interlock, jobs, all delivery receipts, both accounting stores and previous-day totals. Never delete receipts, refund, change epoch/cutoff or bootstrap a new idle state to unblock a job.
4. On restart, expect held/unsent-wait work to remain blocked. Investigate whether count/generation may already have occurred; quarantine uncertain sending work rather than resending it. Reconfiguration/rearm requires its own reviewed operator decision; this package contains no automatic reset command.

## 3. Client/rules transition package

Current source Android build is **7**. Prepared candidate is **8**, defined separately in `release-candidates/workplace-journal-client.json`, with `EXPO_PUBLIC_JOURNAL_BACKEND_SUBMISSION=1`. This does NOT change app.json/eas.json, create an APK, publish an update or prove an installed build8 exists.

The candidate minimum build is 8 **only after approved contract**. Enforcement is currently false. `assessJournalClientContract` is a read-only readiness assessment, not installed middleware and not a deployed minimum-version block. It requires available update, native release verification, update communication, installed-version inventory review, staff API verification, rollback verification and owner approval before even recommending an older-build block. Unknown builds require update only after those gates; they are not silently disabled today.

### Expand → update → contract → verify → rollback

1. **Expand:** leave current firestore.rules selected by root firebase.json. Keep current clients usable; install matching submission/consent backend changes only under separate deployment authorization. Direct legacy writes do not reliably create jobs and must not be advertised as automatic analysis.
2. **Update:** when APK building is authorized later, apply the candidate build8 metadata and backend-submission flag to the actual release profile, build/publish it, then verify that exact installed release. Test consent off/on, renewal, submission, unchanged-request retry, withdrawal, offline error/draft retention and coordinator review. Expo/local observations alone do not verify a signed release APK.
3. **Communicate/inventory:** announce the available update and review all known installed versions. Proposed message: “A PATHWAY update is required for journal submission after the announced cutover. Your existing records remain available. Keep your draft and update before retrying.” Provide the actual verified update link and cutover date only when available; none is invented in this package.
4. **Contract:** only after all gates and separate authorization, deploy the independently selected `release-candidates/workplace-journal-backend.firebase.json` candidate. It references backend-only journal rules and is not selected by root firebase.json. Verify assigned coordinator API review and every manual/admin writer; candidate denies direct student AND staff journal writes.
5. **Verify:** current→candidate→current rules tests and backend submissions run locally using synthetic records. Actual hosted cutover/legacy APK behavior still requires the actual release environment. Never label expected legacy permission denial as backwards-compatible submission success.
6. **Rollback:** stop provider sharing/delivery first; preserve all journals/jobs/receipts/accounting. Review duplicate risks and rollback authorization before restoring old rules. Retain the compatible backend route/client path; never erase uncertain jobs or send them again as a rollback step.

### Frozen revision evidence

`workplaceReleasePackage.js` creates a read-only SHA-256 content manifest for the selected backend/client/current-rule/candidate-rule/config files; a content manifest is not a Git commit. Verification rejects file/version drift and can never return deployment approval. Regenerate only after intended source changes and re-verification; never mark an old hash as matching a new file.

The manifest deliberately reports `processingEnabled:false` and `readyForDeployment:false`. Its open external gates are installed-client verification, hosted installation verification and production cutover authorization. No key material is captured.

## Verification log

- New service and release-package tests observed RED before implementation, then passed locally.
- Initial focused HTTP/service/package/candidate-rules run: 10/10 passed (`workplace-release-preparation-focused.log`), before the manifest drift-verifier test was added.
- Pure service/package run with drift verification: 7/7 passed. Do not add overlapping counts.
- Full backend regression and independent review are in progress; final results must be appended only after they finish.

This completes preparation, not installation. Live service operation, a built/available candidate APK, enforced minimum version, hosted rules cutover and observed hosted execution remain intentionally unperformed because deployment/APK/production changes were excluded from this request.

## Independent review checkpoint

One independent read-only reviewer identified missing safety-critical dependency hashes in an earlier manifest snapshot. The dependency list was expanded during this pass to include delivery adapter, worker/provider, pricing/accounting/policy, decision modules, release builder itself and server source. A per-dependency changed-byte regression now verifies that each critical source read invalidates a saved manifest; no physical source files are mutated by that test. No second review is claimed.

Deferred minor observations: top-level null input to the internal contract assessment currently throws rather than returning a blocked result; manifest verification attests selected versions/content hashes/disabled flags, not the explanatory blockers list. It always returns deployment readiness false. These are not hosted activation permissions; do not use the manifest's informational wording as an operational authorization.

Saved package: `output/release/workplace-release-manifest.json` pins 25 selected source/configuration files. Its read-only verifier returned `matches:true`, `readyForDeployment:false`, `processingEnabled:false`; no live release setting follows from matching hashes. Build metadata remains current7/candidate8, no APK created. The original current root rules/configuration remain selected and unchanged by this batch.

## Final observed result — October 25, 2026, Philippine time

- **Item 1 complete locally:** both specifically requested safety tests passed, including retained accounting/held interlock after lost successful finalization acknowledgement and exactly one attempt for concurrent same-instance recovery.
- **Item 2 preparation complete locally:** default-off authenticated exact-job delivery and distinct authenticated operator-stop handlers, optional uninstalled bounded HTTP routes, local HTTP stop/interruption/restart rehearsal and documented operational procedure. No hosted installation or autonomous scheduling is claimed.
- **Item 3 preparation complete locally:** separate build8 candidate metadata/flag/minimum-version policy, source-hash manifest and drift verifier, separate candidate rules configuration, tested current→candidate→current rollback and explicit expand/update/contract prerequisites. Actual signed APK/native verification, available update inventory and enforced hosted cutover are not performed or claimed.
- Final focused package/rules run: **13/13 passed**, zero failures/skips, exit0 (`output/release/workplace-items-1-2-3-final-focused.log`). Earlier two dedicated safety tests passed2/2; totals overlap with the full suite and must not be summed.
- Complete backend `npm test`: **389/389 passed**, zero failures/skips, exit0, approximately730 seconds (`output/release/workplace-items-1-2-3-full-backend.log`). Includes the two safety cases, real localhost stop-during-counting prevention and per-dependency manifest drift checks.
- Final saved manifest verified `matches:true` with both activation flags false. `node --check` passed for the new service and release-package modules. No final Git whitespace claim is made under the existing filesystem limitation.
- One independent read-only review; dependency-freeze finding resolved and covered by the final suite. The two minor hardening observations listed earlier remain deferred; no second review claimed.

No deployment, APK, paid Claude call, production change, real email, minimum-version enforcement, operator rearm, migration, budget refund/reset, receipt deletion, commit/push/merge or source-manuscript edit occurred. Local release preparation is complete for the requested three items, not a claim of live/operational release completion.

## Hardening and manuscript follow-up — October 25

The two previously deferred observations are now fixed locally. Malformed contract-assessment inputs return blocked results; approval fields and the candidate build must be explicit own properties. Manifest verification now rejects a removed, replaced or duplicated blocker list as well as source/version drift. Two regression tests failed before the changes and passed afterward. The focused service/package run passed 10/10 with zero failures/skips.

A subsequent independent static review found no important or critical issues in these scoped changes. Its minor observation was that the inherited-input test exercises all inherited fields together rather than each inherited field individually; no broader independent audit is claimed.

The earlier manifest is preserved in `output/release/workplace-release-manifest-before-hardening-2026-10-25.json`. The refreshed canonical manifest verifies `matches:true`, `readyForDeployment:false`, `processingEnabled:false`.

The selected substantive manuscript passages were checked read-only. `MANUSCRIPT-ALIGNMENT-REVIEW-2026-10-25.md` records phrase anchors, corrections and proposed replacement text. The original DOCX SHA256 remains `DCA32951D6F22BA13BE2A73CB0E0DE6DEDC81C88DC51CF8D8351584B88975F77`; this is not an edited or visually reviewed paper.

Full backend regression for this follow-up is recorded separately in `output/release/workplace-final-hardening-full.log`; only its final observed result should be used when reporting completion.

Final observed follow-up result: **391/391 backend tests passed**, zero failures, cancelled or skipped tests; process exit0, approximately764 seconds. This includes both new hardening regressions. Test emulators shut down normally. The 10 focused results overlap with the full suite and are not additional tests. No paid provider request, APK, deployment or original-manuscript edit was performed.
