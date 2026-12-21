# Recovered local PostgreSQL recovery runner — 2026-12-21 IST

Baseline: `d82b5f7a34a58fd6db88e7a9a414f4f58976954b`. P1–P5 release remains HOLD.

Reopened the prior workspace, recovered the local recovery runner previously
lost from the repository, and checked both migration and SQL contract blob
hashes against the baseline. Expanded the disposable PostgreSQL 16.16
fixture to grant ALL privileges on every public table to anon and
authenticated and seed a PUBLIC grant. The unsafe baseline explicitly fails
the new contract before the unchanged migration is applied. This is stronger
than the previous limited legacy-grant seed.

Executed the runner locally:
```json
{
  "version": "postgres (PostgreSQL) 16.16",
  "baselineApprovalMutationReproduced": true,
  "unsafeBaselineContractRejected": true,
  "allLegacyTableGrantsSeeded": true,
  "migrationContractsPassed": true,
  "restoredStateVerified": true,
  "restoredGrantContractsPassed": true,
  "archiveBytes": 42475520,
  "archiveSha256": "f89cd08bfbad10c5285ce48590fc6613e3c19a237ac4c8777de9bba9ed2b3152",
  "restoreMs": 309,
  "fixtureUsers": 2,
  "scope": "local synthetic physical backup only"
}
```
All 20 tables' client table-level grant checks and the required server-role
grant checks passed on both source and restored clusters. The runner's
archive and synthetic fixture were deleted. The source is now retained at
`scripts/postgres-recovery-local.mjs`; the environment disconnected again
after execution, so source was recovered from the observed file and exact
recorded edits via the GitHub connector. Final clean-checkout rerun remains
pending; this is not proof of downstream CI or live staging.

Read-only staging inspection confirmed ACTIVE_HEALTHY (PostgreSQL 17.12),
161 public table columns, zero explicit column ACLs, and zero Auth users.
A rollback-only migration-contract attempt returned no usable receipt;
independent read-only verification confirmed that the original approval
UPDATE and membership SELECT grants remained in place. Do not retry that
attempt unattended: the connector repeatedly interrupts the environment
on it. The new migration is not applied in staging. No hosted backup or
restore procedure has been verified; no hosted schema changes are approved
by this receipt. Actual HTTPS OAuth, two-user API/browser acceptance,
monitoring, hosted backup and rollback remain unverified. No workflow
activation, payment, external GitHub write capability or hosting provisioned.


## Interactive retry — immutable local baseline and cross-version rollback

The committed recovery runner from baseline
`89b4e5a7caa8f33b475077e150924ca4521f8ca3` matched the recovered local blob
`555253fa8509a367fc25055551691bcb4bae21ef`. A fresh source export of that
exact Git revision was executed with PostgreSQL 16.16 and all migration,
recovery and restored-grant contracts passed. The observed restore elapsed
time was 338 ms. This closes the earlier recovered-source verification gap.

The runner was subsequently extended to support PostgreSQL 16 and 17 and to
rehearse the migration inside a rollback-only transaction before applying it
to the disposable source. Effective table privileges, policy definitions,
and synthetic fixture data were compared before and after rollback; the
unsafe baseline was still rejected after rollback. The migration was then
applied and the original cold-archive recovery drill run. Both versions
passed. PostgreSQL 17.12 matches the reported staging engine major/minor
version, not the managed Supabase build or hosted environment.

Observed receipts for the expanded runner:

```json
{
  "version": "postgres (PostgreSQL) 16.16",
  "baselineApprovalMutationReproduced": true,
  "unsafeBaselineContractRejected": true,
  "allLegacyTableGrantsSeeded": true,
  "rollbackAclPoliciesAndDataVerified": true,
  "migrationContractsPassed": true,
  "restoredStateVerified": true,
  "restoredGrantContractsPassed": true,
  "archiveBytes": 42475520,
  "archiveSha256": "170217e23761b137005ca82b3fa78666da923abeb35c19c2806ecd75b9559487",
  "restoreMs": 331,
  "fixtureUsers": 2,
  "scope": "local synthetic physical backup only"
}
```

```json
{
  "version": "postgres (PostgreSQL) 17.12",
  "baselineApprovalMutationReproduced": true,
  "unsafeBaselineContractRejected": true,
  "allLegacyTableGrantsSeeded": true,
  "rollbackAclPoliciesAndDataVerified": true,
  "migrationContractsPassed": true,
  "restoredStateVerified": true,
  "restoredGrantContractsPassed": true,
  "archiveBytes": 42424320,
  "archiveSha256": "abc7de0ada0521c2bbc013b597c1d68d2034ee5ced6b41c805408dc3b099a365",
  "restoreMs": 361,
  "fixtureUsers": 2,
  "scope": "local synthetic physical backup only"
}
```


These are local synthetic rehearsals with zero external writes. They do
not establish hosted backup/restore availability, deployed artifact rollback,
real OAuth, live tenant isolation or operational monitoring. The hosted
migration remains gated on the existing project's backup and recovery
prerequisite. GitHub Actions was not enabled or triggered.


## Owner-assisted dashboard inspection — 21 December 2026

The owner signed in to the designated project's dashboard. Actual project
overview identified ContributorOps Staging and last migration
`005_revoke_client_truncate`. The Backups page explicitly reported that
the Free plan excludes project backups; the overview showed no backups.
No plan upgrade or new project was requested or performed. The dashboard
overview displayed Unhealthy while the management connector reported
ACTIVE_HEALTHY. Do not treat either as proof of deployed API readiness.

The official [backup documentation](https://supabase.com/docs/guides/platform/backups)
recommends self-managed logical exports for free projects.
The [owner-assisted free backup procedure](./staging-free-backup.md) is
the next prerequisite; a dump and isolated restore receipt must exist
before the pending hosted access migration. No secret or actual backup
has been read, exported, or restored in this inspection. Hosted release
remains HOLD.
