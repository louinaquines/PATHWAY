# Synthetic encrypted backup/restore acceptance — October 24, 2026

## Observed outcome

The corrected isolated rehearsal completed successfully. Its seed and restored verification processes both exited 0, followed by complete:true. Ten invented Firestore documents and one fictional Auth account were verified after importing the decrypted export into restarted alternate-port emulators. Fictional password login succeeded and an intentionally wrong password did not succeed. Six exported files were encrypted/restored and compared byte-for-byte; dry run created no destination and a wrong decryption key was refused before target creation.

Restored fixture coverage: student profile, company, journal, submission receipt, withdrawn v2 consent, queued job with zero attempts, disabled/stopped hosted control, daily reservation, attempt-stage sentinel and private notice. These are deliberately seeded preservation sentinels, not evidence of live provider execution or valid operational restart authorization.

Evidence log: output/release/workplace-synthetic-restore-isolated-2026-10-24.log. Corrected artifact directory: output/release/workplace-synthetic-restore-isolated-2026-10-24-2fedf945-8578-4737-b143-d0e9ce4be3ef. Source export, encrypted package and decrypted import are retained; no existing backups were deleted or overwritten. Random test encryption key existed only in process memory and was not printed or persisted; the encrypted package is not a reusable owner recovery backup. The plaintext synthetic export/restored copies remain available for evidence.

Existing operator-backup automated tests also ran freshly: 6/6 passed, zero failures/skips/cancellations. They cover encryption round trip, wrong key/corruption, production-target/overwrite refusal, partial-write handling and synthetic attachment mapping safeguards. Those tests are separate from the real emulator import rehearsal; no production attachment recovery is claimed.

## Failed first attempt and diagnosis

The first attempt's fixture seeded successfully on Firestore 8280/Auth 9299, but export-on-exit discovered the already-running phone-demo hub on 4400 through the shared project locator in the system temporary directory. It therefore exported the wrong local demo snapshot, and restore fixture verification failed. Its encryption byte comparisons alone were insufficient to establish correct source identity. That attempt is not a passing fresh-fixture rehearsal. Failed evidence remains in output/release/workplace-synthetic-restore-2026-10-24.log and its dated UUID artifact directory. No production export was involved; the accidental source was the existing local demo dataset. The first orchestration did not enforce the claimed fresh-only source boundary, so it must not be presented as having done so.

The corrected run gave all child emulator processes a private TEMP/TMP directory, isolating Firebase's hub locator without altering the shared locator or stopping the phone demo. Its log explicitly confirms export through 127.0.0.1:4491. Before packaging, it also checked that the export contains exactly the single fictional restore account and expected UID. Original phone services on 8080/9099/3100/8083 were still listening after the failed run. Separate rehearsal emulators shut down after verification.

## Scope and review

Application backup code operatorBackup.js was reused unchanged. Added only security-tests/workplace-backup-restore-qa.js as a guarded self-check: it requires the fixed demo project and localhost 8280/9299, refuses a nonempty seed target, creates invented fixtures, checks exact expected documents and fictional authentication, and reports bounded stage diagnostics without credentials. No APK, deployment, paid call, emails, production access or deletion.

Independent static review found no Important/Critical fixture defect for the stated separate-emulator scenario. Minor limitations: additional Firestore documents are not exhaustively rejected; wrong-password verification accepts any non-success HTTP status rather than a specific Auth error; initial diagnostic suppression obscured failures. Diagnostic stages were added for clarity; the first two limitations remain explicit. The subsequent export-source failure was discovered by actual execution, not covered by that static review. Review did not independently run tests or certify the orchestration.

This demonstrates a selected local synthetic recovery path, not production Firestore managed-export recovery, production password-hash compatibility, provider attachment recovery, operational backup inventory, retention deletion safety, recovery-time/recovery-point guarantees or compliance. Do not mark the full retentionDryRunAndRestore release gate verified solely from this rehearsal. Full backend regression was not rerun.

Next release work: inventory the intended hosted execution/wake integration and remaining operational evidence with processing disabled. Actual deployment, backup inventory and owner key custody require separate decisions; no such actions were authorized by this rehearsal.
