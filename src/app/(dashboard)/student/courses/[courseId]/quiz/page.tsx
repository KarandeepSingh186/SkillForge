import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { TopBar } from "@/components/layout/TopBar";
import { StudentQuiz } from "@/components/student/StudentQuiz";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ClipboardList, Lock } from "lucide-react";

export const metadata: Metadata = { title: "Course Quiz | Student" };

export default async function StudentCourseQuizPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Students only
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "student") redirect("/admin");

  // Fetch the course
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, is_published")
    .eq("id", courseId)
    .single();

  if (!course || !course.is_published) notFound();

  // Verify the student is enrolled
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id")
    .eq("student_id", user.id)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!enrollment) {
    // Not enrolled — redirect to course page
    redirect(`/student/courses/${courseId}`);
  }

  // Fetch quiz + questions via service client (bypasses RLS column issue)
  const service = createServiceClient();
  const { data: quiz } = await service
    .from("quizzes")
    .select(`
      id, title, description, pass_score,
      quiz_questions (
        id, question, options, order_index
      )
    `)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!quiz) notFound();

  // Sort questions
  const sortedQuiz = {
    ...quiz,
    quiz_questions: ((quiz as any).quiz_questions ?? []).sort(
      (a: any, b: any) => a.order_index - b.order_index
    ),
  };

  // Fetch student's best attempt
  const { data: attempts } = await service
    .from("quiz_attempts")
    .select("id, score, passed, attempted_at")
    .eq("quiz_id", quiz.id)
    .eq("student_id", user.id)
    .order("score", { ascending: false });

  const bestAttempt = attempts && attempts.length > 0 ? attempts[0] : null;

  return (
    <div className="flex flex-col">
      <TopBar
        title={(quiz as any).title}
        subtitle={course.title}
        actions={
          <Link href={`/student/courses/${courseId}`}>
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Course
            </Button>
          </Link>
        }
      />

      <div className="flex-1 p-6">
        <div className="max-w-2xl mx-auto space-y-6">

          {/* Header card */}
          <div className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-5 flex items-start gap-4">
            <div className="p-3 rounded-xl bg-[#6c63ff]/10 shrink-0">
              <ClipboardList className="w-6 h-6 text-[#6c63ff]" />
            </div>
            <div>
              <h2 className="text-white font-semibold">{(quiz as any).title}</h2>
              <div className="flex items-center gap-3 mt-1 text-xs text-slate-400">
                <span>{sortedQuiz.quiz_questions.length} questions</span>
                <span>·</span>
                <span>
                  Pass mark:{" "}
                  <span className="text-[#6c63ff] font-medium">
                    {(quiz as any).pass_score}%
                  </span>
                </span>
                {bestAttempt && (
                  <>
                    <span>·</span>
                    <span>
                      Your best:{" "}
                      <span
                        className={
                          bestAttempt.passed ? "text-emerald-400" : "text-red-400"
                        }
                      >
                        {(bestAttempt as any).score}%
                      </span>
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Quiz widget */}
          <StudentQuiz
            quiz={sortedQuiz as any}
            courseId={courseId}
            bestAttempt={bestAttempt as any}
          />
        </div>
      </div>
    </div>
  );
}
