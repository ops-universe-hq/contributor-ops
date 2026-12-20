-- The browser uses Supabase for Auth only; application data is served by the
-- owner-scoped Express API. Do not allow direct PostgREST access to bypass
-- API validation, entitlement checks, approval transitions or audit checks.
-- Explicitly list application tables: do not touch other public objects.
REVOKE ALL ON TABLE
  public.users, public.oauth_accounts, public.github_connections,
  public.discovered_issues, public.daily_plans, public.contribution_plans,
  public.approval_requests, public.audit_logs, public.portfolio_entries,
  public.public_portfolio_profiles, public.subscriptions, public.billing_events,
  public.usage_counters, public.waitlist_entries, public.organizations,
  public.organization_members, public.contribution_runs, public.webhook_events,
  public.oauth_states, public.user_scoped_state
FROM PUBLIC, anon, authenticated;

-- The existing API uses only the server-side service role; retain its ordinary
-- data privileges explicitly even when automatic Data API grants are off.
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.users, public.oauth_accounts, public.discovered_issues,
  public.approval_requests, public.audit_logs, public.portfolio_entries,
  public.public_portfolio_profiles, public.subscriptions, public.billing_events,
  public.usage_counters, public.waitlist_entries, public.oauth_states,
  public.user_scoped_state
TO service_role;

-- Keep existing RLS policies as defense in depth. Team membership and any
-- direct client database integration remain out of scope until separately
-- reviewed. No default grants or auth schema permissions are modified.

-- Remove the two permissive approval mutation policies rather than retaining
-- a misleading immutability policy. No client approval policy is needed.
DROP POLICY IF EXISTS "Users can manage their own approval requests" ON public.approval_requests;
DROP POLICY IF EXISTS "Executed approvals are immutable" ON public.approval_requests;

-- Team access is not released. The original member policy queried its own
-- table recursively, causing a planner error even before privilege checks.
DROP POLICY IF EXISTS "Org members can see other members in their org" ON public.organization_members;
DROP POLICY IF EXISTS "Users can see their own membership rows" ON public.organization_members;
DROP POLICY IF EXISTS "Users can accept their own invitations" ON public.organization_members;
DROP POLICY IF EXISTS "Org members can read their organization" ON public.organizations;
DROP POLICY IF EXISTS "Org owners can update their organization" ON public.organizations;
