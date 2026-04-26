-- ============================================================
-- Migration 005: Storage Bucket Creation + RLS Policies
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 004_jobs_placements.sql
-- ============================================================
-- Creates storage buckets (idempotent) and adds RLS policies
-- so admins can upload thumbnails & videos, students can view
-- lesson content once enrolled, and students can submit files.
-- ============================================================

-- ── 1. Create Buckets (safe to run on existing projects) ──────────────

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'course-thumbnails',
    'course-thumbnails',
    true,          -- public: anyone can read via public URL
    5242880,       -- 5 MB
    ARRAY['image/jpeg','image/png','image/webp','image/gif']
  ),
  (
    'lesson-videos',
    'lesson-videos',
    false,         -- private: access via signed URLs only
    2147483648,    -- 2 GB
    ARRAY['video/mp4','video/webm','video/quicktime','video/x-msvideo']
  ),
  (
    'submissions',
    'submissions',
    false,
    104857600,     -- 100 MB
    ARRAY['application/pdf','application/zip','application/x-zip-compressed',
          'image/jpeg','image/png','text/plain']
  ),
  (
    'certificates',
    'certificates',
    false,
    5242880,
    ARRAY['application/pdf']
  ),
  (
    'avatars',
    'avatars',
    true,
    2097152,       -- 2 MB
    ARRAY['image/jpeg','image/png','image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  file_size_limit   = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ── 2. course-thumbnails policies ────────────────────────────────────
-- Public bucket: reads handled automatically by Supabase for public buckets.
-- We only need INSERT/UPDATE/DELETE policies for writes (admin only).

DROP POLICY IF EXISTS "Admins can upload thumbnails"  ON storage.objects;
DROP POLICY IF EXISTS "Admins can update thumbnails"  ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete thumbnails"  ON storage.objects;
DROP POLICY IF EXISTS "Public can read thumbnails"    ON storage.objects;

CREATE POLICY "Admins can upload thumbnails"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'course-thumbnails'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Admins can update thumbnails"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'course-thumbnails'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Admins can delete thumbnails"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'course-thumbnails'
    AND public.get_my_role() = 'admin'
  );

-- Public read (redundant for public buckets but explicit is better)
CREATE POLICY "Public can read thumbnails"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'course-thumbnails');

-- ── 3. lesson-videos policies ─────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can upload lesson videos"   ON storage.objects;
DROP POLICY IF EXISTS "Admins can update lesson videos"   ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete lesson videos"   ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view lesson videos" ON storage.objects;

CREATE POLICY "Admins can upload lesson videos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'lesson-videos'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Admins can update lesson videos"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'lesson-videos'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Admins can delete lesson videos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'lesson-videos'
    AND public.get_my_role() = 'admin'
  );

-- Any signed-in user with enrollment can access via signed URL.
-- We keep this broad (authenticated) because signed URL generation is
-- the real access gate — we generate URLs server-side only for enrolled students.
CREATE POLICY "Authenticated users can view lesson videos"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'lesson-videos'
    AND auth.uid() IS NOT NULL
  );

-- ── 4. submissions policies ───────────────────────────────────────────

DROP POLICY IF EXISTS "Students can upload submissions"  ON storage.objects;
DROP POLICY IF EXISTS "Admins can read all submissions"  ON storage.objects;
DROP POLICY IF EXISTS "Students can read own submissions" ON storage.objects;
DROP POLICY IF EXISTS "Admins can delete submissions"    ON storage.objects;

CREATE POLICY "Students can upload submissions"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'submissions'
    AND public.get_my_role() = 'student'
    -- Enforce path: submissions/{student_id}/...
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Students can read own submissions"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'submissions'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can read all submissions"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'submissions'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Admins can delete submissions"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'submissions'
    AND public.get_my_role() = 'admin'
  );

-- ── 5. certificates policies ──────────────────────────────────────────

DROP POLICY IF EXISTS "Admins can upload certificates"   ON storage.objects;
DROP POLICY IF EXISTS "Students can read own certificate" ON storage.objects;
DROP POLICY IF EXISTS "Admins can read all certificates" ON storage.objects;

CREATE POLICY "Admins can upload certificates"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'certificates'
    AND public.get_my_role() = 'admin'
  );

CREATE POLICY "Students can read own certificate"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'certificates'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Admins can read all certificates"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'certificates'
    AND public.get_my_role() = 'admin'
  );

-- ── 6. avatars policies ───────────────────────────────────────────────

DROP POLICY IF EXISTS "Users can upload own avatar"   ON storage.objects;
DROP POLICY IF EXISTS "Users can update own avatar"   ON storage.objects;
DROP POLICY IF EXISTS "Public can read avatars"       ON storage.objects;

CREATE POLICY "Users can upload own avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid() IS NOT NULL
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users can update own avatar"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Public can read avatars"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

-- ── Verify ────────────────────────────────────────────────────────────
SELECT id, name, public, file_size_limit
FROM storage.buckets
WHERE id IN ('course-thumbnails','lesson-videos','submissions','certificates','avatars')
ORDER BY name;
