-- ============================================================
-- Migration 007: Job Status Column
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 006_storage_video_fix.sql
-- ============================================================
-- Adds a `status` column to the jobs table to replace the
-- simple is_active boolean with a richer state machine:
--   draft     → hidden from students, being prepared
--   pending   → submitted but not yet published (under review)
--   active    → live and visible to all authenticated students
--   completed → job is filled / closed (no longer visible)
-- ============================================================

-- 1. Add the status column with a check constraint
ALTER TABLE jobs
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('draft', 'pending', 'active', 'completed'));

-- 2. Back-fill existing rows based on is_active
UPDATE jobs
  SET status = CASE
    WHEN is_active = TRUE  THEN 'active'
    ELSE                        'draft'
  END;

-- 3. Keep is_active in sync via a trigger so old queries still work
CREATE OR REPLACE FUNCTION sync_job_is_active()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.is_active := (NEW.status = 'active');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS jobs_sync_is_active ON jobs;
CREATE TRIGGER jobs_sync_is_active
  BEFORE INSERT OR UPDATE OF status ON jobs
  FOR EACH ROW EXECUTE FUNCTION sync_job_is_active();

-- 4. Index for fast status filtering
CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);

-- Verify
SELECT id, title, status, is_active FROM jobs LIMIT 5;
