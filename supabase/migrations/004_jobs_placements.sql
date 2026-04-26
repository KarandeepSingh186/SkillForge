-- ============================================================
-- Migration 004: Jobs & Placements
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 003_rls_fixes.sql
-- ============================================================
-- Adds two new tables:
--   jobs        — Admin posts job openings based on required skills
--   placements  — Corporate/Admin assigns students to specific jobs
-- ============================================================

-- ============================================================
-- ENUM: placement_status
-- ============================================================
CREATE TYPE placement_status AS ENUM ('pending', 'accepted', 'rejected', 'active', 'completed');
CREATE TYPE job_type AS ENUM ('full-time', 'part-time', 'internship', 'contract', 'freelance');

-- ============================================================
-- TABLE: jobs
-- Admin creates job postings based on required skills
-- ============================================================

CREATE TABLE jobs (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title            TEXT NOT NULL,
  description      TEXT,
  company          TEXT NOT NULL DEFAULT 'SkillForge Placements',
  location         TEXT,
  job_type         job_type NOT NULL DEFAULT 'full-time',
  required_skills  TEXT[] DEFAULT '{}',   -- skill tags required for the job
  min_skill_score  NUMERIC(5,2) DEFAULT 0, -- minimum average score threshold (0-100)
  salary_range     TEXT,                   -- e.g. "₹8L – ₹12L per annum"
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  posted_by        UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER jobs_updated_at
  BEFORE UPDATE ON jobs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_jobs_skills    ON jobs USING GIN(required_skills);
CREATE INDEX idx_jobs_active    ON jobs(is_active);
CREATE INDEX idx_jobs_posted_by ON jobs(posted_by);

-- ============================================================
-- TABLE: placements
-- Corporate/Admin assigns students to specific job openings
-- ============================================================

CREATE TABLE placements (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  job_id       UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  assigned_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status       placement_status NOT NULL DEFAULT 'pending',
  notes        TEXT,               -- optional notes from recruiter
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, job_id)      -- one placement per student per job
);

CREATE TRIGGER placements_updated_at
  BEFORE UPDATE ON placements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_placements_student ON placements(student_id);
CREATE INDEX idx_placements_job     ON placements(job_id);
CREATE INDEX idx_placements_status  ON placements(status);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE jobs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE placements ENABLE ROW LEVEL SECURITY;

-- ── JOBS policies ─────────────────────────────────────────────────────────

-- Anyone authenticated can view active jobs (students browse job board)
CREATE POLICY "Authenticated users can view active jobs"
  ON jobs FOR SELECT
  USING (is_active = TRUE AND auth.uid() IS NOT NULL);

-- Admins can view ALL jobs (including inactive)
CREATE POLICY "Admins can view all jobs"
  ON jobs FOR SELECT
  USING (get_my_role() = 'admin');

-- Only admins can create jobs
CREATE POLICY "Admins can create jobs"
  ON jobs FOR INSERT
  WITH CHECK (get_my_role() = 'admin');

-- Only admins can update jobs
CREATE POLICY "Admins can update jobs"
  ON jobs FOR UPDATE
  USING (get_my_role() = 'admin');

-- Only admins can delete jobs
CREATE POLICY "Admins can delete jobs"
  ON jobs FOR DELETE
  USING (get_my_role() = 'admin');

-- ── PLACEMENTS policies ───────────────────────────────────────────────────

-- Students can view their own placements
CREATE POLICY "Students can view own placements"
  ON placements FOR SELECT
  USING (student_id = auth.uid());

-- Admins and corporate can view all placements
CREATE POLICY "Admins and corporate can view all placements"
  ON placements FOR SELECT
  USING (get_my_role() IN ('admin', 'corporate'));

-- Admins and corporate can create placements (assign students)
CREATE POLICY "Admins and corporate can create placements"
  ON placements FOR INSERT
  WITH CHECK (get_my_role() IN ('admin', 'corporate'));

-- Admins and corporate can update placements (change status, add notes)
CREATE POLICY "Admins and corporate can update placements"
  ON placements FOR UPDATE
  USING (get_my_role() IN ('admin', 'corporate'));

-- Admins can delete placements
CREATE POLICY "Admins can delete placements"
  ON placements FOR DELETE
  USING (get_my_role() = 'admin');

-- ── Verify tables created ─────────────────────────────────────────────────
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('jobs', 'placements');
