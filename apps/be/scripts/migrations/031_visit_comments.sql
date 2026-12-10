-- Apply after 030, before deploying the feed comments API. Run check_visit_comments.sql's pre-flight first.
BEGIN;

-- Comments on feed logs. Top-level only: replies, if ever, get a nullable parent_id.
CREATE TABLE IF NOT EXISTS public.visit_comments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 visit_id uuid NOT NULL REFERENCES public.cafe_visits(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 body text NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 500),
 like_count integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);
-- Matches the oldest-first keyset pagination per log.
CREATE INDEX IF NOT EXISTS idx_visit_comments_visit ON public.visit_comments (visit_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.visit_comment_likes (
 user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
 comment_id uuid NOT NULL REFERENCES public.visit_comments(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, comment_id)
);
CREATE INDEX IF NOT EXISTS idx_visit_comment_likes_comment ON public.visit_comment_likes (comment_id);

-- The feed card shows the count without joining visit_comments.
-- Limit: like upvote_count in 028, count changes bump cafe_visits.updated_at via existing triggers.
ALTER TABLE public.cafe_visits ADD COLUMN IF NOT EXISTS comment_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.sync_visit_comment_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  UPDATE public.cafe_visits SET comment_count = comment_count + 1 WHERE id = NEW.visit_id;
 ELSE
  UPDATE public.cafe_visits SET comment_count = greatest(comment_count - 1, 0) WHERE id = OLD.visit_id;
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_visit_comment_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_visit_comments_count ON public.visit_comments;
CREATE TRIGGER trg_visit_comments_count
AFTER INSERT OR DELETE ON public.visit_comments
FOR EACH ROW EXECUTE FUNCTION public.sync_visit_comment_count();

CREATE OR REPLACE FUNCTION public.sync_comment_like_count()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
  UPDATE public.visit_comments SET like_count = like_count + 1 WHERE id = NEW.comment_id;
 ELSE
  UPDATE public.visit_comments SET like_count = greatest(like_count - 1, 0) WHERE id = OLD.comment_id;
 END IF;
 RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_comment_like_count() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_visit_comment_likes_count ON public.visit_comment_likes;
CREATE TRIGGER trg_visit_comment_likes_count
AFTER INSERT OR DELETE ON public.visit_comment_likes
FOR EACH ROW EXECUTE FUNCTION public.sync_comment_like_count();

-- RLS lets users write their own logs, so client roles must not set comment_count either (same guard as upvote_count).
CREATE OR REPLACE FUNCTION public.guard_cafe_visits_upvote_count()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
 IF coalesce(auth.role(), '') IN ('anon', 'authenticated') THEN
  IF TG_OP = 'INSERT' THEN
   NEW.upvote_count := 0;
   NEW.comment_count := 0;
  ELSE
   NEW.upvote_count := OLD.upvote_count;
   NEW.comment_count := OLD.comment_count;
  END IF;
 END IF;
 RETURN NEW;
END;
$$;

-- Comments and their likes are written only by the API (service key), which enforces visibility, blocks and delete rights.
ALTER TABLE public.visit_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_comment_likes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visit_comments FROM anon, authenticated;
REVOKE ALL ON public.visit_comment_likes FROM anon, authenticated;

-- Comments can be reported. Report types reuse review_inappropriate / review_spam, so report_type's CHECK stays.
ALTER TABLE public.reports DROP CONSTRAINT IF EXISTS reports_target_type_check;
ALTER TABLE public.reports ADD CONSTRAINT reports_target_type_check
 CHECK (target_type IN ('user', 'cafe', 'review', 'website', 'comment'));
COMMIT;
