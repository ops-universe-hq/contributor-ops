# Zero-cost staging acceptance

HOLD. This is temporary local acceptance, not always-on production hosting.
Use a free, owner-controlled HTTPS tunnel only if its current terms require
no payment. Stop if billing is required. Do not expose demo mode or unrelated
local services. GitHub Actions stays disabled.

1. From a clean checkout of the reviewed commit run the local release checks.
2. Confirm the isolated ContributorOps staging Supabase project is active and
   still free. Start an owner-controlled temporary HTTPS tunnel forwarding
   only to 127.0.0.1:8787. Use its exact origin for both API and browser.
3. Configure the staging Supabase GitHub sign-in provider and exact allowed
   redirect origin, and a separate read-only GitHub connection OAuth app
   with callback `<origin>/api/github/callback`. Do not reuse production
   credentials or send credentials through chat.
4. In untracked apps/web/.env.local set VITE_SUPABASE_URL and the public
   VITE_SUPABASE_ANON_KEY, leave VITE_API_BASE_URL empty, and run npm run build.
   Never put service-role keys or OAuth secrets in Vite variables.
5. In owner-only untracked apps/api/.env (mode 0600), set NODE_ENV=production,
   API_HOST=127.0.0.1, PORT=8787, STORAGE_MODE=supabase, PUBLIC_APP_URL and
   CORS_ORIGINS to the exact HTTPS origin. Configure staging SUPABASE_URL,
   SUPABASE_SERVICE_KEY, GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET,
   TOKEN_ENCRYPTION_KEY (strong high entropy, do not rotate an existing key
   without a migration), and CONTRIBUTOROPS_BUILD_SHA to the exact commit.
   Leave both shared GitHub PATs empty and all three automation flags false.
6. Run npm start from the root. Verify /api/ready and /api/meta. Do not trust
   arbitrary forwarded IP headers or bypass the shared request limit.
7. Use the public and then two-user acceptance instructions in
   [staging acceptance](staging-acceptance-operations.md). For a random
   temporary hostname set STAGING_TEMPORARY_ORIGIN to the exact origin,
   STAGING_TEMPORARY_ORIGIN_ACK=I_CONTROL_THIS_EXACT_DISPOSABLE_HTTPS_ORIGIN,
   STAGING_API_URL and STAGING_WEB_URL both equal to the exact origin,
   and STAGING_APPROVED_DOMAIN to the full hostname (not a shared provider
   suffix). Verify control in your tunnel console, not just by attestation.
   The harness still verifies deployed SHA and Supabase project and readiness
   before sending user credentials. Use short-lived staging-only tokens.
8. Complete real sign-in, callback, reconnect, sign-out, negative OAuth and
   tenant tests. Save redacted evidence only. Shut down tunnel and server,
   remove temporary redirect settings and restore test-account safety modes.

No external hosting, billing or workflow activation is authorized by this
runbook. Full hosted launch remains HOLD pending verified evidence.
