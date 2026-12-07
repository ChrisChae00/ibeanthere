\set ON_ERROR_STOP 1
-- ONLY an empty disposable database: psql -f tests/sql_photo_paths_policies.sql
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE TABLE public.users(id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE);
CREATE TABLE public.cafes(id int PRIMARY KEY, main_image text);
-- owner (uuid) mirrors the real table so a name clash with function parameters would show up here.
CREATE TABLE storage.objects(bucket_id text, name text, owner uuid, owner_id text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$ SELECT (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
-- The four original policies from create_cafe_images_bucket.sql, so 029 is tested replacing them.
CREATE POLICY "Users can upload cafe images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'cafe-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can update own cafe images" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'cafe-images' AND auth.uid()::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'cafe-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users can delete own cafe images" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'cafe-images' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Public read for cafe images" ON storage.objects FOR SELECT TO public
USING (bucket_id = 'cafe-images');
\ir ../scripts/migrations/029_photo_paths.sql
\ir ../scripts/migrations/029_photo_paths.sql
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
INSERT INTO public.users SELECT id FROM auth.users;
INSERT INTO storage.objects(bucket_id, name, owner_id) VALUES
 ('cafe-images', 'r1.jpg', '00000000-0000-0000-0000-000000000001'),
 ('cafe-images', 'r2.jpg', '00000000-0000-0000-0000-000000000002'),
 ('avatars', 'r3.jpg', '00000000-0000-0000-0000-000000000001'),
 ('cafe-images', '00000000-0000-0000-0000-000000000001/a.jpg', NULL),
 ('cafe-images', '00000000-0000-0000-0000-000000000002/b.jpg', '00000000-0000-0000-0000-000000000002'),
 ('cafe-images', 'migrated/00000000-0000-0000-0000-000000000001/c.png', NULL),
 ('cafe-images', '99999999-0000-0000-0000-000000000009/d.jpg', NULL);
INSERT INTO public.cafes VALUES
 (1, 'https://x.supabase.co/storage/v1/object/public/cafe-images/r1.jpg'),
 (2, 'https://x.supabase.co/storage/v1/object/public/cafe-images/r1.jpg?'),
 (3, 'https://x.supabase.co/storage/v1/object/public/cafe-images/r2.jpg'),
 (4, 'https://x.supabase.co/storage/v1/object/public/avatars/r3.jpg'),
 (5, NULL);
SELECT public.detach_cafe_images('00000000-0000-0000-0000-000000000001');
DO $$ BEGIN
 ASSERT (SELECT array_agg(id ORDER BY id) FROM public.cafes WHERE main_image IS NULL) = ARRAY[1, 2, 5];
 ASSERT (SELECT count(*) FROM public.cafe_images_to_move()) = 4;
 ASSERT (SELECT new_owner FROM public.cafe_images_to_move() WHERE name LIKE '00000000-0000-0000-0000-000000000001/%') = '00000000-0000-0000-0000-000000000001';
 ASSERT (SELECT new_owner FROM public.cafe_images_to_move() WHERE name LIKE '00000000-0000-0000-0000-000000000002/%') = '00000000-0000-0000-0000-000000000002';
 ASSERT (SELECT new_owner IS NULL FROM public.cafe_images_to_move() WHERE name LIKE 'migrated/%');
 ASSERT (SELECT new_owner IS NULL FROM public.cafe_images_to_move() WHERE name LIKE '99999999%'); -- not a user
END $$;
SELECT public.set_cafe_image_owner('r2.jpg', '00000000-0000-0000-0000-000000000001');
DO $$ BEGIN
 ASSERT (SELECT owner_id FROM storage.objects WHERE name = 'r2.jpg') = '00000000-0000-0000-0000-000000000001';
 ASSERT public.set_cafe_image_owner('r2.jpg', '00000000-0000-0000-0000-000000000001'); -- true: copy exists
 ASSERT public.set_cafe_image_owner('missing.jpg', NULL) IS NULL; -- the script reads this as no copy
 ASSERT (SELECT owner_id FROM storage.objects WHERE name = 'r3.jpg') = '00000000-0000-0000-0000-000000000001';
 ASSERT NOT has_function_privilege('authenticated', 'public.detach_cafe_images(uuid)', 'EXECUTE');
 ASSERT NOT has_function_privilege('anon', 'public.set_cafe_image_owner(text, text)', 'EXECUTE');
 ASSERT has_function_privilege('service_role', 'public.cafe_images_to_move()', 'EXECUTE');
END $$;
-- Storage policies: any path on insert, owner_id only for update/delete.
GRANT USAGE ON SCHEMA storage, auth TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
SET ROLE authenticated;
INSERT INTO storage.objects(bucket_id, name, owner_id) VALUES ('cafe-images', 'root.jpg', auth.uid()::text);
DELETE FROM storage.objects WHERE name = '00000000-0000-0000-0000-000000000002/b.jpg';
DELETE FROM storage.objects WHERE name = 'r1.jpg'; -- someone else's: silently filtered
UPDATE storage.objects SET name = 'stolen.jpg' WHERE name = 'r2.jpg'; -- now owned by user 1
RESET ROLE;
DO $$ BEGIN
 ASSERT EXISTS (SELECT 1 FROM storage.objects WHERE name = 'root.jpg');
 ASSERT NOT EXISTS (SELECT 1 FROM storage.objects WHERE name LIKE '%/b.jpg');
 ASSERT EXISTS (SELECT 1 FROM storage.objects WHERE name = 'r1.jpg');
 ASSERT EXISTS (SELECT 1 FROM storage.objects WHERE name = 'r2.jpg');
END $$;
-- Read-only check script: any row with ok false (or null) fails this run.
\pset format unaligned
\pset tuples_only on
\set checks_out `mktemp`
\o :checks_out
\ir ../scripts/migrations/check_photo_paths.sql
\o
\pset format aligned
\pset tuples_only off
\set false_rows `grep -E '[|]f?$' :checks_out; rm -f :checks_out`
SELECT :'false_rows' = '' AS checks_ok \gset
\if :checks_ok
\echo 'Photo path SQL checks passed'
\else
\echo 'Check rows not ok:' :'false_rows'
DO $$ BEGIN RAISE EXCEPTION 'check script rows not ok'; END $$;
\endif
