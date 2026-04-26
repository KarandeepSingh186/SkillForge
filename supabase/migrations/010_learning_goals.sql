-- ─────────────────────────────────────────────────────────────
-- 010_learning_goals.sql
-- Add learning_goals column to profiles for course recommendations
-- ─────────────────────────────────────────────────────────────

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS learning_goals TEXT[] DEFAULT '{}';

COMMENT ON COLUMN profiles.learning_goals IS
  'Skills/topics the student wants to learn — used for course recommendations';
