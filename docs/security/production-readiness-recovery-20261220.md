# Local recovery and database access hardening — 2026-12-20 IST

Baseline: `0dab8710424d299f5b93320d130f6647b771ee66`.
This is a local engineering receipt, not hosted release certification.

## P1: database authorization

The existing designated ContributorOps Staging project was ACTIVE_HEALTHY.
A read-only effective-grant inventory confirmed that authenticated and anon
roles retain ordinary table privileges on approval requests, GitHub connections,
organizations and organization members. The selected auth/profile/approval/
membership/state tables contained zero rows. No user data was read.

A fresh disposable PostgreSQL 16.16 cluster reproduced the legacy permissive
approval policy defect using synthetic rows and role simulation. The proposed
API-only migration removes direct client privileges on the explicitly named
20 app tables and retains the service role's required data permissions.
The browser uses Supabase Auth, not direct application table queries. Existing
RLS stays on; remove the obsolete approval mutation and recursive team policies.
This intentionally closes direct database access; public portfolio reads remain
through the Express API. Team access remains out of scope.

Executed migrations 001–005, the baseline security, RPC and TRUNCATE contracts,
then the CLI-generated `20261220072754_restrict_application_tables_to_api.sql`
and new 006 privilege contract. Baseline approval mutation reproduced;
corrected privilege contracts passed. The new migration **has not been applied
to the hosted staging project**; a rollback-only attempt returned no usable
receipt when the execution environment disconnected. An independent read-only
query subsequently confirmed the existing approval/team grants remained intact
and there were zero auth users. Keep hosted release on HOLD.

## P4: actual disposable PostgreSQL physical recovery rehearsal

Native PostgreSQL 16.16, temporary loopback TCP listener with random local
SCRAM password, synthetic fixtures only. No hosted database copy or credentials.

1. Created disposable cluster, applied all migrations and local contracts.
2. Verified two profiles, two subscriptions, two distinct owner state rows,
   one synthetic executed approval and one synthetic OAuth account.
3. Stopped the source cleanly; archived the full cold database directory.
4. Restarted source, deleted the two synthetic Auth rows, confirmed zero profiles,
   stopped it again. Verified archive checksum and extracted to a separate
   fresh directory.
5. Started the restored cluster, confirmed exact pre-loss fixture state, ran
   the RPC, TRUNCATE and API-only privilege contracts against the restored
   cluster, verified fixture state again, stopped and removed both clusters.

Observed final receipt:
```json
{
  "version": "postgres (PostgreSQL) 16.16",
  "baselineApprovalMutationReproduced": true,
  "migrationContractsPassed": true,
  "restoredStateVerified": true,
  "restoredGrantContractsPassed": true,
  "archiveBytes": 42475520,
  "archiveSha256": "27b130bd3d76fd8b2a497d61930fcecaef795b0179f92061811e711953be00d1",
  "restoreMs": 679,
  "fixtureUsers": 2,
  "scope": "local synthetic physical backup only"
}
```

Archive was intentionally deleted with the disposable fixture. The recovery
runner was executed successfully in the engineering workspace, but the local
environment then disconnected; this evidence and exact migration/contract were
preserved via the GitHub connector. Runner source and final revision test
execution remain to be recovered/verified. The production database is hosted
PostgreSQL 17, not this local 16 cluster. This does not verify Supabase managed
backup, PITR, hosted restore, external monitoring or hosted rollback.
No workflows or paid resources were activated. P1–P5 remain HOLD.
