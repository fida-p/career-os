# Backup and recovery

## Before using personal data

The version 1 archive contains all application tables plus import receipts. It includes profile preferences, timestamps, identifiers, links, published snapshots, original import payloads, drafts, evidence text, corrections and history. The archive is **plain text** authenticated with HMAC-SHA256. Anyone with a copy can read it. Keep it encrypted at rest outside the repository. Save external evidence files separately. The exporter excludes Auth accounts and sessions, the owner registry, signing keys and browser-only settings such as theme. It cannot redact secrets entered into notes, URLs or other free text.

Recovery requires both the archive and the source installation's key. Losing the database before securing the key can make recovery impossible. A trusted administrator with approved access must escrow the 32-byte signing secret once per installation using a private, non-logging database connection. Keep it in a separate encrypted secret store and restrict access to the administrator. Never paste it into the app, source, chat, screenshots or a shared SQL editor.

```sql
select encode(secret,'hex') from careeros_private.backup_keys where purpose='sign';
```

Treat key exposure as a security incident. Anyone with the key could sign forged data. Do not enable restore on a target with an untrusted key.

## Weekly and before major changes

1. Sign in as owner and choose **Settings → Download backup**. Wait for the download and retain the original file unchanged. Keep dated copies independently of the host.
2. Select the file under **Backup file** and choose **Validate backup**. The client sends it to the connected database for verification. Check the exported timestamp and counts. Validation does not change records. Keep the key and file separate.
3. Test recovery periodically on a separate installation. The app has a 16 MiB UTF-8 archive limit. A gateway may impose a lower limit. If export fails, arrange an approved private database backup before any migration. Do not attempt to split or reformat the archive.

## Recover to a fresh installation

1. Use an isolated, trusted database with the same schema and a compatible PostgreSQL version. Provision a single owner as described in [database foundation](database-foundation.md). Sign in once so the app creates the blank profile. Do not edit settings, create a plan or import data. The target must be empty apart from that blank profile and administrative configuration.
2. Have the administrator provision the source key on the **destination only**. Use a parameterized query on a private connection, binding the 64 hex characters as parameter 1. The destination retains an independent signing key. Save that new key separately for future backups.

```sql
insert into careeros_private.backup_keys(purpose,secret)
values ('recover',decode($1,'hex'));
```

3. Close other tabs and stop other writes. Select the original archive in the destination, validate and inspect the table counts and owner warning. Confirm only after verifying the destination. The Auth UUID may change. Application record IDs remain stable while ownership, including task history ownership, transfers to the destination owner.
4. **Restore backup** repeats authorization, signature, schema, size and emptiness checks. Exclusive locks protect the empty target during replay. The transaction suspends specific history and side-effect triggers, publishes via the existing validation guard, restores original timestamps and re-enables triggers before committing. A failure rolls back all changes. A successful restore consumes the single-use recovery authorization. The private schema must remain unexposed.
5. The app removes the empty Settings forms when restore starts. After success or an uncertain response, reload before editing. Compare the library, active version, capacity, session totals, task history, course completions and due dates against the source. Verify external links separately. Export again from the destination and validate. If a response was lost, inspect the destination before retrying. Never clear records to make restore pass.

For an invalid signature, verify the file and key provenance. For a lock conflict, close concurrent sessions and repeat validation. For a schema mismatch use a matching isolated version first. A populated destination cannot be merged or overwritten. Administrative recovery of an Auth account is separate from archive recovery.

## Evidence

The disposable pgTAP suite exercises tampering, late rollback, history, authorization, key consumption and nonempty rejection. Both local runners exercise lock contention, then restore into a second empty database under a different Auth UUID and compare all re-exported rows, including receipts. Browser mode also tests the confirmation gate, removal of stale profile editors and restored timezone after reload. No production restore is authorized by these instructions.
