import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { TopBar } from "@/components/layout/TopBar";
import { MCQCreatorForm } from "@/components/admin/MCQCreatorForm";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ClipboardList,
  Users,
  CheckCircle2,
  XCircle,
  BarChart2,
} from "lucide-react";

export const metadata: Metadata = { title: "Manage Quiz | Admin" };

export default async function AdminCourseQuizPage({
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

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (profile?.role !== "admin") redirect("/student");

  // Fetch the course
  const { data: course } = await supabase
    .from("courses")
    .select("id, title")
    .eq("id", courseId)
    .single();

  if (!course) notFound();

  // Fetch existing quiz + questions via service client (bypasses RLS)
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

  // Fetch attempt stats if quiz exists
  let attemptStats: {
    total: number;
    passed: number;
    avgScore: number;
  } | null = null;

  if (quiz) {
    const { data: attempts } = await service
      .from("quiz_attempts")
      .select("score, passed")
      .eq("quiz_id", quiz.id);

    if (attempts && attempts.length > 0) {
      const passed = attempts.filter((a) => a.passed).length;
      const avgScore =
        attempts.reduce((sum, a) => sum + (a.score ?? 0), 0) / attempts.length;
      attemptStats = {
        total: attempts.length,
        passed,
        avgScore: Math.round(avgScore),
      };
    }
  }

  // Sort questions
  const existingQuiz = quiz
    ? {
        ...quiz,
        quiz_questions: ((quiz as any).quiz_questions ?? []).sort(
          (a: any, b: any) => a.order_index - b.order_index
        ),
      }
    : null;

  return (
    <div className="flex flex-col">
      <TopBar
        title={quiz ? "Edit Course Quiz" : "Create Course Quiz"}
        subtitle={course.title}
        actions={
          <Link href="/admin/courses">
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Courses
            </Button>
          </Link>
        }
      />

      <div className="flex-1 p-6 space-y-6 max-w-4xl">

        {/* Quiz stats (if quiz exists and has attempts) */}
        {quiz && attemptStats && (
          <div className="grid grid-cols-3 gap-4">
            {[
              {
                label: "Total Attempts",
                value: attemptStats.total,
                icon: Users,
                color: "text-[#6c63ff]",
                bg: "bg-[#6c63ff]/10",
              },
              {
                label: "Passed",
                value: `${attemptStats.passed} / ${attemptStats.total}`,
                icon: CheckCircle2,
                color: "text-emerald-400",
                bg: "bg-emerald-500/10",
              },
              {
                label: "Avg Score",
                value: `${attemptStats.avgScore}%`,
                icon: BarChart2,
                color: "text-[#00d4ff]",
                bg: "bg-[#00d4ff]/10",
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-4 flex items-center gap-3"
                >
                  <div className={`p-2.5 rounded-xl ${stat.bg}`}>
                    <Icon className={`w-4 h-4 ${stat.color}`} />
                  </div>
                  <div>
                    <p className={`text-xl font-bold ${stat.color}`}>
                      {stat.value}
                    </p>
                    <p className="text-slate-500 text-xs">{stat.label}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* No-quiz notice */}
        {!quiz && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-[#6c63ff]/5 border border-[#6c63ff]/20">
            <ClipboardList className="w-5 h-5 text-[#6c63ff] shrink-0 mt-0.5" />
            <div>
              <p className="text-white text-sm font-medium">
                No quiz created for this course yet
              </p>
              <p className="text-slate-400 text-xs mt-0.5">
                Create a 10-question MCQ quiz below. Students must pass it (meet
                the passing score) to have the course marked as completed.
              </p>
            </div>
          </div>
        )}

        {/* The form */}
        <MCQCreatorForm
          courseId={courseId}
          courseTitle={course.title}
          existingQuiz={existingQuiz as any}
        />
      </div>
    </div>
  );
}
