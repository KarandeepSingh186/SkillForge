-- ============================================================
-- Migration 002: Add notification_prefs column to profiles
-- Run in Supabase SQL Editor after 001_initial_schema.sql
-- ============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS notification_prefs JSONB NOT NULL DEFAULT '{
    "assignment_reviewed": true,
    "new_course_available": true,
    "certificate_issued": true,
    "weekly_digest": false,
    "marketing_emails": false
  }'::jsonb;
