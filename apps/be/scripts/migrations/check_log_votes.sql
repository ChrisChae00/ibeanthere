-- PRE-FLIGHT, run BEFORE 028: must return 0, or 028's generated column will abort.
SELECT count(*) AS non_array_photo_urls FROM public.cafe_visits
WHERE photo_urls IS NOT NULL AND jsonb_typeof(photo_urls) <> 'array';

-- Run after 028_log_votes.sql. Read-only. One statement so the SQL editor shows every row; all must be ok = true.
(SELECT 'columns exist' AS check, count(*) = 3 AS ok
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cafe_visits'
 AND column_name IN ('upvote_count', 'has_content', 'photo_urls'))
UNION ALL
(SELECT 'has_content is generated' AS check, count(*) = 1 AND bool_and(is_generated = 'ALWAYS') AS ok
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'cafe_visits' AND column_name = 'has_content')
UNION ALL
(SELECT 'feed index exists' AS check, count(*) = 1 AS ok
FROM pg_indexes WHERE schemaname = 'public' AND indexname = 'idx_cafe_visits_feed')
UNION ALL
(SELECT 'like trigger exists' AS check, count(*) = 1 AS ok
FROM pg_trigger WHERE tgname = 'trg_visit_likes_upvote_count' AND NOT tgisinternal)
UNION ALL
(SELECT 'visit_downvotes table + RLS on' AS check, count(*) = 1 AS ok
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'visit_downvotes' AND c.relrowsecurity)
UNION ALL
(SELECT 'visit_downvotes has no policies' AS check, count(*) = 0 AS ok
FROM pg_policies WHERE schemaname = 'public' AND tablename = 'visit_downvotes')
UNION ALL
(SELECT 'downvote_voter_stats view exists' AS check, count(*) = 1 AS ok
FROM information_schema.views WHERE table_schema = 'public' AND table_name = 'downvote_voter_stats')
UNION ALL
(SELECT 'upvote_count matches visit_likes' AS check, count(*) = 0 AS ok
FROM public.cafe_visits v
WHERE v.upvote_count <> (SELECT count(*) FROM public.visit_likes l WHERE l.visit_id = v.id))
UNION ALL
(SELECT 'anon/authenticated have no downvote privileges' AS check, count(*) = 0 AS ok
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name IN ('visit_downvotes', 'downvote_voter_stats')
 AND grantee IN ('anon', 'authenticated'))
UNION ALL
(SELECT 'anon/authenticated cannot write visit_likes' AS check,
 NOT (has_table_privilege('anon', 'public.visit_likes', 'INSERT')
  OR has_table_privilege('anon', 'public.visit_likes', 'UPDATE')
  OR has_table_privilege('anon', 'public.visit_likes', 'DELETE')
  OR has_table_privilege('authenticated', 'public.visit_likes', 'INSERT')
  OR has_table_privilege('authenticated', 'public.visit_likes', 'UPDATE')
  OR has_table_privilege('authenticated', 'public.visit_likes', 'DELETE')) AS ok)
UNION ALL
(SELECT 'visit_likes write policies gone' AS check, count(*) = 0 AS ok
FROM pg_policies WHERE schemaname = 'public' AND tablename = 'visit_likes'
 AND policyname IN ('Authenticated users can like visits', 'Users can unlike their own likes'))
UNION ALL
(SELECT 'upvote_count guard trigger exists' AS check, count(*) = 1 AS ok
FROM pg_trigger WHERE tgname = 'trg_cafe_visits_guard_upvote_count'
 AND tgrelid = 'public.cafe_visits'::regclass AND NOT tgisinternal);

-- Run as anon in a rolled-back transaction: expect permission denied (error), never rows.
-- BEGIN; SET LOCAL ROLE anon; SELECT count(*) FROM public.visit_downvotes; ROLLBACK;
