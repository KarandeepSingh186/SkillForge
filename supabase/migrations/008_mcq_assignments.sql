-- ============================================================
-- Migration 008: MCQ Assignments (Course Quizzes)
-- Run in: Supabase Dashboard → SQL Editor → New Query
-- Run AFTER: 007_job_status.sql
-- ============================================================
-- Adds three tables:
--   quizzes        — One MCQ quiz per course (admin creates)
--   quiz_questions — 10 questions per quiz, each with 4 options
--   quiz_attempts  — Student attempt records (multiple allowed)
-- Students must pass the quiz (≥ pass_score %) to complete a course.
-- ============================================================

-- ============================================================
-- TABLE: quizzes
-- One quiz per course; admin can replace it at any time
-- ============================================================

CREATE TABLE IF NOT EXISTS quizzes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  course_id   UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title       TEXT NOT NULL DEFAULT 'Course Assessment',
  description TEXT,
  pass_score  NUMERIC(5,2) NOT NULL DEFAULT 70,  -- % required to pass (0-100)
  created_by  UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id)   -- exactly one quiz per course
);

CREATE TRIGGER quizzes_updated_at
  BEFORE UPDATE ON quizzes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX IF NOT EXISTS idx_quizzes_course ON quizzes(course_id);

-- ============================================================
-- TABLE: quiz_questions
-- Each row is one MCQ question belonging to a quiz.
-- options  JSONB: [{"text":"…","is_correct":false}, …]   (4 options, exactly one true)
-- ============================================================

CREATE TABLE IF NOT EXISTS quiz_questions (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quiz_id     UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  question    TEXT NOT NULL,
  options     JSONB NOT NULL,          -- array of {text, is_correct}
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quiz_questions_quiz ON quiz_questions(quiz_id, order_index);

-- ============================================================
-- TABLE: quiz_attempts
-- One row per attempt; students may retry.
-- answers  JSONB: {"<question_id>": <selected_option_index 0-3>}
-- ============================================================

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  quiz_id      UUID NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  answers      JSONB,                  -- student's answers map
  score        NUMERIC(5,2),           -- percentage 0-100
  passed       BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  -- deliberately no UNIQUE constraint — multiple attempts allowed
);

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student  ON quiz_attempts(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz     ON quiz_attempts(quiz_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_passed   ON quiz_attempts(quiz_id, student_id, passed);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE quizzes        ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_questions  ENABLE ROW LEVEL SECURITY;
ALTER TABLE quiz_attempts   ENABLE ROW LEVEL SECURITY;

-- ── quizzes ───────────────────────────────────────────────────────────────

-- Enrolled students (and admins) can view a quiz
CREATE POLICY "Enrolled students can view quizzes"
  ON quizzes FOR SELECT
  USING (
    get_my_role() = 'admin'
    OR EXISTS (
      SELECT 1 FROM enrollments e
      WHERE e.student_id = auth.uid()
        AND e.course_id  = quizzes.course_id
    )
  );

-- Only admins can create / update / delete quizzes
CREATE POLICY "Admins can manage quizzes"
  ON quizzes FOR ALL
  USING (get_my_role() = 'admin');

-- ── quiz_questions ────────────────────────────────────────────────────────

-- Enrolled students can view questions for their courses
CREATE POLICY "Enrolled students can view quiz questions"
  ON quiz_questions FOR SELECT
  USING (
    get_my_role() = 'admin'
    OR EXISTS (
      SELECT 1 FROM quizzes q
      JOIN enrollments e ON e.course_id = q.course_id
      WHERE q.id = quiz_questions.quiz_id
        AND e.student_id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage quiz questions"
  ON quiz_questions FOR ALL
  USING (get_my_role() = 'admin');

-- ── quiz_attempts ─────────────────────────────────────────────────────────

-- Students can view their own attempts
CREATE POLICY "Students can view own quiz attempts"
  ON quiz_attempts FOR SELECT
  USING (student_id = auth.uid());

-- Admins can view all attempts
CREATE POLICY "Admins can view all quiz attempts"
  ON quiz_attempts FOR SELECT
  USING (get_my_role() = 'admin');

-- Students can insert their own attempts
CREATE POLICY "Students can insert quiz attempts"
  ON quiz_attempts FOR INSERT
  WITH CHECK (student_id = auth.uid() AND get_my_role() = 'student');

-- Verify tables
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('quizzes', 'quiz_questions', 'quiz_attempts');
