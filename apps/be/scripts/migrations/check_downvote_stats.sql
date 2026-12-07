-- Run after 030_downvote_stats.sql. Read-only. One statement so the SQL editor shows every row; all must be ok = true.
(SELECT 'downvote_voter_stats view exists' AS check, count(*) = 1 AS ok
FROM information_schema.views WHERE table_schema = 'public' AND table_name = 'downvote_voter_stats')
UNION ALL
(SELECT 'last_30d counts by updated_at' AS check,
 coalesce(pg_get_viewdef(to_regclass('public.downvote_voter_stats')) LIKE '%updated_at >= (now() - ''30 days''::interval)%', false) AS ok)
UNION ALL
(SELECT 'anon/authenticated have no stats privileges' AS check, count(*) = 0 AS ok
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'downvote_voter_stats'
 AND grantee IN ('anon', 'authenticated'));
