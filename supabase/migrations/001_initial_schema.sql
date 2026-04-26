-- ============================================================
-- SkillForge LMS & Talent Portal — Initial Schema Migration
-- Run against your Supabase project via the SQL editor or CLI:
--   supabase db push
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- for fuzzy text search on skills

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE user_role AS ENUM ('student', 'admin', 'corporate');
CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'rejected');
CREATE TYPE lesson_type AS ENUM ('video', 'article', 'quiz', 'assignment');
CREATE TYPE course_level AS ENUM ('beginner', 'intermediate', 'advanced');

-- ============================================================
-- TABLE: profiles
-- Extends Supabase auth.users — one row per authenticated user
-- ============================================================

CREATE TABLE profiles (
  id           UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role         user_role NOT NULL DEFAULT 'student',
  full_name    TEXT NOT NULL DEFAULT '',
  email        TEXT UNIQUE,
  avatar_url   TEXT,
  bio          TEXT,
  skills       TEXT[]    DEFAULT '{}',          -- array of skill tags e.g. ['React','Python']
  location     TEXT,
  company      TEXT,                             -- for corporate users
  linkedin_url TEXT,
  github_url   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'student')::public.user_role
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- TABLE: courses
-- ============================================================

CREATE TABLE courses (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title           TEXT NOT NULL,
  slug            TEXT UNIQUE NOT NULL,
  description     TEXT,
  thumbnail_url   TEXT,
  level           course_level NOT NULL DEFAULT 'beginner',
  tags            TEXT[] DEFAULT '{}',          -- skill tags for filtering
  duration_hours  NUMERIC(5,1) DEFAULT 0,
  is_published    BOOLEAN NOT NULL DEFAULT FALSE,
  created_by      UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER courses_updated_at
  BEFORE UPDATE ON courses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_courses_tags     ON courses USING GIN(tags);
CREATE INDEX idx_courses_slug     ON courses(slug);
CREATE INDEX idx_courses_published ON courses(is_published);

-- ============================================================
-- TABLE: lessons
-- ============================================================

CREATE TABLE lessons (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id     UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title         TEXT NOT NULL,
  lesson_type   lesson_type NOT NULL DEFAULT 'video',
  video_url     TEXT,                   -- Supabase Storage path: courses/{course_id}/lessons/{id}.mp4
  duration_secs INTEGER DEFAULT 0,     -- video duration in seconds
  content       TEXT,                  -- markdown/html for article-type lessons
  order_index   INTEGER NOT NULL DEFAULT 0,
  is_preview    BOOLEAN NOT NULL DEFAULT FALSE,  -- free preview without enrollment
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER lessons_updated_at
  BEFORE UPDATE ON lessons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_lessons_course ON lessons(course_id, order_index);

-- ============================================================
-- TABLE: enrollments
-- Tracks which students are enrolled in which courses
-- ============================================================

CREATE TABLE enrollments (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id    UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  enrolled_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  progress     NUMERIC(5,2) DEFAULT 0,  -- 0-100 percentage
  UNIQUE(student_id, course_id)
);

CREATE INDEX idx_enrollments_student ON enrollments(student_id);
CREATE INDEX idx_enrollments_course  ON enrollments(course_id);

-- ============================================================
-- TABLE: lesson_progress
-- Granular per-lesson completion tracking
-- ============================================================

CREATE TABLE lesson_progress (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id    UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed    BOOLEAN NOT NULL DEFAULT FALSE,
  watch_pct    NUMERIC(5,2) DEFAULT 0,   -- 0-100 percentage watched
  completed_at TIMESTAMPTZ,
  UNIQUE(student_id, lesson_id)
);

CREATE INDEX idx_lesson_progress_student ON lesson_progress(student_id);

-- ============================================================
-- TABLE: submissions
-- Student assignment uploads
-- ============================================================

CREATE TABLE submissions (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id    UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  file_path    TEXT NOT NULL,           -- Supabase Storage path
  file_name    TEXT NOT NULL,
  file_size    INTEGER,                 -- bytes
  file_type    TEXT,                   -- mime type
  status       submission_status NOT NULL DEFAULT 'pending',
  score        NUMERIC(5,2),           -- 0-100
  feedback     TEXT,                   -- admin review notes
  reviewed_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at  TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER submissions_updated_at
  BEFORE UPDATE ON submissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_submissions_student ON submissions(student_id);
CREATE INDEX idx_submissions_lesson  ON submissions(lesson_id);
CREATE INDEX idx_submissions_status  ON submissions(status);

-- ============================================================
-- TABLE: certifications
-- Issued when a student completes all lessons in a course
-- ============================================================

CREATE TABLE certifications (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  course_id       UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  certificate_url TEXT,                -- Supabase Storage path for PDF certificate
  issued_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, course_id)
);

CREATE INDEX idx_certifications_student ON certifications(student_id);
CREATE INDEX idx_certifications_course  ON certifications(course_id);

-- ============================================================
-- TABLE: skill_scores
-- Normalized skill scores per student (computed or manually set)
-- ============================================================

CREATE TABLE skill_scores (
  id         UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  score      NUMERIC(5,2) NOT NULL DEFAULT 0,  -- 0-100
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, skill_name)
);

CREATE INDEX idx_skill_scores_student ON skill_scores(student_id);
CREATE INDEX idx_skill_scores_skill   ON skill_scores(skill_name);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE profiles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses        ENABLE ROW LEVEL SECURITY;
ALTER TABLE lessons        ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments    ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE skill_scores   ENABLE ROW LEVEL SECURITY;

-- Helper function: get current user role
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

-- PROFILES policies
CREATE POLICY "Users can view their own profile"
  ON profiles FOR SELECT USING (id = auth.uid());

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT USING (get_my_role() = 'admin');

CREATE POLICY "Corporate can view student profiles"
  ON profiles FOR SELECT USING (
    get_my_role() = 'corporate' AND role = 'student'
  );

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE USING (id = auth.uid());

-- COURSES policies
CREATE POLICY "Anyone can view published courses"
  ON courses FOR SELECT USING (is_published = TRUE);

CREATE POLICY "Admins can manage all courses"
  ON courses FOR ALL USING (get_my_role() = 'admin');

-- LESSONS policies
CREATE POLICY "Enrolled students can view lessons"
  ON lessons FOR SELECT USING (
    is_preview = TRUE
    OR get_my_role() = 'admin'
    OR EXISTS (
      SELECT 1 FROM enrollments e
      WHERE e.student_id = auth.uid()
      AND e.course_id = lessons.course_id
    )
  );

CREATE POLICY "Admins can manage lessons"
  ON lessons FOR ALL USING (get_my_role() = 'admin');

-- ENROLLMENTS policies
CREATE POLICY "Students can view own enrollments"
  ON enrollments FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Admins can view all enrollments"
  ON enrollments FOR SELECT USING (get_my_role() = 'admin');

CREATE POLICY "Students can enroll themselves"
  ON enrollments FOR INSERT WITH CHECK (
    student_id = auth.uid() AND get_my_role() = 'student'
  );

-- SUBMISSIONS policies
CREATE POLICY "Students can view own submissions"
  ON submissions FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Admins can view all submissions"
  ON submissions FOR SELECT USING (get_my_role() = 'admin');

CREATE POLICY "Students can insert own submissions"
  ON submissions FOR INSERT WITH CHECK (
    student_id = auth.uid() AND get_my_role() = 'student'
  );

CREATE POLICY "Admins can update submissions (review)"
  ON submissions FOR UPDATE USING (get_my_role() = 'admin');

-- CERTIFICATIONS policies
CREATE POLICY "Students can view own certifications"
  ON certifications FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Admins and corporate can view all certifications"
  ON certifications FOR SELECT USING (
    get_my_role() IN ('admin', 'corporate')
  );

-- SKILL_SCORES policies
CREATE POLICY "Students can view own skill scores"
  ON skill_scores FOR SELECT USING (student_id = auth.uid());

CREATE POLICY "Admins and corporate can view all skill scores"
  ON skill_scores FOR SELECT USING (
    get_my_role() IN ('admin', 'corporate')
  );

CREATE POLICY "Admins can manage skill scores"
  ON skill_scores FOR ALL USING (get_my_role() = 'admin');

-- ============================================================
-- STORAGE BUCKETS (run via Supabase dashboard or CLI)
-- ============================================================

-- INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- VALUES
--   ('course-thumbnails', 'course-thumbnails', true,  5242880,   ARRAY['image/jpeg','image/png','image/webp']),
--   ('lesson-videos',     'lesson-videos',     false, 524288000, ARRAY['video/mp4','video/webm']),
--   ('submissions',       'submissions',       false, 52428800,  ARRAY['application/pdf','application/zip','application/x-zip-compressed']),
--   ('certificates',      'certificates',      false, 5242880,   ARRAY['application/pdf']),
--   ('avatars',           'avatars',           true,  2097152,   ARRAY['image/jpeg','image/png','image/webp']);

-- ============================================================
-- SEED: Sample data for development
-- ============================================================

-- Sample admin profile (replace UUID with actual auth.users id after signup)
-- INSERT INTO profiles (id, role, full_name, email) VALUES
--   ('00000000-0000-0000-0000-000000000001', 'admin', 'Admin User', 'admin@skillforge.io');

-- Sample courses
INSERT INTO courses (id, title, slug, description, level, tags, duration_hours, is_published) VALUES
  (uuid_generate_v4(), 'React & Next.js Mastery',      'react-nextjs-mastery',    'Build production-grade apps with React 19 and Next.js 15 App Router.', 'intermediate', ARRAY['React','Next.js','TypeScript'], 24.5, TRUE),
  (uuid_generate_v4(), 'Python for Data Science',      'python-data-science',     'From NumPy to ML models — a complete data science toolkit.', 'beginner',      ARRAY['Python','Pandas','Machine Learning'], 30.0, TRUE),
  (uuid_generate_v4(), 'Full-Stack with Supabase',     'fullstack-supabase',      'Build real-time apps with Supabase, auth, storage & edge functions.', 'intermediate', ARRAY['Supabase','PostgreSQL','React'], 18.0, TRUE),
  (uuid_generate_v4(), 'Cloud Architecture on AWS',    'cloud-architecture-aws',  'Design scalable, fault-tolerant systems on AWS.', 'advanced',      ARRAY['AWS','Docker','Kubernetes'], 40.0, FALSE),
  (uuid_generate_v4(), 'UI/UX Design Fundamentals',   'uiux-design-fundamentals','Learn Figma, design systems, and accessible UI patterns.', 'beginner',      ARRAY['Figma','Design Systems','Accessibility'], 15.0, TRUE);
