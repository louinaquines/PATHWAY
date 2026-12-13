# Live preview and coordinator verification — October 26, 2026

## Scope

Owner requested an updated Expo preview APK using the existing Firebase/Render project and a coordinator workflow recheck. No backend deployment, Firestore-rule migration, production record mutation, real email, paid Claude call or manuscript edit was performed.

## Verification

- Fresh coordinator regression: **49 suites / 234 tests passed**. Evidence: `output/release/coordinator-recheck-20261026.log`.
- Local synthetic coordinator browser walkthrough: signed in as Casey; requirements loaded Avery's five approved documents; placement search narrowed results to Avery; attendance loaded two records; weekly journals loaded 13 entries and review controls. Concerns, analytics, clearance, evaluations, roster, sections, messages and notifications loaded without visible alert errors. Captured browser console error list was empty.
- This walkthrough used navigation, selection and search. It did not approve/reject students, submit evaluations, send messages or certify live decision workflows.
- Existing backend regression evidence remains 512 passing tests; mobile helper/configuration evidence remains 23 passing checks and 50 compiled screens/components. These were not redundantly rerun because application source did not change in this batch.
- Public backend liveness initially timed out at 15 seconds; one retry returned HTTP 200 in 201 ms. Evidence: `output/release/health-2026-10-26T03-23-49-219Z/health.json`. Liveness is not feature acceptance.
- Owner reported Expo Go UI checks "all goods." This is owner-observed source-preview acceptance, not verification of the new installed APK.

## Build

- Expo EAS build: `fb866f16-812f-4ce1-b9db-1dfec0668c86`.
- URL: https://expo.dev/accounts/louijay/projects/pathway-app3/builds/fb866f16-812f-4ce1-b9db-1dfec0668c86
- Profile: `preview`; internal distribution; standalone APK; SDK 54; package `com.louijay.pathway`; version 1.0.0 / Android versionCode 7.
- Existing live Firebase project `pathway-57400` and Render backend are selected by the preview profile. Journal backend migration flag remains absent, preserving the existing live journal flow.
- Current uncommitted mobile changes were uploaded. The Git commit label alone does not describe the dirty checkout's uploaded contents.
- Root `.easignore` now excludes project notes, docs, release candidates, Superpowers metadata and GitHub workflows. Verified archive contains 249 mobile files plus root ignore files and EAS Git metadata; sensitive filename scan found no environment/credential/keystore files. No application behavior was modified for packaging.
- Build accepted and observed `IN_PROGRESS`; no APK download or installation pass is claimed at this checkpoint.

## Remaining boundaries

Verify the completed APK on the phone, including assets, sign-in, keyboard, safe areas and navigation. This build retains versionCode 7, so identify it by this EAS build ID/artifact rather than versionCode alone. Live coordinator decisions were deliberately not exercised against existing records. Existing mobile dependency advisories, independent human evaluation, and hosted analysis/rules migration gates remain as documented in the prior acceptance notes; this batch does not close them.
