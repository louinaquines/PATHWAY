# Workplace analysis: next gates after the controlled test

## Verified checkpoint

The October 23 single synthetic controlled test passed: one Claude request, one high-priority case, assigned-coordinator access and private notice, outsider denial, unchanged journal source, consent withdrawal and durable stop. See WORKPLACE-CONTROLLED-CLAUDE-ACCEPTANCE.md and output/release/workplace-controlled-paid-2026-10-22T18-49-22Z.json for exact evidence and limitations.

This is not unrestricted student analysis. workplaceClaudeAdapter.js still requires the exact input to be in an allowedSources set. The executable controlled runtime binds one fixture, student, request identity and short time window. Removing those gates is not authorized by the successful test.

## Recommended next work: general-input design, locally only

Before replacing fixed fixtures, agree on a bounded input policy and create a focused implementation plan. Proposed scope, not yet approved:

1. Accept only the current journal's original text through the existing consented backend submission/job path. Do not scan historical entries or use refined text as evidence.
2. Define an explicit serialized-request byte limit and token-reservation strategy for supported input. Do not silently truncate journals or treat the one observed 324-token fixture as a general bound. Preserve conservative reservations and fail closed when safe bounds cannot be established.
3. Retain current consent/revision checks, private assignment-based access, duplicate prevention, uncertain-spend reservations, explicit unavailable states and human review. Never equate no validated result with a safe workplace.
4. Use local synthetic responses for boundary, Unicode, long-input, negation, quoted speech, prompt-injection and malformed-output tests. These prove application safeguards, not Claude's detection accuracy.
5. Keep provider processing off by default, with no production enablement, paid request, spending-limit reset, credential changes, deployment or APK under this design step.

Do not implement a broader provider path until this scope and the exact bounds are approved. No application behavior changed by this document.

## Subsequent independent gates

- Human-reviewed language/safety evaluation: establish a labeled synthetic evaluation set and explicit acceptance criteria. Additional paid evaluation requires its own authorization; mocked outputs are not model-quality evidence.
- Original-journal and backup retention: case evidence has an approved local policy, but original journals and historical QA exports have separate unresolved lifetimes. Do not delete snapshots or source journals without a specific policy and approval.
- Hosted execution: decide bounded dispatch/recovery, durable accounting, operational failures and shutdown/rollback. A local 15-minute target is not proof of deployed scheduling.
- Client and Firestore-rule cutover: verify backend-only journal submission and older-client compatibility before restricting direct writes. No live cutover implied.
- End-to-end acceptance and manuscript alignment: record what is implemented, local versus hosted, deterministic versus AI, actual test evidence and limitations; native testing and APK remain separate owner decisions.

Order above is a recommendation, not a declaration that every earlier subsystem or release phase is complete. The October 22 UTC filesystem attempt limit reached ten; the durable stop remains authoritative even after a new accounting day begins.
