-- ============================================================
-- Client Handover: Change Admin Email & Password
-- ============================================================
-- Run each block independently in Supabase → SQL Editor.
-- Replace the placeholder values before running.
-- ============================================================

-- ── 1. Change email address ───────────────────────────────
-- Replace 'new-admin@clientdomain.com' with the client's email.

UPDATE auth.users
SET
  email      = 'new-admin@clientdomain.com',
  updated_at = NOW()
WHERE email = 'ks.karandeepsingh321@gmail.com';

UPDATE profiles
SET
  email      = 'new-admin@clientdomain.com',
  updated_at = NOW()
WHERE email = 'ks.karandeepsingh321@gmail.com';


-- ── 2. Change password ────────────────────────────────────
-- Replace 'YourNewStrongPassword123!' with the client's password.
-- Must be run after the email change if you changed the email above.

UPDATE auth.users
SET
  encrypted_password = crypt('YourNewStrongPassword123!', gen_salt('bf')),
  updated_at         = NOW()
WHERE email = 'new-admin@clientdomain.com';


-- ── 3. Verify the update ─────────────────────────────────

SELECT
  u.id,
  u.email,
  u.email_confirmed_at,
  p.full_name,
  p.role
FROM auth.users u
JOIN profiles p ON p.id = u.id
WHERE u.email = 'new-admin@clientdomain.com';
