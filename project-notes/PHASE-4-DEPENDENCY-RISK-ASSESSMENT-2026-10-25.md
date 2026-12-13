# Phase 4 dependency risk assessment — October 25, 2026

Subsequent remediation: full candidate backend audit0 and122integration tests plus3caller checks passed before backend-only local promotion. The mobile candidate removes image-size and exports successfully but remains unpromoted pending native verification; node-forge has no published patch. See `PHASE-4-SECURITY-CLOSURE-2026-10-25.md`. Counts and no-mutation decisions below describe the earlier assessment baseline.

Assessment completed for the currently inspected source and installed lockfiles. This is not removal of the findings, owner risk acceptance, native artifact certification or deployment approval. No package versions, production settings, official manuscript, APK or signing configuration changed in this assessment.

## Result

The recorded mobile audit has six high findings and the backend all-dependency audit has nine findings (five high/four moderate). They propagate from **five underlying packages**, not fifteen independent defects. The prior fresh backend runtime audit and portal audit each report zero. Counts describe the saved audits, not a guarantee against unknown vulnerabilities.

Current read-only registry queries reconfirmed node-forge1.4.0, image-size2.0.4 and firebase-tools15.34.1 as published latest. A parent update alone is not proof it resolves its nested dependency paths. No forced audit fix, incompatible Expo downgrade, untested major override or signature-verification bypass was applied.

| Underlying package | Inspected exposure | Decision / required closure |
|---|---|---|
| node-forge1.4.0 | `@expo/code-signing-certificates` imports it. No `expo-updates` installation was found in the student lockfile and app.json has no code-signing setting. This narrows this checkout's configured update path; it does not prove every Expo CLI or native signing path is unreachable. | **Unresolved upstream patch.** The advisory lists no patched version. Keep signature verification enabled. Do not accept untrusted signing certificates or enable a new update/signing workflow as a workaround. Reassess upstream fix or a properly tested SDK migration before real-use release. |
| image-size1.2.1 | Metro's `Assets.js` calls the dependency as a default function to inspect bundler input. The checked app assets contain20files:12PNG,7TTF,1TXT; no JXL/HEIF/HEIC/ICNS filenames. User attachment code does not import image-size. Extensions alone do not validate file bytes or prove the complete dependency graph safe. | **Unresolved compatible migration.** Published2.0.4 includes patched versions, but Metro's installed range/API is1.x. Restrict build inputs to reviewed repository assets and keep Metro loopback-only. A tested compatible Metro/Expo migration or reviewed backport is required to remove the finding; do not pretend a renamed/hidden finding is fixed. |
| basic-ftp5.3.1 | `get-uri/dist/ftp.js` imports it under Firebase CLI proxy support. Lock entries for this dependency and Firebase CLI are development-only. | **Tooling residual.** Do not supply untrusted FTP directory listings, PAC scripts or proxy configuration to the CLI. Upgrade the compatible parent chain when available; cross-major6.x override remains unverified. |
| uuid9.0.1 | Installed gaxios caller uses `v4()` to create a multipart boundary. The advisory concerns v3/v5/v6 with caller-provided output buffers. This inspected caller does not use that trigger. No claim is made about every transitive caller. | **Lower demonstrated reachability, finding retained.** Prefer a compatible parent update. Avoid cross-major override solely to clear audit output. |
| @opentelemetry/core1.30.1 | Under Firebase CLI → Pub/Sub; development-only lock entries. The issue requires extracting an incoming W3C baggage header. No direct application-source import was found in the searched backend entry/mobile services. | **Tooling residual.** Keep tooling/emulators local; do not expose them to untrusted telemetry/header traffic. A compatible Pub/Sub/telemetry upgrade remains required for removal. |

## Runtime boundary and evidence limits

The inspected backend Dockerfile runs `npm ci --omit=dev`. All seven checked flagged backend-tool packages (firebase-tools, basic-ftp, get-uri, gaxios, uuid, @opentelemetry/core, @google-cloud/pubsub) have `dev:true` lock entries. This supports excluding these selected paths from that image's intended install. It is static evidence: no actual final container image was built or scanned here, and a different hosting build command may install development dependencies.

Do not equate npm's production classification in the mobile package with an installed Android code path. Expo CLI/Metro are packaging tools present in that dependency graph. A verified native artifact and final build environment are still needed; no native bundle reachability or exploit execution was claimed. Tests passed earlier are functional/security regressions, not proof these advisories are harmless.

The existing12PNG assets and direct app-source scans are limited evidence, not an allowlist enforcement feature. No hostile image/certificate/proxy payload was executed. No credentials, student records or real provider files were inspected.

## Release recommendation

### Follow-up remediation availability check

Fresh registry inspection after the request to finish Phase4 found:

- `@expo/code-signing-certificates` latest0.0.7 still requires `node-forge:^1.4.0`; node-forge latest1.4.0 remains covered by the advisory with no listed patched release.
- Expo54.0.38 is published, but its Metro-config dependency remains54.0.17. The compatible `@expo/metro:~54.2.0` package resolves54.2.0 and pins Metro0.83.3 and its related packages exactly. Metro0.83.8 no longer lists image-size directly, but substituting it crosses Expo's exact pin and cannot be called a supported transparent fix without migration/bundling/native validation.
- Current Pub/Sub5.3.1 still requires OpenTelemetry core^1.30.1. The latest Pub/Sub major uses^2.8.0; this is a separate major migration from the Firebase CLI's^5.2.0 constraint.
- Current get-uri8.0.1 still requires basic-ftp^5.3.1; simply updating get-uri does not select the patched basic-ftp6.x release.
- Current firebase-tools latest15.34.1 still declares gaxios^6.7.0 and Pub/Sub^5.2.0. A blind CLI patch update does not establish removal of these findings.

Decision: no package or source mutation from these availability checks. Fully remediated Phase4 remains blocked by upstream availability and unverified parent migrations. A capstone-only residual-risk acceptance would be a different completion criterion and must be explicitly identified as acceptance, never described as repaired vulnerabilities. No such acceptance is inferred from “finish it.”

Continue **local synthetic capstone preparation** with the existing restrictions. Keep real-use security approval open; this report does not accept residual risks on the owner's behalf. Avoid expanding scope to public Metro, untrusted build assets, signing/update configuration, proxy inputs or public emulator access.

Phase5 can prepare an artifact/compatibility/rollback checklist without deployment or APK construction. Its unresolved prerequisites are: safe dependency remediation or explicit documented residual-risk decision, final installed-client verification, native protected attachment behavior, actual production install command/image evidence, old-client transition and approved rules/index rollout. Hosting release and any APK build still require their separate authorized step.

## Primary sources

- [node-forge signature-verification advisory](https://github.com/advisories/GHSA-86w9-cpqp-85rv): affected<=1.4.0, no patched version listed.
- [image-size JXL/HEIF advisory](https://github.com/advisories/GHSA-5p2g-fcmc-qvqq): patched2.0.3; [ICNS advisory](https://github.com/advisories/GHSA-w3rx-r6r6-pgpr) is also present in the saved audit.
- [basic-ftp directory-listing advisory](https://github.com/advisories/GHSA-c475-qrg2-pj4r): patched6.2.1.
- [uuid bounds-check advisory](https://github.com/advisories/GHSA-w5hq-g745-h8pq): patched11.1.1/12.0.1/13.0.1; specific v3/v5/v6 buffer path.
- [OpenTelemetry baggage advisory](https://github.com/advisories/GHSA-8988-4f7v-96qf): patched2.8.0; Node's header limit constrains typical server exposure but does not repair the package.

Local evidence: `output/release/phases-2-4-mobile-audit.json`, `phases-2-4-backend-all-audit.json`, `phases-2-4-backend-runtime-audit.json`, `phases-2-4-portal-audit.json`, and `phases-2-4-dependency-summary.json`; installed caller paths above and the backend Dockerfile. Official manuscript remains untouched.
