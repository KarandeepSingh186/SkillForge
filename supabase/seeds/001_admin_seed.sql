-- ============================================================
-- Seed 001: Default Admin User
-- ============================================================
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 001_initial_schema.sql
--
-- Creates the first admin account:
--   Email   : ks.karandeepsingh321@gmail.com
--   Password: SkillForge@123456
--
-- ⚠️  IMPORTANT NOTE ON DIRECT SQL INSERTS:
-- When auth users are created via direct SQL (not the Auth API),
-- the handle_new_user() trigger may not fire reliably on all
-- Supabase project configurations.
-- This seed therefore EXPLICITLY UPSERTS the profiles row rather
-- than relying on the trigger.  This is the only safe pattern.
--
-- Idempotent — safe to run multiple times.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
  v_user_id UUID;
BEGIN

  -- ── Step 1: create auth user if missing ───────────────────────────
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'ks.karandeepsingh321@gmail.com';

  IF v_user_id IS NULL THEN
    v_user_id := gen_random_uuid();

    INSERT INTO auth.users (
      id,
      instance_id,
      email,
      encrypted_password,
      email_confirmed_at,   -- skip email confirmation for dev seeded accounts
      raw_app_meta_data,
      raw_user_meta_data,
      is_super_admin,
      role,
      aud,
      created_at,
      updated_at,
      confirmation_token,   -- required by some Supabase versions
      recovery_token
    ) VALUES (
      v_user_id,
      '00000000-0000-0000-0000-000000000000',
      'ks.karandeepsingh321@gmail.com',
      crypt('SkillForge@123456', gen_salt('bf')),
      NOW(),
      '{"provider":"email","providers":["email"]}',
      '{"full_name":"Karandeep Singh","role":"admin"}',
      FALSE,
      'authenticated',
      'authenticated',
      NOW(),
      NOW(),
      '',
      ''
    );

    RAISE NOTICE '[001] Auth user created: % (%)', 'ks.karandeepsingh321@gmail.com', v_user_id;
  ELSE
    RAISE NOTICE '[001] Auth user already exists: % (%)', 'ks.karandeepsingh321@gmail.com', v_user_id;
  END IF;

  -- ── Step 2: UPSERT the profiles row ───────────────────────────────
  -- DO NOT rely on the trigger.  Always explicitly manage the profile.
  -- ON CONFLICT (id) covers: row missing, role=student, or role=admin.
  INSERT INTO profiles (
    id,
    email,
    full_name,
    role,
    created_at,
    updated_at
  )
  VALUES (
    v_user_id,
    'ks.karandeepsingh321@gmail.com',
    'Karandeep Singh',
    'admin',
    NOW(),
    NOW()
  )
  ON CONFLICT (id) DO UPDATE
    SET
      role       = 'admin',      -- force-correct — this is the whole point
      email      = 'ks.karandeepsingh321@gmail.com',
      full_name  = CASE
                     WHEN profiles.full_name = '' OR profiles.full_name IS NULL
                     THEN 'Karandeep Singh'
                     ELSE profiles.full_name
                   END,
      updated_at = NOW();

  RAISE NOTICE '[001] Profile UPSERTED with role=admin for user %', v_user_id;

  -- ── Step 3: sync auth metadata ────────────────────────────────────
  UPDATE auth.users
  SET
    raw_user_meta_data = '{"full_name":"Karandeep Singh","role":"admin"}',
    email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
    updated_at         = NOW()
  WHERE id = v_user_id;

  -- ── Step 4: create auth.identities row ────────────────────────────
  -- Required by Supabase GoTrue for email/password login.
  -- Direct SQL inserts into auth.users bypass GoTrue's normal signup
  -- flow, so the identity row must be created manually.
  INSERT INTO auth.identities (
    id,
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    gen_random_uuid(),
    v_user_id::text,
    v_user_id,
    jsonb_build_object(
      'sub',            v_user_id::text,
      'email',          'ks.karandeepsingh321@gmail.com',
      'email_verified', TRUE,
      'phone_verified', FALSE
    ),
    'email',
    NOW(),
    NOW(),
    NOW()
  )
  ON CONFLICT (provider_id, provider) DO NOTHING;

  RAISE NOTICE '[001] ✅ Admin user ready. Email: ks.karandeepsingh321@gmail.com';

END $$;

-- ── Quick verification ────────────────────────────────────────────────
SELECT
  u.id,
  u.email,
  u.email_confirmed_at IS NOT NULL        AS email_confirmed,
  u.raw_user_meta_data->>'role'           AS meta_role,
  p.role                                  AS profile_role,
  p.full_name,
  COUNT(i.id) > 0                         AS has_identity
FROM auth.users u
JOIN profiles   p ON p.id = u.id
LEFT JOIN auth.identities i ON i.user_id = u.id AND i.provider = 'email'
WHERE u.email = 'ks.karandeepsingh321@gmail.com'
GROUP BY u.id, u.email, u.email_confirmed_at, u.raw_user_meta_data, p.role, p.full_name;
