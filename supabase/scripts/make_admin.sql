-- ============================================================
-- Promote a user to Admin role
-- ============================================================
-- Run this in your Supabase project → SQL Editor → New Query
--
-- Step 1: Find the user's profile to confirm the email:
SELECT id, email, role, full_name FROM profiles WHERE email = 'your@email.com';
--
-- Step 2: Promote them to admin (replace the email below):
UPDATE profiles
SET role = 'admin'
WHERE email = 'your@email.com';
--
-- Step 3: Verify the change:
SELECT id, email, role, full_name FROM profiles WHERE email = 'your@email.com';
-- ============================================================
-- The user will be redirected to /admin the next time they
-- log in (or after a page refresh if already logged in).
-- ============================================================
