# Student foreground notifications and backend repair

1. Add a bounded live notifications listener and a pure snapshot tracker. Baseline existing server records silently; ignore cached/pending, read, outgoing, removed and modified records; deduplicate reconnects. Cover with synthetic tests.
2. Mount one safe-area-aware toast host for signed-in student screens, including pre-deployment. Verify student role and password eligibility, foreground state and notification preference. Clean up listeners, queue and timers on logout/session changes. Reuse StudentGuidePose pose 2 at small size, with close control and readable wrapping.
3. Check component compilation and synthetic regressions. No APK until the requested backend repair is addressed.
4. Prepare the missing workplace-support server registration against the actual remote backend revision, with its dependencies and tests. Verify available authenticated deployment access before releasing. Do not claim a live repair without a live route check.
