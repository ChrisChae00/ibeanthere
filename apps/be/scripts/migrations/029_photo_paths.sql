-- Apply after 028, BEFORE deploying the random-path photo upload and before running scripts/move_cafe_images.py.
-- Safe to re-run.
BEGIN;

-- New uploads use random bucket-root names, so the user-folder rule would reject them.
-- Storage stamps owner_id from the uploader's JWT, which is what update/delete now check.
DROP POLICY IF EXISTS "Users can upload cafe images" ON storage.objects;
CREATE POLICY "Users can upload cafe images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'cafe-images');

DROP POLICY IF EXISTS "Users can update own cafe images" ON storage.objects;
CREATE POLICY "Users can update own cafe images"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'cafe-images' AND owner_id = auth.uid()::text)
WITH CHECK (bucket_id = 'cafe-images' AND owner_id = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete own cafe images" ON storage.objects;
CREATE POLICY "Users can delete own cafe images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'cafe-images' AND owner_id = auth.uid()::text);

-- Random paths carry no user id, so the 024 trigger's LIKE rule cannot find a deleted user's
-- cover photos. The API calls this before removing files, while owner_id is still readable.
CREATE OR REPLACE FUNCTION public.detach_cafe_images(target uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
 UPDATE public.cafes c SET main_image = NULL
 FROM storage.objects o
 WHERE o.bucket_id = 'cafe-images' AND o.owner_id = target::text
   AND split_part(split_part(c.main_image, '/object/public/cafe-images/', 2), '?', 1) = o.name;
$$;
REVOKE ALL ON FUNCTION public.detach_cafe_images(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.detach_cafe_images(uuid) TO service_role;

-- The move script needs each legacy object's owner, which the Storage list API does not return.
-- new_owner falls back to the first folder when it names an existing user, so files uploaded
-- with the service key still belong to that user after the move.
CREATE OR REPLACE FUNCTION public.cafe_images_to_move()
RETURNS TABLE(name text, owner_id text, new_owner text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT o.name, o.owner_id, coalesce(o.owner_id, u.id::text)
 FROM storage.objects o
 LEFT JOIN public.users u ON u.id::text = split_part(o.name, '/', 1)
 WHERE o.bucket_id = 'cafe-images' AND position('/' in o.name) > 0
 ORDER BY o.name;
$$;
REVOKE ALL ON FUNCTION public.cafe_images_to_move() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cafe_images_to_move() TO service_role;

-- A service-key copy may not carry owner_id, and account deletion depends on it once the
-- folder is gone. The move script restores it on the copy; true means the copy exists.
CREATE OR REPLACE FUNCTION public.set_cafe_image_owner(object_name text, new_owner text) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
 UPDATE storage.objects SET owner_id = new_owner
 WHERE bucket_id = 'cafe-images' AND name = object_name
 RETURNING true;
$$;
REVOKE ALL ON FUNCTION public.set_cafe_image_owner(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_cafe_image_owner(text, text) TO service_role;
COMMIT;
