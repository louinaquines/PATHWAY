# Dependency migration experiments — October 25, 2026

Latest disposition: the later full application candidate passed122backend integration tests and3caller checks, with zero backend audit findings, before backend-only local promotion. The full mobile candidate exported successfully but remains isolated; its signing vulnerability is unresolved. See `PHASE-4-SECURITY-CLOSURE-2026-10-25.md`. The entries below preserve earlier checkpoints and are not the final disposition.

Disposable lab: `C:/Users/Lenovo/.codex/visualizations/2026/08/27/01a040ba-e3ad-7a62-bb72-c3866914ae66/dependency-lab-2026-10-25`. No application dependency manifest/lock, source, deployment, APK, official manuscript or production configuration changed. Registry installs used `--ignore-scripts`; no provider calls or credentials were used. Node runtime for the experiment:24.18.0.

## Candidate results

Five focused checks passed, zero skipped, process exit0 (`compatibility.log`):

1. gaxios6.7.1 with scoped uuid11.1.1 constructed multipart boundaries and successfully exchanged synthetic content with an ephemeral loopback HTTP server.
2. get-uri6.0.5 with scoped basic-ftp6.2.3 exercised its actual FTP adapter, LIST fallback and stream/close behavior against replaced in-memory transport methods; no FTP connection occurred. This is caller/API coverage, not real FTP/PAC compatibility or a hostile-listing exploit test.
3. Pub/Sub6.0.1 constructed named topic/subscription handles and closed without network/credentials. This proves only those APIs, not compatibility with the full Firebase CLI or its Google auth/telemetry integrations.
4. Metro0.83.8's asset API read all12checked repository PNG files, returned null for a non-image and rejected an empty image.
5. The candidate Metro dependency lock contained no image-size package.

Small backend candidate graph audit:0 findings. It contains gaxios6.7.1, get-uri6.0.5, Pub/Sub6.0.1 and scoped uuid11.1.1/basic-ftp6.2.3 overrides; it is **not** the application/Firebase CLI lockfile and does not reduce the application's recorded9findings. Resolved OpenTelemetry core2.12.0. Full Firebase CLI command/emulator/hosting behavior has not been verified against this major Pub/Sub substitution.

Small mobile candidate graph audit:2high findings, both node-forge1.4.0 and its @expo/code-signing-certificates0.0.7 parent. This is not the full Expo app graph and does not establish the app's six findings have been removed.

## Bundling failure — candidate not accepted

A tiny JavaScript/PNG Metro candidate build exited1 with `Failed to get the SHA-1` for its entry file. The file existed under the configured projectRoot. A second run copied the fixture to a normal temporary directory and reproduced the failure. Logs: `mobile/bundle.log`, `mobile/bundle-temp-root.log`; fixture `mobile/bundle.cjs`. No watcher/hash bypass was added, no successful bundle is claimed, and the main verified Metro0.83.3/Expo54 installation was preserved.

The candidate is not promoted. Required next engineering checks are: diagnose the crawler/SHA-1 failure, validate a coherent SDK54-compatible Metro package family rather than a partial override, run an actual Expo source export (if authorized), then verify the installed native client. Pub/Sub6 needs actual isolated Firebase CLI parent integration tests before consideration. These checks are distinct from the already passing functional suites on the current checkout.

## Decision

## Follow-up — fixture root cause and full CLI candidate

The SHA-1 failure was diagnosed in the disposable harness: direct use of `getDefaultConfig`/`runBuild` left file-map roots incomplete. Metro's `createFileMap` uses `config.watchFolders` as crawl roots. Explicitly including both the temporary fixture root and candidate runtime dependency directory removed the SHA-1 errors. The temporary source root also required an explicit `resolver.nodeModulesPaths` for the external candidate dependencies. No hashes or file-map validation were bypassed.

Corrected synthetic JS/PNG bundle passed, process exit0 (`mobile/bundle-verified.log`). This supersedes the failed fixture-bundling checkpoint above; it does not establish that Expo54's exact Metro package pins can be replaced safely or that the full student/native app has passed.

The backend lab was expanded to include **firebase-tools15.32.1**, matching the installed CLI version, with an isolated Pub/Sub6.0.1 substitution and the scoped uuid11.1.1/basic-ftp6.2.3 candidates. The complete candidate CLI graph audit reports0findings (`backend/full-cli-audit.json`), and `firebase --version` returned15.32.1. The five focused compatibility tests passed again after the expanded install (`compatibility-full-cli.log`). This improves on the prior small-graph evidence but does not change the application lockfile.

Candidate emulators used dedicated loopback ports Auth9390, Firestore8290, hub4499 and websocket9259, separate from saved demo services. Existing application core-security, triage-flow and DTR-escalation tests passed **78/78**, zero failures/skips, process exit0 (`backend/full-cli-emulator-tests.log`). These tests ran the unchanged application's backend packages while the candidate CLI owned emulator startup/lifecycle; they do not exercise every CLI hosting/deployment, Pub/Sub cloud or auth path. Delivery fixtures use local test SMTP, not real email. Emulators shut down normally. No cloud deployment/project listing/credential access occurred.

Application49-file source snapshot remains unchanged. No candidate package has been promoted to PATHWAY; mobile node-forge remains unresolved. Keep Phase4 remediation open until complete application integration and release-specific evidence supports a change.

Focused API compatibility offers useful candidate evidence but does not justify replacing supported parent pins. Keep Phase4 remediation open. `node-forge` remains an upstream blocker with no listed published patch; do not disable verification or mislabel residual-risk acceptance as a fix. See `PHASE-4-DEPENDENCY-RISK-ASSESSMENT-2026-10-25.md` for advisory sources and inspected exposure.
