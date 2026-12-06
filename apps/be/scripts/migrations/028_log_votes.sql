-- Apply after 027, before deploying the Users Feed (community) API.
BEGIN;

-- Public like count lives on the log so the feed can sort by it without joining visit_likes.
ALTER TABLE public.cafe_visits ADD COLUMN IF NOT EXISTS upvote_count integer NOT NULL DEFAULT 0;

-- Keep the count in step with every like insert and delete (including cascades).
-- Limit: votes bump cafe_visits.updated_at via existing triggers, so do not read updated_at as "last edited" without excluding upvote_count changes.
CREATE OR REPLACE FUNCTION public.sync_visit_upvote_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  UPDATE public.cafe_visits SET upvote_count = upvote_count + 1 WHERE id = NEW.visit_id;
 ELSE
  UPDATE public.cafe_visits SET upvote_count = greatest(upvote_count - 1, 0) WHERE id = OLD.visit_id;
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_visit_upvote_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_visit_likes_upvote_count ON public.visit_likes;
CREATE TRIGGER trg_visit_likes_upvote_count
AFTER INSERT OR DELETE ON public.visit_likes
FOR EACH ROW EXECUTE FUNCTION public.sync_visit_upvote_count();

-- Clients hold the anon key; likes must only be written by the API (service key), which enforces own-log and visibility rules.
DROP POLICY IF EXISTS "Authenticated users can like visits" ON public.visit_likes;
DROP POLICY IF EXISTS "Users can unlike their own likes" ON public.visit_likes;
REVOKE INSERT, UPDATE, DELETE ON public.visit_likes FROM anon, authenticated;

-- RLS lets users write their own logs, so stop client roles from setting upvote_count directly (service_role and SQL editor are unaffected).
CREATE OR REPLACE FUNCTION public.guard_cafe_visits_upvote_count()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF coalesce(auth.role(), '') IN ('anon', 'authenticated') THEN
  IF TG_OP = 'INSERT' THEN NEW.upvote_count := 0; ELSE NEW.upvote_count := OLD.upvote_count; END IF;
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_cafe_visits_upvote_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_cafe_visits_guard_upvote_count ON public.cafe_visits;
CREATE TRIGGER trg_cafe_visits_guard_upvote_count
BEFORE INSERT OR UPDATE ON public.cafe_visits
FOR EACH ROW EXECUTE FUNCTION public.guard_cafe_visits_upvote_count();

-- Existing likes predate the trigger; recompute so counts start correct (safe to re-run).
UPDATE public.cafe_visits v SET upvote_count = c.n
FROM (SELECT visit_id, count(*) AS n FROM public.visit_likes GROUP BY visit_id) c
WHERE v.id = c.visit_id AND v.upvote_count <> c.n;
UPDATE public.cafe_visits v SET upvote_count = 0
WHERE v.upvote_count <> 0 AND NOT EXISTS (SELECT 1 FROM public.visit_likes l WHERE l.visit_id = v.id);

-- The feed only shows logs with a photo or a comment; a stored flag keeps that filter indexable.
ALTER TABLE public.cafe_visits ADD COLUMN IF NOT EXISTS has_content boolean
GENERATED ALWAYS AS (
 jsonb_array_length(coalesce(photo_urls, '[]'::jsonb)) > 0 OR length(btrim(coalesce(comment, ''))) > 0
) STORED;

-- Partial index matches the feed's newest-first keyset pagination.
CREATE INDEX IF NOT EXISTS idx_cafe_visits_feed ON public.cafe_visits (created_at DESC, id DESC)
WHERE is_public AND has_content;

-- Downvotes carry a required reason and are never deleted, only retracted, to track serial downvoters.
CREATE TABLE IF NOT EXISTS public.visit_downvotes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 visit_id uuid NOT NULL REFERENCES public.cafe_visits(id) ON DELETE CASCADE,
 reason text NOT NULL CHECK (reason IN ('low_effort', 'inaccurate', 'off_topic', 'other')),
 comment text CHECK (length(comment) <= 500),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 retracted_at timestamptz,
 UNIQUE (user_id, visit_id),
 CONSTRAINT visit_downvotes_other_needs_comment CHECK (reason <> 'other' OR length(btrim(coalesce(comment, ''))) > 0)
);
CREATE INDEX IF NOT EXISTS idx_visit_downvotes_visit ON public.visit_downvotes (visit_id);

-- Downvote data is admin-only: RLS on with no policies, and no direct grants for client roles.
ALTER TABLE public.visit_downvotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visit_downvotes FROM anon, authenticated;

-- Per-voter totals for spotting downvote abuse; invoker rights so the table's RLS still applies.
CREATE OR REPLACE VIEW public.downvote_voter_stats WITH (security_invoker = true) AS
SELECT user_id AS voter_id,
 count(*) AS total,
 count(*) FILTER (WHERE retracted_at IS NULL) AS active,
 count(*) FILTER (WHERE created_at >= now() - interval '30 days') AS last_30d,
 max(updated_at) AS last_at
FROM public.visit_downvotes
GROUP BY user_id;
REVOKE ALL ON public.downvote_voter_stats FROM anon, authenticated;
COMMIT;
