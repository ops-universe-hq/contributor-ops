-- Run after the API-only application-table migration. The synthetic test
-- environment must grant broad client privileges before applying it.
DO $$
DECLARE t text; r text; p text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','oauth_accounts','github_connections','discovered_issues',
    'daily_plans','contribution_plans','approval_requests','audit_logs',
    'portfolio_entries','public_portfolio_profiles','subscriptions',
    'billing_events','usage_counters','waitlist_entries','organizations',
    'organization_members','contribution_runs','webhook_events','oauth_states',
    'user_scoped_state'] LOOP
    IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid=('public.'||t)::regclass)
    THEN RAISE EXCEPTION 'RLS missing on %',t; END IF;
    FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
      FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] LOOP
        IF has_table_privilege(r, 'public.'||t,p) THEN
          RAISE EXCEPTION '% retains % on %',r,p,t;
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
  FOREACH t IN ARRAY ARRAY[
    'users','oauth_accounts','discovered_issues','approval_requests','audit_logs',
    'portfolio_entries','public_portfolio_profiles','subscriptions','billing_events',
    'usage_counters','waitlist_entries','oauth_states','user_scoped_state'] LOOP
    FOREACH p IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE'] LOOP
      IF NOT has_table_privilege('service_role','public.'||t,p) THEN
        RAISE EXCEPTION 'API service role missing % on %',p,t;
      END IF;
    END LOOP;
  END LOOP;
END $$;

-- Test real SQL using the authenticated role (no live Auth token). No direct
-- approval mutation or membership read is possible regardless of row policy.
BEGIN;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  BEGIN
    UPDATE public.approval_requests SET status='executed' WHERE false;
    RAISE EXCEPTION 'Direct approval mutation unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM 1 FROM public.organization_members LIMIT 1;
    RAISE EXCEPTION 'Direct organization member read unexpectedly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
