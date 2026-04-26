-- ============================================================
-- Seed 005: Sample Job Postings
-- ============================================================
-- Run AFTER: 004_jobs_placements.sql
-- Creates 6 realistic job postings matching the course skill tags
-- so students who complete courses see relevant jobs.
--
-- Idempotent — safe to run multiple times.
-- ============================================================

DO $$
DECLARE
  v_admin_id UUID;
BEGIN

  -- Get the admin user ID
  SELECT id INTO v_admin_id
  FROM profiles
  WHERE role = 'admin'
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE NOTICE '[005] No admin found — jobs will have posted_by = NULL';
  END IF;

  -- ── Job 1: Frontend Developer ──────────────────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000001',
    'Frontend Developer',
    'We are looking for a skilled Frontend Developer with strong React and Next.js experience. You will build responsive, accessible UIs and collaborate closely with the design and backend teams to ship production-grade features.',
    'TechNova Solutions',
    'Bangalore, India (Hybrid)',
    'full-time',
    ARRAY['React', 'Next.js', 'TypeScript'],
    70,
    '₹8L – ₹14L per annum',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  -- ── Job 2: Data Science Intern ────────────────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000002',
    'Data Science Intern',
    'Join our analytics team as a Data Science Intern. You will work on real datasets using Python, Pandas, and basic ML models to derive business insights. Strong Python fundamentals and eagerness to learn are essential.',
    'DataViz Corp',
    'Remote (India)',
    'internship',
    ARRAY['Python', 'Pandas', 'Machine Learning'],
    60,
    '₹15,000 – ₹25,000 per month',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  -- ── Job 3: Full-Stack Engineer ────────────────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000003',
    'Full-Stack Engineer',
    'We are building a next-gen SaaS platform and need a Full-Stack Engineer comfortable with React on the frontend and Supabase/PostgreSQL on the backend. Real-time features, auth, and storage experience is a strong plus.',
    'BuildFast Labs',
    'Pune, India (On-site)',
    'full-time',
    ARRAY['React', 'Supabase', 'PostgreSQL'],
    75,
    '₹12L – ₹20L per annum',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  -- ── Job 4: UI/UX Designer ────────────────────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000004',
    'UI/UX Designer',
    'Design beautiful, accessible, and user-centred digital experiences. You will own the design process from research to high-fidelity Figma prototypes and work alongside engineering to ensure pixel-perfect implementation.',
    'CreativeEdge Studio',
    'Mumbai, India (Hybrid)',
    'full-time',
    ARRAY['Figma', 'Design Systems', 'Accessibility'],
    65,
    '₹6L – ₹11L per annum',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  -- ── Job 5: Cloud/DevOps Engineer ─────────────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000005',
    'Cloud & DevOps Engineer',
    'Help us scale our infrastructure on AWS. You will be responsible for CI/CD pipelines, container orchestration with Kubernetes, and designing resilient cloud architectures. AWS certifications are a plus.',
    'Skyline Cloud Systems',
    'Hyderabad, India (Hybrid)',
    'full-time',
    ARRAY['AWS', 'Docker', 'Kubernetes'],
    80,
    '₹18L – ₹30L per annum',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  -- ── Job 6: React Developer (Contract) ───────────────────
  INSERT INTO jobs (
    id, title, description, company, location, job_type,
    required_skills, min_skill_score, salary_range, is_active, posted_by
  )
  VALUES (
    '11111111-0000-0000-0000-000000000006',
    'React Developer (6-month Contract)',
    'Short-term contract to build out a customer portal using React and TypeScript. Good for freshers and those looking for real-world project experience. Remote-friendly with flexible hours.',
    'Acme Corp',
    'Remote',
    'contract',
    ARRAY['React', 'TypeScript'],
    55,
    '₹3,500 – ₹5,000 per day',
    TRUE,
    v_admin_id
  )
  ON CONFLICT (id) DO UPDATE SET
    title          = EXCLUDED.title,
    description    = EXCLUDED.description,
    required_skills = EXCLUDED.required_skills,
    updated_at     = NOW();

  RAISE NOTICE '[005] ✅ 6 sample job postings upserted.';

END $$;

-- ── Verify ────────────────────────────────────────────────────────────────
SELECT id, title, company, job_type, array_to_string(required_skills, ', ') AS skills, is_active
FROM jobs
ORDER BY created_at;
