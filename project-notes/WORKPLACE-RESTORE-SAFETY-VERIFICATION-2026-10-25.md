# Local backup/restore safety verification — October 25, 2026

## Scope and execution record

Authorized task: verify synthetic journal, private case and attachment recovery locally, with private access and no restarted AI work or duplicate notices. Existing October 24 export/import evidence was reviewed first; it did not cover these additional restored-case/runtime checks. The existing application backup, rules and runtime implementations were reused unchanged. Only two standalone QA scripts and this evidence note were added.

Plan completed: (1) create an exact fresh synthetic inventory, (2) export/package/decrypt/import with the existing backup tool, (3) verify privacy and stopped runtime behavior after import, (4) retain bounded evidence and document remaining operational gaps. No application feature or live setting changed. No full backend-suite rerun was needed for these standalone acceptance scripts; the previous 391-test result is historical, not a newly executed result here.

## Fresh observed results

- `node --test security-tests/operator-backup.test.js`: **6/6 passed**, zero failures/skips/cancellations, exit0. Covers encryption, corruption/wrong-key denial, production target/overwrite refusal, partial writes and attachment mapping safeguards.
- `node security-tests/workplace-restore-safety-rehearsal.js`: **exit0**, `complete:true`. Separate seed and restored-verification subprocesses both exited0.
- Exactly **13 invented Firestore documents** and one fictional Auth identity were verified after import. The inventory includes a journal, withdrawn consent, queued and processed job sentinels, stopped control, retained reservation/attempt sentinels, one private case, one private notice and a submission receipt. Unexpected Firestore documents fail verification.
- **Eight archive files** were restored and compared byte-for-byte. One invented attachment's bytes, original asset identity, version and case-document mapping survived encrypted packaging and recovery. The case retained authenticated-delivery metadata; no public attachment URL was introduced.
- Dry-run restore created no destination. A wrong key was refused before destination creation. Export identity was checked against the exact fictional account before packaging.
- **25 Firestore client privacy assertions passed**: anonymous, student, named coordinator, other coordinator and an additional authenticated UID could not directly read/write private cases/notices or list private cases. Coordinators still need the protected backend review API; direct client access is intentionally denied. The additional UID is not proof of a fully provisioned company-role account test.
- With restored storage, the runtime's default-off invocation returned disabled. Three separate fresh runtime instances presented with queued/processed job IDs returned stopped. **Zero provider calls** occurred. Exact post-check inventory equality established no duplicate notices, job changes, lost reservation totals or deleted receipts. The transport was a local fail-on-call stub; no Claude network transport was used.
- Separate emulators used Firestore8280, Auth9299, hub4491 and logging4591. Child processes used a private TEMP/TMP locator to avoid exporting the existing phone-demo dataset. Both emulator subprocesses shut down normally.

## Evidence and reproducibility

- QA entry point: `PATHWAY-backend/security-tests/workplace-restore-safety-rehearsal.js`.
- Seed/import assertions: `PATHWAY-backend/security-tests/workplace-restore-safety-qa.js`.
- Complete log: `output/release/workplace-restore-safety-2026-10-25.log`.
- Artifact directory: `output/release/workplace-restore-safety-fa57d5e6-a2ae-4235-8e5a-575bde1bea4c`.
- Artifact result: that directory's `result.json`.

The rehearsal generates a unique directory and requires fresh local emulator stores; it never deletes an existing dataset. The first shell attempt was denied before execution because the log path was read-only in the sandbox. The same authorized command then ran with the sandbox permission override; this was not a service failure.

The random test encryption key existed only in process memory, was not printed and was not saved. The encrypted package is therefore evidence of the round trip, **not an owner-recoverable operational backup**. Plaintext invented export/import copies and the invented attachment are retained locally for audit. Existing backups were not overwritten or deleted.

## Limits and remaining release evidence

This closes the requested **local synthetic** acceptance check. It does not close all operational backup readiness:

- Actual owner key custody, independently retrievable backup inventory, storage access and retention/deletion procedures still need operational verification.
- No production Firestore managed export/import, real attachment download/re-upload, Cloudinary authorization check, public-link probing or restored provider asset was performed. Byte/mapping recovery is local; cloud attachment recovery remains separate.
- No recovery-time/recovery-point guarantee, real production Auth compatibility or disaster-recovery certification is claimed.
- The minimal job sentinels demonstrate stopped-control behavior after restore, not permission to resume analysis or replay historical journals. Restore must not itself rearm a worker, reset accounting or approve a release.
- Protected coordinator API authorization is outside this check; direct Firestore denials do not substitute for its separate tests.

Keep the broader release gate unapproved until its operational prerequisites are satisfied. No deployment, APK, paid Claude call, production access/change, real email, application-code change, budget reset, receipt deletion or operator rearm occurred.
