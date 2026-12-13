# Hosted workplace integration checkpoint — October 24, 2026

Read-only application/workflow inspection; processing remains disabled. No deployment, production control creation, credentials read, paid calls, accounts/billing changes or scheduler enablement.

## Confirmed source boundaries

- server.js installs journal submission and consent. Its onJournalQueued callback is connected only to the existing local dispatch bootstrap, which selects fixed synthetic or explicitly controlled local runtime and otherwise returns null.
- workplaceHostedRuntime.js exists as an uninstalled factory with injected database/key/transport. It takes exactly one job ID per wake, not an unbounded history scan.
- Durable hosted controls/accounting, fresh consent/source/assignment checks and uncertain-sending quarantine are prepared. Its deliberate conservative stop is persisted before generation; only the current in-process continuation ticket can complete. It does not autonomously clear its stop or permit a new process to resend an uncertain attempt.
- No workplace hosted wake route, recovery schedule or hosted runtime installation was found in server.js or .github/workflows. The attendance-risk workflow is a separate feature; its schedule and secret do not authorize workplace text sharing.
- assessReleaseReadiness always returns processingEnabled:false; even a filled evidence checklist does not activate the runtime.

## Smallest recommended next implementation

Prepare a disabled, uninstalled authenticated exact-job wake adapter locally and test it with fake transport/isolated stores. Require a separate workplace-specific authorization boundary, strict method/body/job-ID validation, bounded work, generic errors and no raw notes/tokens in logs or wake payloads. Reject missing/invalid authorization before reading jobs or invoking the runtime. Do not reuse attendance scheduler authority, install the route in server.js, create production secrets, add a live schedule or clear stops as part of this step.

Operating mode remains one-shot: a wake may perform the one permitted attempt, then subsequent wakes remain stopped except permitted no-sharing recovery. Tests must cover disabled startup, invalid/replayed/concurrent wakes, stopped controls, missing/expired jobs, source/consent changes and lost acknowledgement without a second share. Durable runtime remains the authority; the adapter must not replace its controls with no-op checks.

This is bounded preparation, not the user's eventual continuous automatic-analysis service. A multi-job operating mode would require an explicit policy change to the conservative stop semantics, failure braking and budget/rearm behavior. Do not quietly treat repeated scheduled wakes as permission to clear that stop. Actual hosted availability and sleeping-host timing require deployed evidence under separate authorization.

## Release conditions still open

Operational writer/older-client transition confirmation, owner-approved hosted operating mode, current pricing at activation, durable accounting reconciliation, actual managed backup inventory/key custody, wider independent detector evaluation and explicit deployment authorization. Selected local native and synthetic restore checks strengthen evidence but do not satisfy those external gates automatically.

Recommendation for the owner: approve only the disabled exact-job adapter preparation first. It can be completed/tested without activating paid processing; decide continuous operating mode separately before any actual scheduler or deployment.
