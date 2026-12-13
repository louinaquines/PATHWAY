# Phase 6 controlled release handoff

> Execution: use executing-plans for the approved steps. This handoff authorizes no deployment, APK, paid request, production-setting change or manuscript edit.

Subsequent owner authorization: the user approved the capstone-only approach, allowing a separate synthetic test APK and local build/container tool installation plus scoped node-forge residual-risk acceptance. Deployment, paid calls, real-student use and manuscript edits remain excluded. See `PHASE-6-CAPSTONE-RISK-ACCEPTANCE-2026-10-25.md` and `PHASE-6-EXECUTION-2026-10-25.md`; the original handoff restrictions below describe the earlier checkpoint.

**Goal:** turn the passed local checks into an exact, reviewable release candidate, then verify it in the intended environment before enabling use.

**Approach:** preserve the existing working client/rules contract. Promote only independently verified components; record exact artifact identities, unresolved risks and rollback compatibility before any hosted change.

**Stack:** Node22 backend container, Firebase Auth/Firestore/Hosting, React portal, Expo54 Android app, private Cloudinary delivery, optional disabled-by-default Claude processing.

## Verified starting point

- Phase5:512backend regression tests and14operations tests passed, zero failures/skips. Tests used synthetic data; no paid requests.
- Current-source Expo Go54.0.8: user-operated PDF/JPEG/PNG selection, submission/private opening; PDF Back→Keep draft. Emulator confirms4preserved reports (including an extra PDF) and4private notices.
- Installed standalone app remains build7 and was not launched. Proposed build8 is not built/published. Minimum-build enforcement and updated-client availability remain false.
- Backend audit0. Mobile findings are recorded in the Phase4/5 evidence; no new security scan or upstream-patch claim is made in this handoff.
-75selected source/configuration hashes still match Phase5 evidence. This is not a full deployable artifact freeze.
- Docker/Podman were absent from PATH; WSL explicitly reports it is not installed. No system installation was attempted. Windows install/module checks cannot certify a Linux image.

## Task 1 — settle mobile dependency disposition

- [ ] Recheck the official node-forge advisory and published Expo/signing dependencies when undertaking remediation. Record query date and exact resolved versions; do not merely reuse historical counts as a fresh audit.
- [ ] If a supported patch exists, validate it in the isolated candidate with lock/audit, Android JS export and native compatibility checks before promotion.
- [ ] If no patch exists, keep the blocker open. Present an explicit capstone-only residual-risk decision, including tool/signing exposure and restrictions, for the owner to accept or reject. “Continue” and “finish” do not constitute risk acceptance.
- [ ] Never disable certificate/signature verification, use an incompatible audit downgrade, or classify accepted risk as a repaired vulnerability.

Completion evidence: reviewed dependency lock, fresh audit, scoped decision and test results. Main mobile dependency candidate stays unpromoted until justified.

## Task 2 — verify the actual Linux backend image

- [ ] Obtain an authorized Linux container runner. Installing Docker/WSL or launching a remote build is a separate environment choice; no new cloud service or billed run is implied.
- [ ] Use the verified backend source and its Dockerfile; inspect build context exclusions before uploading/building so no env, credentials, emulator exports, backups or student records enter the context.
- [ ] Build a local candidate, with no push or deployment. Example from PATHWAY-backend: `docker build --tag pathway-backend:phase6-local .`.
- [ ] Inside the built image, verify Node22, production-only dependency graph, selected development-tool absence and packaged support/journal/triage/DTR module loading. Capture install-script outcomes; Windows npm's withheld scripts are not Linux evidence.
- [ ] Audit the actual image dependency graph and record image digest/base-image identity. A mutable `node:22-slim` tag and source hash alone do not identify final bytes.
- [ ] Run synthetic startup/origin/auth/private-access tests with explicit local test configuration. Do not mount live credentials or point the image at production.

Completion evidence: image digest, build log, installed-tree/audit results and synthetic container results. Do not claim these from the earlier266-package Windows rehearsal.

## Task 3 — final client artifact and transition

- [ ] Obtain separate approval to build the intended APK/artifact; the prior no-APK restriction remains active.
- [ ] Build only after Task1's security disposition, with exact backend submission flag/configuration and recorded artifact SHA256/version. Keep provider secrets out of public variables and bundles.
- [ ] Install/test the actual artifact on the authorized phone with synthetic accounts. Verify sign-in, draft/error preservation, uncertain-send retry, consent withdrawal, support PDF/JPEG/PNG delivery, back/keyboard/session/network changes and unsaved process-death behavior.
- [ ] Distinguish build8 results from Expo Go results. Record real installed-client inventory and deliver an update notice/path before proposing minimum-version enforcement.
- [ ] Keep `release-candidates/workplace-journal-client.json` readiness/enforcement false until its conditions pass. Test candidate rules/indexes and staff API compatibility without deploying them.

Completion evidence: artifact identity, installed build, observed acceptance matrix, update delivery and inventory. No old-client block or rules cutover based on a successful JS export alone.

## Task 4 — exact rollout package and approval

- [ ] Identify the currently hosted backend/portal/rules revisions using read-only release metadata; do not copy secrets or database records into the handoff.
- [ ] Record proposed backend image/revision, portal artifact hash, client artifact hash, rule/index hashes and compatible rollback targets. Selected75-file records are supporting evidence, not substitutes.
- [ ] Review the actual host origin/CORS, health route, secret placement, private delivery, sleeping/restart constraints and scheduler setup without exposing secrets. Do not promise continuous workplace-safety monitoring.
- [ ] Approve concrete artifacts, rollout order, synthetic hosted acceptance scope and rollback triggers before publishing anything. Prior generic deployment requests are not authority to bypass the later no-deployment restriction.

Rollout order after approval: compatible backend first with ordinary AI processing disabled; portal/client next; hosted synthetic acceptance; candidate rules/minimum-client contract only after verified transition. Processing activation is a separate explicit policy/configuration step. Do not requeue historical journals.

## Task 5 — hosted acceptance and rollback

- [ ] After approved deployment, verify hosted synthetic sign-in, requirements/replacement, placements, attendance, backend journals/consent, support review→contact→act→resolve, DTR notices, private-file denial and session/assignment changes.
- [ ] Test host restart/sleep and scheduled retries under the approved synthetic scope. Public HTTP200 alone does not establish these workflows.
- [ ] Verify release-specific backup/restore and provider-attachment recovery. Prior encrypted synthetic Drive restore is supporting evidence, not proof of production recovery.
- [ ] On failure, stop affected new admission with read-preserving controls; preserve reports, receipts, uncertain reservations and accounting. Revert only compatible components; do not blindly restore permissive journal rules, erase reports or replay uncertain paid requests.
- [ ] Record observed success/failure, rollback outcome and remaining limits; then obtain final release sign-off. Never promise100% reliability.

## Current disposition

### Added scope — mobile app UI/UX, requested October 25

The owner plans to change or add UI/UX across most screens of the mobile app only. Specific designs and additions are pending; this is a plan entry, not approval of invented features. The coordinator web portal and official manuscript are outside this UI/UX scope.

Sequence before final app acceptance:

1. Finish the current bounded backend container checks and diagnose the existing Home placement display follow-up. Preserve this baseline evidence.
2. Inventory mobile screens and agree on the intended navigation, visual direction and any behavior changes. Reuse the existing Expo stack and working API contracts.
3. Review a small representative screen set before applying shared spacing, typography, controls and feedback consistently across the remaining screens.
4. Implement locally in the isolated candidate. Preserve privacy, consent, error/draft preservation and accessibility. Any new workflow needs explicit requirements rather than being assumed from a visual redesign.
5. Test changed journeys and their affected integrations, including Android keyboard/back behavior, attachments, loading/error/empty states and session recovery. Rebuild and verify the final app artifact after UI/UX changes; earlier APK results remain evidence only for their original bytes.
6. Refresh artifact hashes, acceptance results and rollback notes before requesting concrete release approval. No deployment or paid Claude calls are authorized by this added plan scope.

UI/UX stage status: planned, details pending. Existing functional verification continues independently.

**Preparation handoff complete; execution/release incomplete.** No product code changed in this step and no completed suite was rerun. Next executable work is Task1's dependency reassessment and Task2's runner choice; final app/container/hosted evidence cannot be created by editing checklist status.

References: `PHASE-4-SECURITY-CLOSURE-2026-10-25.md`, `PHASE-5-ACCEPTANCE-2026-10-25.md`, `PHASE-5-RELEASE-CHECKLIST-2026-10-25.md`, `output/release/phase5-local-release-evidence.json`. Official manuscript remains outside this change set.
