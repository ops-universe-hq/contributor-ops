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
