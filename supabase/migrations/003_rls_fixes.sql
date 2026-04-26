-- ============================================================
-- Migration 003: RLS Policy Fixes
-- Run this in Supabase Dashboard → SQL Editor → New Query
-- ============================================================
-- Fixes:
--   1. lesson_progress — add missing INSERT, UPDATE, SELECT policies
--   2. enrollments    — allow corporate users to read all enrollments
--   3. lesson_progress — allow admin to manage all progress rows
-- ============================================================

-- ── LESSON_PROGRESS policies ───────────────────────────────────────────

-- Students can read their own lesson progress
CREATE POLICY "Students can view own lesson progress"
  ON lesson_progress FOR SELECT
  USING (student_id = auth.uid());

-- Admins and corporate can view all lesson progress
CREATE POLICY "Admins and corporate can view all lesson progress"
  ON lesson_progress FOR SELECT
  USING (get_my_role() IN ('admin', 'corporate'));

-- Students can insert their own lesson progress
CREATE POLICY "Students can insert own lesson progress"
  ON lesson_progress FOR INSERT
  WITH CHECK (student_id = auth.uid());

-- Students can update their own lesson progress
CREATE POLICY "Students can update own lesson progress"
  ON lesson_progress FOR UPDATE
  USING (student_id = auth.uid());

-- Admins can manage all lesson progress
CREATE POLICY "Admins can manage all lesson progress"
  ON lesson_progress FOR ALL
  USING (get_my_role() = 'admin');

-- ── ENROLLMENTS: Corporate access ─────────────────────────────────────

-- Corporate users need to see enrollment counts to show student progress
CREATE POLICY "Corporate can view all enrollments"
  ON enrollments FOR SELECT
  USING (get_my_role() = 'corporate');

-- Admins can also update enrollments (for progress/completion updates)
CREATE POLICY "Admins can update enrollments"
  ON enrollments FOR UPDATE
  USING (get_my_role() = 'admin');

-- Students can update their own enrollment progress (needed for server action)
CREATE POLICY "Students can update own enrollments"
  ON enrollments FOR UPDATE
  USING (student_id = auth.uid());

-- ── CERTIFICATIONS: Students can insert their own ────────────────────
-- (issued automatically when course is complete)
CREATE POLICY "Students can insert own certifications"
  ON certifications FOR INSERT
  WITH CHECK (student_id = auth.uid());

-- ── SKILL_SCORES: Students can upsert their own ──────────────────────
CREATE POLICY "Students can insert own skill scores"
  ON skill_scores FOR INSERT
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own skill scores"
  ON skill_scores FOR UPDATE
  USING (student_id = auth.uid());

-- ── PROFILES: Admins can update any profile (for role changes) ────────
-- (already handled by the service-role client in changeUserRole action,
--  but adding a policy as well for direct DB calls)
CREATE POLICY "Admins can update all profiles"
  ON profiles FOR UPDATE
  USING (get_my_role() = 'admin');

-- ── LESSONS: Corporate can view all published lessons ─────────────────
CREATE POLICY "Corporate can view published lessons"
  ON lessons FOR SELECT
  USING (
    get_my_role() = 'corporate'
    AND EXISTS (
      SELECT 1 FROM courses c
      WHERE c.id = lessons.course_id AND c.is_published = TRUE
    )
  );
