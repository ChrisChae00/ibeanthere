-- PRE-FLIGHT, run BEFORE 031: must return exactly one row named reports_target_type_check,
-- or 031 would add a second CHECK next to the old one and 'comment' reports would still be rejected.
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
WHERE conrelid = 'public.reports'::regclass AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%target_type%';

-- Run after 031_visit_comments.sql. Read-only. One statement so the SQL editor shows every row; all must be ok = true.
(SELECT 'comment_count column exists' AS check, count(*) = 1 AS ok
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cafe_visits' AND column_name = 'comment_count')
UNION ALL
(SELECT 'comment tables + RLS on' AS check, count(*) = 2 AS ok
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('visit_comments', 'visit_comment_likes') AND c.relrowsecurity)
UNION ALL
(SELECT 'comment tables have no policies' AS check, count(*) = 0 AS ok
FROM pg_policies WHERE schemaname = 'public' AND tablename IN ('visit_comments', 'visit_comment_likes'))
UNION ALL
(SELECT 'anon/authenticated have no comment privileges' AS check, count(*) = 0 AS ok
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name IN ('visit_comments', 'visit_comment_likes')
 AND grantee IN ('anon', 'authenticated'))
UNION ALL
(SELECT 'count triggers exist' AS check, count(*) = 2 AS ok
FROM pg_trigger WHERE tgname IN ('trg_visit_comments_count', 'trg_visit_comment_likes_count') AND NOT tgisinternal)
UNION ALL
(SELECT 'guard pins comment_count' AS check, count(*) = 1 AS ok
FROM pg_proc WHERE proname = 'guard_cafe_visits_upvote_count' AND prosrc LIKE '%comment_count%')
UNION ALL
(SELECT 'comment_count matches visit_comments' AS check, count(*) = 0 AS ok
FROM public.cafe_visits v
WHERE v.comment_count <> (SELECT count(*) FROM public.visit_comments c WHERE c.visit_id = v.id))
UNION ALL
(SELECT 'reports accept comment' AS check, count(*) = 1 AS ok
FROM pg_constraint
WHERE conrelid = 'public.reports'::regclass AND contype = 'c'
 AND pg_get_constraintdef(oid) LIKE '%target_type%' AND pg_get_constraintdef(oid) LIKE '%comment%');
