# ContributorOps Staging — zero-cost logical backup prerequisite

Only project `tckrlgsercznivfayffb` (ContributorOps Staging) is authorized.
On 2026-12-21 the signed-in dashboard showed Free plan, last migration
005_revoke_client_truncate and no scheduled backups. Do not upgrade,
provision another hosted project, or enable any workflow.

Supabase documents a free-tier logical export:
[Database Backups](https://supabase.com/docs/guides/platform/backups),
[CLI backup and restore](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
The following is an operator procedure, not completed acceptance evidence.
Keep the backup offline and private: files can contain sensitive data.
Never paste database passwords, access tokens, role dumps or SQL data into
chat or commit them to this repository.

## 1. Backup on the owner's Mac

Use Docker (or a compatible container runtime supported by the CLI) and
Node/npm. The CLI uses a local container for its dump, not paid hosting.
Use the pinned Supabase CLI v3.7.0; log in locally and verify the exact
target printed for every export. Stop on an unexpected target or error.
The following Bash block does not change any hosted data:

```bash
bash
set -euo pipefail
umask 077
dest="$HOME/ContributorOps-private-backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$dest"
ref=tckrlgsercznivfayffb
npx --yes supabase@3.7.0 login
npx --yes supabase@3.7.0 db dump --remote="$ref" --role-only -f "$dest/roles.sql"
npx --yes supabase@3.7.0 db dump --remote="$ref" -f "$dest/schema.sql"
npx --yes supabase@3.7.0 db dump --remote="$ref" --data-only --use-copy -f "$dest/data.sql"
npx --yes supabase@3.7.0 db dump --remote="$ref" --schema supabase_migrations -f "$dest/history_schema.sql"
npx --yes supabase@3.7.0 db dump --remote="$ref" --schema supabase_migrations --data-only --use-copy -f "$dest/history_data.sql"
cd "$dest"
shasum -a 256 roles.sql schema.sql data.sql history_schema.sql history_data.sql > SHA256SUMS
shasum -a 256 -c SHA256SUMS
echo "BACKUP_FILES_VERIFIED: $ref"
```

If prompted, enter the existing database password only into the local CLI.
If any step fails, stop; do not reset the database password or change the
project. Share only the successful checksum verification lines, timestamp,
and CLI/target output with secrets redacted. The archive itself must stay
private. The custom auth triggers in committed migrations and any other
managed-schema customizations must be inventoried separately; Storage
objects and external Auth provider configuration are not included in a
database-only backup.

## 2. Isolated restore and acceptance

A backup file checksum is not restore evidence. Use a disposable local
Supabase-compatible PostgreSQL 17 environment, not a new hosted project.
Restore roles, schema, data and migration history using the official CLI
restore guidance. Review role permissions/default grants and managed
schema customizations, ensure custom provisioning triggers are present,
verify the exact source table counts and security contracts, and record
the result. Never restore over the existing hosted staging project as a
test. Stop on any error and retain the original private backup. Record
elapsed restore time and the redacted SQL verification results; neither
the local synthetic runner nor file checksums replace this step.

Only after actual recovery capability is verified can the pending
API-only permission migration proceed on the designated staging project.
Hosted app deployment, real-account OAuth, two-account tenant isolation,
monitoring and deployed artifact rollback remain distinct gates.
