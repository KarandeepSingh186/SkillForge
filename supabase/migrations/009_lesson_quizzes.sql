-- ─────────────────────────────────────────────────────────────
-- 009_lesson_quizzes.sql
-- Lesson-level MCQ quizzes (Udemy-style auto-graded assignments)
-- ─────────────────────────────────────────────────────────────

-- ── Lesson quiz (one per lesson) ─────────────────────────────
CREATE TABLE IF NOT EXISTS lesson_quizzes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id    UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title        TEXT NOT NULL DEFAULT 'Quiz',
  description  TEXT,
  pass_score   INTEGER NOT NULL DEFAULT 80 CHECK (pass_score BETWEEN 1 AND 100),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (lesson_id)
);

-- ── Questions for a lesson quiz ───────────────────────────────
CREATE TABLE IF NOT EXISTS lesson_quiz_questions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_quiz_id  UUID NOT NULL REFERENCES lesson_quizzes(id) ON DELETE CASCADE,
  question_text   TEXT NOT NULL,
  -- options: [{text: string, is_correct: boolean}]
  options         JSONB NOT NULL DEFAULT '[]',
  explanation     TEXT,
  order_index     INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_quiz_questions_quiz_id
  ON lesson_quiz_questions(lesson_quiz_id);

-- ── Student attempts ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lesson_quiz_attempts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_quiz_id  UUID NOT NULL REFERENCES lesson_quizzes(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  -- answers: {[questionId]: selectedOptionIndex}
  answers         JSONB NOT NULL DEFAULT '{}',
  score           INTEGER NOT NULL DEFAULT 0,  -- 0-100
  passed          BOOLEAN NOT NULL DEFAULT FALSE,
  attempted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_quiz_attempts_quiz_student
  ON lesson_quiz_attempts(lesson_quiz_id, student_id);

-- ── RLS ───────────────────────────────────────────────────────
ALTER TABLE lesson_quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_quiz_attempts ENABLE ROW LEVEL SECURITY;

-- lesson_quizzes: admins can do anything; enrolled students can read
CREATE POLICY "admin_all_lesson_quizzes" ON lesson_quizzes
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "student_read_lesson_quizzes" ON lesson_quizzes
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM lessons l
      JOIN enrollments e ON e.course_id = l.course_id
      WHERE l.id = lesson_quizzes.lesson_id
        AND e.student_id = auth.uid()
    )
  );

-- lesson_quiz_questions: same as above
CREATE POLICY "admin_all_lesson_quiz_questions" ON lesson_quiz_questions
  FOR ALL TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "student_read_lesson_quiz_questions" ON lesson_quiz_questions
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM lesson_quizzes lq
      JOIN lessons l ON l.id = lq.lesson_id
      JOIN enrollments e ON e.course_id = l.course_id
      WHERE lq.id = lesson_quiz_questions.lesson_quiz_id
        AND e.student_id = auth.uid()
    )
  );

-- lesson_quiz_attempts: students insert and read their own; admins read all
CREATE POLICY "student_insert_own_lesson_attempts" ON lesson_quiz_attempts
  FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "student_read_own_lesson_attempts" ON lesson_quiz_attempts
  FOR SELECT TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "admin_read_all_lesson_attempts" ON lesson_quiz_attempts
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
  );
