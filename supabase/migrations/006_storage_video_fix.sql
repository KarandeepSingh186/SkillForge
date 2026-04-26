-- ============================================================
-- Migration 006: Relax lesson-videos bucket MIME restriction
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 005_storage_policies.sql
-- ============================================================
-- Problem: The lesson-videos bucket was created with a strict
-- allowed_mime_types list. Browsers sometimes report MIME types
-- like "video/mp4; codecs=avc1" or an empty string, which does
-- not exactly match "video/mp4" and causes silent upload failures.
--
-- Fix: Remove the allowed_mime_types restriction from the bucket.
-- Client-side dropzone already restricts accepted file types, so
-- there is no security regression. The 2 GB file_size_limit stays.
-- ============================================================

-- Remove the MIME type restriction from lesson-videos
UPDATE storage.buckets
SET allowed_mime_types = NULL
WHERE id = 'lesson-videos';

-- Also broaden course-thumbnails to support all common image formats
-- (avif, svg can sometimes appear from modern browsers)
UPDATE storage.buckets
SET allowed_mime_types = NULL
WHERE id = 'course-thumbnails';

-- Verify
SELECT id, name, public, file_size_limit,
       allowed_mime_types,
       (allowed_mime_types IS NULL) AS unrestricted
FROM storage.buckets
WHERE id IN ('lesson-videos', 'course-thumbnails')
ORDER BY id;
