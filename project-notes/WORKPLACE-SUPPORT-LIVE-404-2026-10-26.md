# Workplace support live endpoint mismatch

Read-only unauthenticated checks on October 26 returned HTTP 200 from `/healthz`, but HTTP 404 / Cannot GET from both `/student/workplace-support/context` and `/student/workplace-support` on the configured Render backend. Local server.js installs workplaceSupport routes, whose authentication should intercept these requests. The live deployment does not expose the client-required routes. No student records or credentials were accessed for this diagnosis.

Local client correction: explain missing context endpoint separately from a missing coordinator; display Recipient not confirmed until context succeeds; clear previously confirmed context before refreshing so a failed refresh cannot leave stale sending eligibility. Existing draft preservation remains unchanged. Individual-report 404s retain their normal meaning. No automatic POST retry or alternate recipient was added.

Verification: new regression observed failing before implementation; all 20 student-support-ui tests passed afterward. Both modified mobile files compiled with babel-preset-expo. No new APK was built, per owner instruction. No production deployment or settings change was performed.

Actual hosted delivery remains unresolved until the matching backend support feature is released and its authenticated recipient/attachment/report workflow is verified. Do not describe the local error-message correction as restoring live delivery. Release this alongside its coordinator review UI, private access controls and attachment configuration; do not silently enable unrelated journal AI migration or paid processing.
