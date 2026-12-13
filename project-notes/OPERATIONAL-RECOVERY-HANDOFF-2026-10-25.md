# Operational recovery handoff — October 25, 2026

## Current evidence

Local encrypted export/import and restored-data safety checks are complete as documented in `WORKPLACE-RESTORE-SAFETY-VERIFICATION-2026-10-25.md`. Application code and live settings were not changed in this follow-up.

Fresh focused checks: `node --test security-tests/attachment-recovery.test.js security-tests/cloudinary-metadata.test.js security-tests/local-cloudinary-qa.test.js` passed **8/8**, zero failures/skips/cancellations, exit0. The first sandbox run passed seven checks but blocked the loopback HTTP download; the identical command passed with loopback access permitted. No Cloudinary request or production access was made by these tests. They cover local attachment acquisition/encryption/reconciliation, identity/byte mismatch denial, metadata validation and separation of QA credentials from production credentials.

Historical clarification: `PATHWAY-ROADMAP.md`, October 11 restored-byte checkpoint, records one real synthetic authenticated Cloudinary replacement upload and exact 2,145-byte readback, with the original asset unchanged and no student-link changes. This is historical evidence, not a fresh provider test. The current workplace case attachment flow, current asset access and actual production recovery are not verified by that older result.

## Owner steps needed to finish custody verification

1. Choose a restricted backup destination outside this computer and identify who can retrieve it. Record only its nonsecret description and authorized custodian names in the evidence sheet below. Do not paste credentials, sharing tokens or recovery codes into chat or Git.
2. Save a unique backup password in your password manager, separate from the backup file. Confirm that you can retrieve it independently. The random key used in the automated rehearsal was intentionally not retained, so its encrypted artifact cannot serve as the operational owner backup.
3. Use a freshly prepared, explicitly selected synthetic export for the custody rehearsal. Confirm the exact source and contents before packaging. `backup-private.ps1` currently selects the newest saved demo export automatically; do not assume that means the fresh 13-record rehearsal. It does not create a production backup.
4. Package that selected synthetic export using the existing encrypted backup tool in your private terminal. Keep the password hidden; record only the encrypted filename, SHA256, export date and scope. Do not upload plaintext exports, Auth data or attachment bytes.
5. Upload only the encrypted file to the chosen restricted destination. Download a separate copy and compare its SHA256 with the recorded hash.
6. Decrypt the downloaded copy into a new isolated directory using the separately retrieved password; then verify its inventory and attachment hashes with the appropriate local rehearsal. Do not import it into production or rearm journal processing.
7. Record the observed result and custodian confirmation below. Choose an owner-approved retention period and procedure for removing temporary decrypted copies; this document does not authorize deletion or establish a retention policy.

Avoid relying on `restore-private.ps1`'s historical default checksum for a new package. A new encrypted package has a new hash; pass its independently recorded `-ExpectedHash` when using that wrapper. The wrapper performs local file recovery, not database import or provider restoration.

## Nonsecret evidence sheet

| Required evidence | Status/value |
|---|---|
| Custodian and backup retriever | Pending owner selection |
| Restricted off-device destination description | Pending owner selection |
| Password independently retrievable; no value recorded | Pending owner confirmation |
| Exact selected synthetic export and export date | Pending custody rehearsal |
| Encrypted filename and SHA256 | Pending custody rehearsal |
| Downloaded-copy SHA256 matches | Pending custody rehearsal |
| Independent decryption and exact inventory verified | Pending custody rehearsal |
| Attachment bytes and identity mapping verified | Pending custody rehearsal |
| Restored private access and stopped worker verified | Local automated evidence exists; repeat for custody copy |
| Retention and temporary plaintext cleanup procedure | Pending owner decision |
| Reviewer, date, failures and remediation | Pending custody rehearsal |

## Provider recovery checkpoint

Before a fresh provider recovery run, review the protected existing QA receipts without logging their contents and confirm the dedicated QA configuration. The existing `cloudinary-recovery-qa.js` can create/retain synthetic assets; do not execute it as a read-only audit or automatically retry uncertain uploads. Any approved run must stay restricted to fictional assets, preserve original assets, verify authenticated access and downloaded hashes, and leave real student links unchanged. Current workplace attachment support must be checked separately before claiming end-to-end case attachment recovery.

## Release boundary

No managed production backup was observed in the October 11 inspection; that is historical, not a fresh inventory. Production managed backups, billing/PITR changes, a production restore and real student attachment recovery remain outside this local task. Do not mark operational recovery or the broader release gate complete from these notes. No deployment, APK, paid Claude call, credential read, provider upload, production mutation or external message occurred in this follow-up.
