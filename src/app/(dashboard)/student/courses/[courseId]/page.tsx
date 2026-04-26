import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TopBar } from "@/components/layout/TopBar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import {
  PlayCircle, FileText, Upload, Clock, ChevronLeft,
  CheckCircle, Lock, BookOpen, Users, Award,
  ClipboardList, Trophy, AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { EnrollButton } from "@/components/student/EnrollButton";

export const metadata: Metadata = { title: "Course | Student" };

const LESSON_ICON: Record<string, React.ElementType> = {
  video:      PlayCircle,
  article:    FileText,
  assignment: Upload,
  quiz:       FileText,
};

function formatDuration(secs: number): string {
  if (!secs) return "—";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch course with lessons — use correct column names: lesson_type, order_index
  const { data: course } = await supabase
    .from("courses")
    .select(`
      id, title, description, level, tags, duration_hours, thumbnail_url, is_published,
      lessons (
        id, title, lesson_type, order_index, duration_secs, is_preview, video_url, content
      )
    `)
    .eq("id", courseId)
    .single();

  if (!course || !course.is_published) notFound();

  // Fetch enrollment + progress
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, progress, completed_at")
    .eq("student_id", user.id)
    .eq("course_id", courseId)
    .maybeSingle();

  // Fetch completed lesson IDs for this student
  const { data: completedLessons } = await supabase
    .from("lesson_progress")
    .select("lesson_id, completed")
    .eq("student_id", user.id);

  const completedSet = new Set(
    (completedLessons ?? []).filter((lp: any) => lp.completed).map((lp: any) => lp.lesson_id)
  );

  // Sort lessons by order_index (correct column name)
  const lessons = ((course as any).lessons ?? []).sort(
    (a: any, b: any) => a.order_index - b.order_index
  );

  const progress = enrollment?.progress ?? 0;
  const isEnrolled = !!enrollment;
  const totalLessons = lessons.length;

  // Fetch quiz info (if any) for this course
  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id, title, pass_score")
    .eq("course_id", courseId)
    .maybeSingle();

  // Fetch student's best quiz attempt if quiz exists and student is enrolled
  let bestQuizAttempt: { score: number; passed: boolean } | null = null;
  if (quiz && isEnrolled) {
    const { data: attempts } = await supabase
      .from("quiz_attempts")
      .select("score, passed")
      .eq("quiz_id", (quiz as any).id)
      .eq("student_id", user.id)
      .order("score", { ascending: false })
      .limit(1);
    if (attempts && attempts.length > 0) {
      bestQuizAttempt = attempts[0] as any;
    }
  }
  const completedCount = lessons.filter((l: any) => completedSet.has(l.id)).length;

  return (
    <div className="flex flex-col">
      <TopBar
        title={course.title}
        subtitle={`${totalLessons} lessons · ${course.duration_hours}h`}
        actions={
          <Link href="/student/courses">
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Courses
            </Button>
          </Link>
        }
      />
      <div className="flex-1 p-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* ── Left: lesson list ── */}
          <div className="xl:col-span-2 space-y-4">

            {/* Progress bar (if enrolled) */}
            {isEnrolled && (
              <div className="glass-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-white text-sm font-medium">Your Progress</span>
                  <span className="text-slate-400 text-xs">{completedCount}/{totalLessons} lessons complete</span>
                </div>
                <Progress value={progress} className="h-2" />
                <p className="text-slate-500 text-xs mt-1.5">{Math.round(progress)}% complete</p>
              </div>
            )}

            {/* Certificate banner (show when 80%+ complete) */}
            {isEnrolled && progress >= 80 && (
              <div className="glass-card p-4 flex items-center gap-4 bg-gradient-to-r from-[#6c63ff]/10 to-transparent border border-[#6c63ff]/20">
                <div className="w-10 h-10 rounded-xl bg-[#6c63ff]/15 flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5 text-[#6c63ff]" />
                </div>
                <div className="flex-1">
                  <p className="text-white text-sm font-semibold">
                    {progress >= 100 ? "Course Complete!" : "Almost there!"}
                  </p>
                  <p className="text-slate-400 text-xs mt-0.5">
                    {progress >= 100
                      ? "Your certificate is ready to download."
                      : "Complete all lessons to earn your certificate."}
                  </p>
                </div>
                <Link href={`/student/courses/${courseId}/certificate`}>
                  <Button
                    size="sm"
                    className="gap-1.5 shrink-0"
                    style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
                  >
                    <Award className="w-3.5 h-3.5" />
                    {progress >= 100 ? "Get Certificate" : "Preview"}
                  </Button>
                </Link>
              </div>
            )}

            {/* Lesson list */}
            <div className="glass-card overflow-hidden">
              <div className="p-4 border-b border-white/5">
                <h2 className="text-white font-semibold text-sm flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#6c63ff]" />
                  Course Curriculum
                </h2>
              </div>

              {lessons.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  No lessons have been added to this course yet.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {lessons.map((lesson: any, i: number) => {
                    // Use lesson_type (correct column name)
                    const lessonType = lesson.lesson_type ?? "video";
                    const LessonIcon = LESSON_ICON[lessonType] ?? PlayCircle;
                    const isComplete = completedSet.has(lesson.id);
                    const isLocked = !isEnrolled;

                    const rowContent = (
                      <>
                        {/* Number / check */}
                        <div className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0",
                          isComplete
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-white/5 text-slate-500"
                        )}>
                          {isComplete
                            ? <CheckCircle className="w-4 h-4" />
                            : <span>{String(i + 1).padStart(2, "0")}</span>
                          }
                        </div>

                        {/* Icon */}
                        <div className={cn(
                          "p-1.5 rounded-lg shrink-0",
                          lessonType === "video"      ? "bg-[#6c63ff]/10 text-[#6c63ff]"  :
                          lessonType === "article"    ? "bg-blue-500/10 text-blue-400"     :
                          lessonType === "assignment" ? "bg-orange-500/10 text-orange-400" :
                                                        "bg-yellow-500/10 text-yellow-400"
                        )}>
                          <LessonIcon className="w-3.5 h-3.5" />
                        </div>

                        {/* Title + type */}
                        <div className="flex-1 min-w-0">
                          <p className="text-white text-sm font-medium truncate">{lesson.title}</p>
                          <p className="text-slate-500 text-xs capitalize">{lessonType}</p>
                        </div>

                        {/* Duration */}
                        {lesson.duration_secs > 0 && (
                          <span className="text-slate-500 text-xs font-mono shrink-0">
                            {formatDuration(lesson.duration_secs)}
                          </span>
                        )}

                        {/* Lock / play */}
                        <div className="shrink-0">
                          {isLocked ? (
                            <Lock className="w-3.5 h-3.5 text-slate-600" />
                          ) : (
                            <PlayCircle className="w-4 h-4 text-slate-600 group-hover:text-[#6c63ff] transition-colors" />
                          )}
                        </div>
                      </>
                    );

                    // If enrolled, render as a link to the lesson viewer
                    if (!isLocked) {
                      return (
                        <Link
                          key={lesson.id}
                          href={`/student/courses/${courseId}/lessons/${lesson.id}`}
                          className="flex items-center gap-4 px-5 py-4 transition-colors group hover:bg-white/[0.02] cursor-pointer"
                        >
                          {rowContent}
                        </Link>
                      );
                    }

                    return (
                      <div
                        key={lesson.id}
                        className="flex items-center gap-4 px-5 py-4 opacity-60"
                      >
                        {rowContent}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* ── Right: course info ── */}
          <div className="space-y-5">

            {/* Quiz card — only shown if enrolled and quiz exists */}
            {isEnrolled && quiz && (
              <div className={cn(
                "glass-card p-5 space-y-3 border",
                bestQuizAttempt?.passed
                  ? "border-emerald-500/30 bg-emerald-500/5"
                  : "border-[#6c63ff]/20"
              )}>
                <div className="flex items-center gap-2">
                  {bestQuizAttempt?.passed ? (
                    <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ClipboardList className="w-4 h-4 text-[#6c63ff] shrink-0" />
                  )}
                  <span className="text-white text-sm font-semibold">
                    {(quiz as any).title}
                  </span>
                </div>

                {bestQuizAttempt?.passed ? (
                  <div className="space-y-1">
                    <p className="text-emerald-400 text-xs font-medium flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> Passed — {bestQuizAttempt.score}%
                    </p>
                    <p className="text-slate-500 text-xs">
                      You have passed this assessment.
                    </p>
                  </div>
                ) : bestQuizAttempt ? (
                  <div className="space-y-1">
                    <p className="text-amber-400 text-xs font-medium flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Not passed yet — {bestQuizAttempt.score}%
                    </p>
                    <p className="text-slate-500 text-xs">
                      Need {(quiz as any).pass_score}% to pass. Try again!
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-400 text-xs">
                    Score ≥ {(quiz as any).pass_score}% to complete the course.
                  </p>
                )}

                <Link href={`/student/courses/${courseId}/quiz`}>
                  <button
                    className={cn(
                      "w-full py-2 rounded-xl text-sm font-medium text-white transition-all",
                      bestQuizAttempt?.passed
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30"
                        : "text-white"
                    )}
                    style={!bestQuizAttempt?.passed ? {
                      background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)"
                    } : undefined}
                  >
                    {bestQuizAttempt?.passed ? "Review Quiz" : bestQuizAttempt ? "Retake Quiz" : "Take Assessment"}
                  </button>
                </Link>
              </div>
            )}

            {/* Thumbnail */}
            <div className="glass-card overflow-hidden aspect-video flex items-center justify-center">
              {(course as any).thumbnail_url ? (
                <img
                  src={(course as any).thumbnail_url}
                  alt={course.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <PlayCircle className="w-16 h-16 text-[#6c63ff]/20" />
              )}
            </div>

            {/* Course meta card */}
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant={course.level as any}>{course.level}</Badge>
                {(course as any).tags?.slice(0, 3).map((tag: string) => (
                  <span key={tag} className="badge-skill text-[10px]">{tag}</span>
                ))}
              </div>

              {course.description && (
                <p className="text-slate-400 text-sm leading-relaxed">{course.description}</p>
              )}

              <div className="space-y-2 pt-1 border-t border-white/5">
                {[
                  { icon: Clock,   label: "Duration",  value: `${course.duration_hours} hours`  },
                  { icon: BookOpen,label: "Lessons",   value: `${totalLessons} lessons`          },
                  { icon: Users,   label: "Level",     value: (course.level as string) ?? "—"   },
                  ...(isEnrolled && enrollment?.completed_at ? [
                    { icon: Award, label: "Completed", value: new Date(enrollment.completed_at).toLocaleDateString() }
                  ] : []),
                ].map(({ icon: Icon, label, value }) => (
                  <div key={label} className="flex items-center justify-between text-sm">
                    <span className="text-slate-400 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" />{label}
                    </span>
                    <span className="text-white font-medium capitalize">{value}</span>
                  </div>
                ))}
              </div>

              {/* CTA */}
              {isEnrolled ? (
                <div className="pt-1">
                  {progress >= 100 ? (
                    <div className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                      <CheckCircle className="w-4 h-4 text-emerald-400" />
                      <span className="text-emerald-400 text-sm font-medium">Course Completed!</span>
                    </div>
                  ) : lessons.length > 0 ? (
                    <Link href={`/student/courses/${courseId}/lessons/${lessons[0].id}`}>
                      <Button className="w-full">
                        <PlayCircle className="w-4 h-4" />
                        {completedCount === 0 ? "Start Course" : "Continue Learning"}
                      </Button>
                    </Link>
                  ) : (
                    <Button className="w-full" disabled>No lessons yet</Button>
                  )}
                </div>
              ) : (
                <div className="pt-1">
                  <EnrollButton courseId={courseId} userId={user.id} />
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
