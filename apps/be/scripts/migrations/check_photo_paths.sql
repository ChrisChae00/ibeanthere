-- PRE-FLIGHT, run AFTER 029 and BEFORE scripts/move_cafe_images.py. Read-only.
-- null_owner_with_user_folder files get their owner from the folder during the move;
-- null_owner_other files (e.g. migrated/...) stay ownerless, so account deletion will not remove them.
SELECT count(*) FILTER (WHERE position('/' in o.name) > 0) AS legacy_objects,
 count(*) FILTER (WHERE o.owner_id IS NULL) AS null_owner,
 count(*) FILTER (WHERE o.owner_id IS NULL AND u.id IS NOT NULL) AS null_owner_with_user_folder,
 count(*) FILTER (WHERE o.owner_id IS NULL AND u.id IS NULL) AS null_owner_other
FROM storage.objects o
LEFT JOIN public.users u ON u.id::text = split_part(o.name, '/', 1)
WHERE o.bucket_id = 'cafe-images';

-- Run after 029_photo_paths.sql. Read-only. One statement so the SQL editor shows every row; all must be ok = true.
(SELECT 'insert policy has no folder rule' AS check, count(*) = 1 AS ok
FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
 AND policyname = 'Users can upload cafe images' AND cmd = 'INSERT'
 AND with_check NOT LIKE '%foldername%')
UNION ALL
(SELECT 'update policy checks owner_id' AS check, count(*) = 1 AS ok
FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
 AND policyname = 'Users can update own cafe images' AND cmd = 'UPDATE'
 AND qual LIKE '%owner_id%' AND with_check LIKE '%owner_id%'
 AND qual NOT LIKE '%foldername%' AND with_check NOT LIKE '%foldername%')
UNION ALL
(SELECT 'delete policy checks owner_id' AS check, count(*) = 1 AS ok
FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
 AND policyname = 'Users can delete own cafe images' AND cmd = 'DELETE'
 AND qual LIKE '%owner_id%' AND qual NOT LIKE '%foldername%')
UNION ALL
(SELECT 'public read policy kept' AS check, count(*) = 1 AS ok
FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects'
 AND policyname = 'Public read for cafe images' AND cmd = 'SELECT')
UNION ALL
(SELECT 'functions exist' AS check, count(*) = 3 AS ok
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('detach_cafe_images', 'cafe_images_to_move', 'set_cafe_image_owner'))
UNION ALL
(SELECT 'functions not executable by anon/authenticated' AS check,
 NOT (has_function_privilege('anon', 'public.detach_cafe_images(uuid)', 'EXECUTE')
  OR has_function_privilege('authenticated', 'public.detach_cafe_images(uuid)', 'EXECUTE')
  OR has_function_privilege('anon', 'public.cafe_images_to_move()', 'EXECUTE')
  OR has_function_privilege('authenticated', 'public.cafe_images_to_move()', 'EXECUTE')
  OR has_function_privilege('anon', 'public.set_cafe_image_owner(text, text)', 'EXECUTE')
  OR has_function_privilege('authenticated', 'public.set_cafe_image_owner(text, text)', 'EXECUTE')) AS ok)
UNION ALL
(SELECT 'service_role can execute functions' AS check,
 has_function_privilege('service_role', 'public.detach_cafe_images(uuid)', 'EXECUTE')
 AND has_function_privilege('service_role', 'public.cafe_images_to_move()', 'EXECUTE')
 AND has_function_privilege('service_role', 'public.set_cafe_image_owner(text, text)', 'EXECUTE') AS ok);

-- POST-MOVE, run after the move script's --apply. Every count must be 0.
-- SELECT
--  (SELECT count(*) FROM storage.objects WHERE bucket_id = 'cafe-images' AND position('/' in name) > 0) AS legacy_objects,
--  (SELECT count(*) FROM public.cafe_visits WHERE photo_urls::text ~ '/cafe-images/[^"?]*/') AS visits_with_folder_urls,
--  (SELECT count(*) FROM public.cafes WHERE main_image ~ '/cafe-images/[^?]*/') AS cafes_with_folder_urls;
