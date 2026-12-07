-- Apply after 028. Safe to re-run.
BEGIN;

-- A re-downvote after a retract keeps created_at but bumps updated_at, so last_30d counts active rows by updated_at.
-- Retracted rows stay out: a retract also bumps updated_at and must not count as recent activity.
CREATE OR REPLACE VIEW public.downvote_voter_stats WITH (security_invoker = true) AS
SELECT user_id AS voter_id,
 count(*) AS total,
 count(*) FILTER (WHERE retracted_at IS NULL) AS active,
 count(*) FILTER (WHERE retracted_at IS NULL AND updated_at >= now() - interval '30 days') AS last_30d,
 max(updated_at) AS last_at
FROM public.visit_downvotes
GROUP BY user_id;
REVOKE ALL ON public.downvote_voter_stats FROM anon, authenticated;
COMMIT;
