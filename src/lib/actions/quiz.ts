"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";

// ──────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────

export interface QuizOption {
  text: string;
  is_correct: boolean;
}

export interface QuizQuestionInput {
  question: string;
  options: QuizOption[]; // exactly 4, exactly 1 with is_correct=true
}

export interface CreateQuizInput {
  courseId: string;
  title: string;
  description?: string;
  passScore: number;   // 0-100
  questions: QuizQuestionInput[];  // should be 10
}

// ──────────────────────────────────────────────────────────────
// createOrReplaceQuiz — Admin only
// Deletes any existing quiz for the course and creates a new one
// ──────────────────────────────────────────────────────────────

export async function createOrReplaceQuiz(
  input: CreateQuizInput
): Promise<{ success: boolean; quizId?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { success: false, error: "Only admins can create quizzes." };
    }

    if (input.questions.length !== 10) {
      return { success: false, error: "A quiz must have exactly 10 questions." };
    }

    for (const q of input.questions) {
      if (q.options.length !== 4) {
        return { success: false, error: "Each question must have exactly 4 options." };
      }
      const correctCount = q.options.filter((o) => o.is_correct).length;
      if (correctCount !== 1) {
        return { success: false, error: "Each question must have exactly one correct answer." };
      }
    }

    const service = createServiceClient();

    // Delete existing quiz for this course (CASCADE removes questions + attempts)
    await service.from("quizzes").delete().eq("course_id", input.courseId);

    // Create the quiz
    const { data: quiz, error: quizError } = await service
      .from("quizzes")
      .insert({
        course_id:   input.courseId,
        title:       input.title.trim(),
        description: input.description?.trim() ?? null,
        pass_score:  input.passScore,
        created_by:  user.id,
      })
      .select("id")
      .single();

    if (quizError || !quiz) {
      return { success: false, error: quizError?.message ?? "Failed to create quiz." };
    }

    // Insert questions
    const questionsPayload = input.questions.map((q, idx) => ({
      quiz_id:     quiz.id,
      question:    q.question.trim(),
      options:     q.options,
      order_index: idx,
    }));

    const { error: questionsError } = await service
      .from("quiz_questions")
      .insert(questionsPayload);

    if (questionsError) {
      return { success: false, error: questionsError.message };
    }

    revalidatePath(`/admin/courses/${input.courseId}/quiz`);
    revalidatePath(`/student/courses/${input.courseId}`);

    return { success: true, quizId: quiz.id };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// getQuizForCourse — returns quiz + questions for admin or student
// ──────────────────────────────────────────────────────────────

export async function getQuizForCourse(courseId: string) {
  const supabase = await createClient();
  const service = createServiceClient();

  const { data: quiz } = await service
    .from("quizzes")
    .select(`
      id, title, description, pass_score, created_at,
      quiz_questions (
        id, question, options, order_index
      )
    `)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!quiz) return null;

  // Sort questions by order_index
  const sortedQuestions = ((quiz as any).quiz_questions ?? []).sort(
    (a: any, b: any) => a.order_index - b.order_index
  );

  return { ...quiz, quiz_questions: sortedQuestions };
}

// ──────────────────────────────────────────────────────────────
// submitQuizAttempt — Student only
// answers: { [questionId]: selectedOptionIndex (0-3) }
// Returns the calculated score and whether they passed
// ──────────────────────────────────────────────────────────────

export async function submitQuizAttempt(
  quizId: string,
  answers: Record<string, number>
): Promise<{ success: boolean; score?: number; passed?: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "student") {
      return { success: false, error: "Only students can attempt quizzes." };
    }

    const service = createServiceClient();

    // Fetch quiz + questions (with correct answers)
    const { data: quiz } = await service
      .from("quizzes")
      .select(`
        id, pass_score,
        quiz_questions ( id, options, order_index )
      `)
      .eq("id", quizId)
      .single();

    if (!quiz) return { success: false, error: "Quiz not found." };

    const questions: any[] = (quiz as any).quiz_questions ?? [];
    if (questions.length === 0) {
      return { success: false, error: "This quiz has no questions." };
    }

    // Grade the attempt
    let correct = 0;
    for (const q of questions) {
      const selectedIndex = answers[q.id];
      if (selectedIndex === undefined) continue;
      const opts: QuizOption[] = q.options;
      if (opts[selectedIndex]?.is_correct) correct++;
    }

    const score = Math.round((correct / questions.length) * 100);
    const passed = score >= (quiz as any).pass_score;

    // Persist attempt
    const { error: attemptError } = await service.from("quiz_attempts").insert({
      quiz_id:    quizId,
      student_id: user.id,
      answers,
      score,
      passed,
    });

    if (attemptError) {
      return { success: false, error: attemptError.message };
    }

    // Get the course_id to revalidate the student course page
    const { data: quizMeta } = await service
      .from("quizzes")
      .select("course_id")
      .eq("id", quizId)
      .single();

    if (quizMeta) {
      revalidatePath(`/student/courses/${(quizMeta as any).course_id}`);
      revalidatePath(`/student/courses/${(quizMeta as any).course_id}/quiz`);
    }

    return { success: true, score, passed };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// getStudentBestAttempt — best passing attempt (or best overall)
// ──────────────────────────────────────────────────────────────

export async function getStudentBestAttempt(
  quizId: string,
  studentId: string
) {
  const service = createServiceClient();

  const { data: attempts } = await service
    .from("quiz_attempts")
    .select("id, score, passed, attempted_at")
    .eq("quiz_id", quizId)
    .eq("student_id", studentId)
    .order("score", { ascending: false });

  if (!attempts || attempts.length === 0) return null;

  // Return the best (highest score) attempt
  return attempts[0];
}
