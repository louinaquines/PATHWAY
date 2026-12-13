# Phase 4 security closure — October 25, 2026

Local review and available backend remediation are complete. **Unconditional security release sign-off remains open.** No deployment, APK, paid AI calls, real email or manuscript changes occurred. No residual-risk acceptance is inferred.

## Backend fixes

Scoped overrides select UUID11.1.1 for gaxios, basic-ftp6.2.3 for get-uri, and Pub/Sub6.0.1 for Firebase CLI. The prior Firestore gRPC override remains. Before promotion to the local backend package/lock, the full application candidate reported zero audit findings and passed **122 integration tests, zero failures/skips**, using its actual Firebase CLI and dedicated loopback Auth/Firestore emulators. Core security, document triage, DTR escalation and private workplace support were covered.

Three additional caller checks passed: loopback multipart HTTP, an in-memory FTP transport and Pub/Sub handle construction/closure. The portable checks are retained in `PATHWAY-backend/security-tests/dependency-tooling-compatibility.test.js`. This does not certify cloud Pub/Sub, remote FTP/proxies or every Firebase deployment command.

The overrides cross parent dependency ranges. Pub/Sub6 requires Node22 or later; the inspected Dockerfile uses22 and this machine uses24.18.0. Node20 tooling is outside this validated combination. A final container was not built/scanned. Post-promotion audit, install and caller evidence is saved separately under `output/release/phase4-*`; earlier audits remain historical baselines.

Post-promotion verification: `npm ci --ignore-scripts` completed successfully; the package and lock exactly match the tested candidate. Fresh `phase4-backend-all-audit.json` reports0findings and `phase4-backend-caller-tests.log` records3passes,0failures/skips. The122-test candidate output is retained as `phase4-backend-candidate-integration-tests.log`. Only the two backend dependency files differed from the prior49-file snapshot before adding the new caller test. The old snapshot is preserved and the refreshed snapshot covers50selected files. Dedicated emulator ports were closed after successful shutdown. The official manuscript SHA256 remains `DCA32951D6F22BA13BE2A73CB0E0DE6DEDC81C88DC51CF8D8351584B88975F77`.

## Mobile candidate — not promoted

The isolated full app uses all14 Metro packages at0.83.8 with no old Metro duplicates or image-size. Its actual Expo Android JavaScript/assets export completed with1,065modules and26assets. This is not an APK or installed-device test. The candidate intentionally overrides Expo's exact pins, so native compatibility remains unverified.

The candidate audit falls from six to five high entries, all propagated from node-forge1.4.0. The unchanged main student package still has six high findings. The [reviewed advisory](https://github.com/advisories/GHSA-86w9-cpqp-85rv) currently lists no patched release. Propagation explains the count; it does not repair the vulnerability. Signature verification remains enabled.

Independent read-only review confirmed the coherent graph and supported backend-only promotion after successful checks. Combined/mobile promotion remains blocked. No incompatible audit downgrade or custom cryptographic substitute was applied.

## Evidence and remaining gate

Full candidate evidence: permitted visualization directory `phase4-application-candidate`, backend `candidate-audit.json`/`candidate-integration-tests.log`, mobile `candidate-audit.json`/`candidate-android-export.log`. This supplements the earlier migration experiments.

Release requires an upstream repair or a separately explicit, scoped residual-risk decision, plus installed-client/final-host acceptance in the Phase5 checklist. Acceptance is not remediation. Repeating tests cannot manufacture an upstream patch. Synthetic local preparation may continue under existing restrictions.
