\set ON_ERROR_STOP 1
-- ONLY an empty disposable database: psql -f tests/sql_log_votes_policies.sql
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role' $$;
GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
CREATE TABLE public.users(id uuid PRIMARY KEY);
CREATE TABLE public.cafe_visits(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid REFERENCES public.users,
 photo_urls jsonb,
 comment text,
 is_public boolean NOT NULL DEFAULT true,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.visit_likes(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.users,
 visit_id uuid NOT NULL REFERENCES public.cafe_visits ON DELETE CASCADE,
 UNIQUE (user_id, visit_id)
);
-- The two original like policies, so 028 is tested dropping them.
ALTER TABLE public.visit_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can like visits" ON public.visit_likes FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Users can unlike their own likes" ON public.visit_likes FOR DELETE TO authenticated USING (true);
-- Supabase's default grants, so the migrations' revokes are what keep client roles out.
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
\ir ../scripts/migrations/028_log_votes.sql
\ir ../scripts/migrations/030_downvote_stats.sql
\ir ../scripts/migrations/030_downvote_stats.sql
INSERT INTO public.users VALUES
 ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002'), ('00000000-0000-0000-0000-000000000003');
INSERT INTO public.cafe_visits(id, user_id, photo_urls, comment) VALUES
 ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '[]', '  '),
 ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '["https://x/p.jpg"]', NULL),
 ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', NULL, 'nice'),
 ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', '[]', NULL);
DO $$ BEGIN
 ASSERT (SELECT array_agg(id::text ORDER BY id) FROM public.cafe_visits WHERE has_content)
  = ARRAY['10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000003'];
END $$;

-- Like count follows inserts and deletes, and never goes below 0.
INSERT INTO public.visit_likes(user_id, visit_id) VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002');
DO $$ BEGIN ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000002') = 1; END $$;
DELETE FROM public.visit_likes;
DO $$ BEGIN ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000002') = 0; END $$;
INSERT INTO public.visit_likes(user_id, visit_id) VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002');
UPDATE public.cafe_visits SET upvote_count = 0 WHERE id = '10000000-0000-0000-0000-000000000002'; -- drifted low
DELETE FROM public.visit_likes;
DO $$ BEGIN ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000002') = 0; END $$;

-- Client roles cannot set upvote_count; service_role can.
SELECT set_config('request.jwt.claims', '{"role": "authenticated"}', false);
SET ROLE authenticated;
UPDATE public.cafe_visits SET upvote_count = 99 WHERE id = '10000000-0000-0000-0000-000000000003';
INSERT INTO public.cafe_visits(id, user_id, comment, upvote_count) VALUES
 ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'new', 50);
RESET ROLE;
DO $$ BEGIN
 ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000003') = 0;
 ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000005') = 0;
END $$;
SELECT set_config('request.jwt.claims', '{"role": "service_role"}', false);
SET ROLE service_role;
UPDATE public.cafe_visits SET upvote_count = 7 WHERE id = '10000000-0000-0000-0000-000000000003';
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT upvote_count FROM public.cafe_visits WHERE id = '10000000-0000-0000-0000-000000000003') = 7; END $$;
SELECT set_config('request.jwt.claims', '', false);
UPDATE public.cafe_visits SET upvote_count = 0 WHERE id = '10000000-0000-0000-0000-000000000003'; -- back in step for the check script

-- Downvote CHECKs.
DO $$ BEGIN
 BEGIN
  INSERT INTO public.visit_downvotes(user_id, visit_id, reason, comment)
  VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'other', '   ');
  RAISE EXCEPTION 'other with a blank comment was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO public.visit_downvotes(user_id, visit_id, reason, comment)
  VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'low_effort', repeat('x', 501));
  RAISE EXCEPTION 'a 501-char comment was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
 BEGIN
  INSERT INTO public.visit_downvotes(user_id, visit_id, reason)
  VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'spam');
  RAISE EXCEPTION 'an unknown reason was accepted';
 EXCEPTION WHEN check_violation THEN NULL;
 END;
END $$;

-- Client roles can neither read downvote data nor write likes.
DO $$
DECLARE r text; stmt text;
BEGIN
 FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
  EXECUTE format('SET LOCAL ROLE %I', r);
  FOREACH stmt IN ARRAY ARRAY[
   'SELECT 1 FROM public.visit_downvotes',
   'SELECT 1 FROM public.downvote_voter_stats',
   $s$INSERT INTO public.visit_likes(user_id, visit_id) VALUES ('00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002')$s$
  ] LOOP
   BEGIN
    EXECUTE stmt;
    RAISE EXCEPTION '% could run: %', r, stmt;
   EXCEPTION WHEN insufficient_privilege THEN NULL;
   END;
  END LOOP;
  EXECUTE 'RESET ROLE';
 END LOOP;
END $$;

-- Stats: active skips retracted rows; last_30d counts a recent re-downvote of an old row, not an old untouched one or a retracted one.
INSERT INTO public.visit_downvotes(user_id, visit_id, reason, created_at, updated_at, retracted_at) VALUES
 ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001', 'low_effort', now(), now(), now()),
 ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'low_effort', now(), now(), NULL),
 ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000003', 'inaccurate', now() - interval '60 days', now(), NULL),
 ('00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000004', 'off_topic', now() - interval '60 days', now() - interval '60 days', NULL);
DO $$ BEGIN
 ASSERT (SELECT (total, active, last_30d) = (4::bigint, 3::bigint, 2::bigint) FROM public.downvote_voter_stats
  WHERE voter_id = '00000000-0000-0000-0000-000000000003');
END $$;

-- Read-only check scripts: any row with ok false (or null) fails this run.
\pset format unaligned
\pset tuples_only on
\set checks_out `mktemp`
\o :checks_out
\ir ../scripts/migrations/check_log_votes.sql
\ir ../scripts/migrations/check_downvote_stats.sql
\o
\pset format aligned
\pset tuples_only off
\set false_rows `grep -E '[|]f?$' :checks_out; rm -f :checks_out`
SELECT :'false_rows' = '' AS checks_ok \gset
\if :checks_ok
\echo 'Log vote SQL checks passed'
\else
\echo 'Check rows not ok:' :'false_rows'
DO $$ BEGIN RAISE EXCEPTION 'check script rows not ok'; END $$;
\endif
