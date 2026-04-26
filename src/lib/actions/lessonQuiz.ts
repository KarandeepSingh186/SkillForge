"use server";

import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// ── Types ─────────────────────────────────────────────────────

export interface LessonQuizQuestion {
  id?: string;
  question_text: string;
  options: { text: string; is_correct: boolean }[];
  explanation?: string;
  order_index: number;
}

export interface CreateLessonQuizInput {
  lessonId: string;
  courseId: string;
  title: string;
  description?: string;
  passScore: number;
  questions: LessonQuizQuestion[];
}

// ── Create or replace lesson quiz ─────────────────────────────
export async function createOrReplaceLessonQuiz(
  input: CreateLessonQuizInput
): Promise<{ success: boolean; quizId?: string; error?: string }> {
  try {
    const supabase = createServiceClient();

    // Validate
    if (input.questions.length < 1) {
      return { success: false, error: "At least 1 question is required." };
    }
    for (const q of input.questions) {
      const correctCount = q.options.filter((o) => o.is_correct).length;
      if (correctCount !== 1) {
        return { success: false, error: `Each question must have exactly one correct answer.` };
      }
      if (q.options.length < 2) {
        return { success: false, error: "Each question must have at least 2 options." };
      }
    }

    // Delete existing quiz (CASCADE removes questions + attempts)
    await supabase.from("lesson_quizzes").delete().eq("lesson_id", input.lessonId);

    // Insert quiz
    const { data: quiz, error: quizErr } = await supabase
      .from("lesson_quizzes")
      .insert({
        lesson_id:   input.lessonId,
        title:       input.title.trim(),
        description: input.description?.trim() || null,
        pass_score:  input.passScore,
      })
      .select("id")
      .single();

    if (quizErr || !quiz) {
      return { success: false, error: quizErr?.message ?? "Failed to create quiz." };
    }

    // Insert questions
    const questionsToInsert = input.questions.map((q, i) => ({
      lesson_quiz_id: quiz.id,
      question_text:  q.question_text.trim(),
      options:        q.options,
      explanation:    q.explanation?.trim() || null,
      order_index:    i,
    }));

    const { error: qErr } = await supabase
      .from("lesson_quiz_questions")
      .insert(questionsToInsert);

    if (qErr) {
      return { success: false, error: qErr.message };
    }

    revalidatePath(`/admin/courses/${input.courseId}/edit`);
    return { success: true, quizId: quiz.id };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ── Get quiz with questions for a lesson ──────────────────────
export async function getLessonQuiz(lessonId: string) {
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from("lesson_quizzes")
    .select(`
      id, title, description, pass_score,
      lesson_quiz_questions (
        id, question_text, options, explanation, order_index
      )
    `)
    .eq("lesson_id", lessonId)
    .maybeSingle();

  if (error) return null;
  if (!data) return null;

  return {
    ...data,
    questions: ((data as any).lesson_quiz_questions ?? []).sort(
      (a: any, b: any) => a.order_index - b.order_index
    ),
  };
}

// ── Submit quiz attempt ───────────────────────────────────────
export async function submitLessonQuizAttempt(
  lessonQuizId: string,
  lessonId: string,
  courseId: string,
  answers: Record<string, number>  // { [questionId]: selectedOptionIndex }
): Promise<{ success: boolean; score?: number; passed?: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated." };

    // Verify enrollment
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id")
      .eq("student_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle();

    if (!enrollment) {
      return { success: false, error: "Not enrolled in this course." };
    }

    // Fetch quiz + questions via service client (bypasses RLS for server-side grading)
    const serviceClient = createServiceClient();
    const { data: quiz } = await serviceClient
      .from("lesson_quizzes")
      .select(`
        id, pass_score,
        lesson_quiz_questions ( id, options, order_index )
      `)
      .eq("id", lessonQuizId)
      .single();

    if (!quiz) return { success: false, error: "Quiz not found." };

    const questions = ((quiz as any).lesson_quiz_questions ?? []) as Array<{
      id: string;
      options: { text: string; is_correct: boolean }[];
    }>;

    // Grade server-side
    let correct = 0;
    for (const q of questions) {
      const selectedIndex = answers[q.id];
      if (selectedIndex !== undefined && q.options[selectedIndex]?.is_correct) {
        correct++;
      }
    }

    const total = questions.length;
    const score = total > 0 ? Math.round((correct / total) * 100) : 0;
    const passed = score >= (quiz as any).pass_score;

    // Insert attempt
    const { error: insertErr } = await serviceClient
      .from("lesson_quiz_attempts")
      .insert({
        lesson_quiz_id: lessonQuizId,
        student_id:     user.id,
        answers,
        score,
        passed,
      });

    if (insertErr) {
      return { success: false, error: insertErr.message };
    }

    // If passed, auto-mark lesson as complete
    if (passed) {
      // Upsert lesson_progress — constraint is UNIQUE(student_id, lesson_id)
      // lesson_progress has no updated_at column, so don't include it
      await serviceClient
        .from("lesson_progress")
        .upsert({
          lesson_id:  lessonId,
          student_id: user.id,
          completed:  true,
        }, { onConflict: "student_id,lesson_id" });

      // Recalculate course progress
      const { data: allLessons } = await serviceClient
        .from("lessons")
        .select("id")
        .eq("course_id", courseId);

      const { data: completedRows } = await serviceClient
        .from("lesson_progress")
        .select("lesson_id")
        .eq("student_id", user.id)
        .eq("completed", true);

      const totalLessons = allLessons?.length ?? 0;
      const completedIds = new Set((completedRows ?? []).map((r: any) => r.lesson_id));
      const completedCount = (allLessons ?? []).filter((l: any) => completedIds.has(l.id)).length;
      const progress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      await serviceClient
        .from("enrollments")
        .update({
          progress,
          ...(progress >= 100 ? { completed_at: new Date().toISOString() } : {}),
        })
        .eq("student_id", user.id)
        .eq("course_id", courseId);
    }

    revalidatePath(`/student/courses/${courseId}/lessons/${lessonId}`);
    revalidatePath(`/student/courses/${courseId}`);

    return { success: true, score, passed };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ── Get student's best attempt for a lesson quiz ──────────────
export async function getStudentLessonQuizAttempts(
  lessonQuizId: string,
  studentId: string
): Promise<{ score: number; passed: boolean; attempted_at: string }[]> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("lesson_quiz_attempts")
    .select("score, passed, attempted_at")
    .eq("lesson_quiz_id", lessonQuizId)
    .eq("student_id", studentId)
    .order("attempted_at", { ascending: false });

  return (data ?? []) as any[];
}
