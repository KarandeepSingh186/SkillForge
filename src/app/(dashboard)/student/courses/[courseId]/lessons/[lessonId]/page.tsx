import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TopBar } from "@/components/layout/TopBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { LessonCompleteButton } from "@/components/student/LessonCompleteButton";
import { LessonMCQQuiz } from "@/components/student/LessonMCQQuiz";
import { getLessonQuiz, getStudentLessonQuizAttempts } from "@/lib/actions/lessonQuiz";
import {
  ChevronLeft, ChevronRight, PlayCircle, FileText,
  Upload, BookOpen, CheckCircle, Lock,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Lesson | Student" };

const TYPE_ICON: Record<string, React.ElementType> = {
  video:      PlayCircle,
  article:    FileText,
  assignment: Upload,
  quiz:       FileText,
};

export default async function LessonViewerPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Check enrollment first
  const { data: enrollment } = await supabase
    .from("enrollments")
    .select("id, progress, completed_at")
    .eq("student_id", user.id)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!enrollment) {
    // Not enrolled — redirect back to course page
    redirect(`/student/courses/${courseId}`);
  }

  // Fetch course info
  const { data: course } = await supabase
    .from("courses")
    .select("id, title, is_published")
    .eq("id", courseId)
    .single();

  if (!course || !course.is_published) notFound();

  // Fetch all lessons for navigation (correct column names)
  const { data: allLessons } = await supabase
    .from("lessons")
    .select("id, title, lesson_type, order_index, duration_secs")
    .eq("course_id", courseId)
    .order("order_index", { ascending: true });

  const lessons = allLessons ?? [];

  // Fetch current lesson details
  const { data: lesson } = await supabase
    .from("lessons")
    .select("id, title, lesson_type, order_index, duration_secs, video_url, content, is_preview")
    .eq("id", lessonId)
    .eq("course_id", courseId)
    .single();

  if (!lesson) notFound();

  // If video_url is a storage path (not an external http URL), generate a signed URL
  let resolvedVideoUrl: string | null = (lesson as any).video_url ?? null;
  if (resolvedVideoUrl && !resolvedVideoUrl.startsWith("http")) {
    const { data: signedData } = await supabase.storage
      .from("lesson-videos")
      .createSignedUrl(resolvedVideoUrl, 3600); // 1-hour expiry
    resolvedVideoUrl = signedData?.signedUrl ?? null;
  }

  // Fetch completed lessons for progress display
  const { data: completedLessons } = await supabase
    .from("lesson_progress")
    .select("lesson_id")
    .eq("student_id", user.id)
    .eq("completed", true);

  const completedSet = new Set((completedLessons ?? []).map((lp: any) => lp.lesson_id));
  const isCurrentComplete = completedSet.has(lessonId);

  const currentIndex = lessons.findIndex((l: any) => l.id === lessonId);
  const prevLesson = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const nextLesson = currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;
  const totalLessons = lessons.length;
  const completedCount = lessons.filter((l: any) => completedSet.has(l.id)).length;
  const progress = enrollment.progress ?? 0;

  const lessonType = (lesson as any).lesson_type ?? "video";
  const LessonIcon = TYPE_ICON[lessonType] ?? PlayCircle;

  // Fetch lesson quiz for assignment/quiz types
  let lessonQuiz: Awaited<ReturnType<typeof getLessonQuiz>> = null;
  let lessonQuizAttempts: Awaited<ReturnType<typeof getStudentLessonQuizAttempts>> = [];
  if (lessonType === "assignment" || lessonType === "quiz") {
    lessonQuiz = await getLessonQuiz(lessonId);
    if (lessonQuiz) {
      lessonQuizAttempts = await getStudentLessonQuizAttempts(lessonQuiz.id, user.id);
    }
  }

  // Next lesson info for post-quiz navigation
  const isLastLesson = nextLesson === null;
  const nextLessonId = nextLesson ? (nextLesson as any).id : null;

  return (
    <div className="flex flex-col h-full">
      <TopBar
        title={course.title}
        subtitle={`Lesson ${currentIndex + 1} of ${totalLessons}`}
        actions={
          <Link href={`/student/courses/${courseId}`}>
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Course
            </Button>
          </Link>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-6xl mx-auto grid grid-cols-1 xl:grid-cols-4 gap-6">

          {/* ── Main content ── */}
          <div className="xl:col-span-3 space-y-5">

            {/* Lesson header */}
            <div className="glass-card p-5">
              <div className="flex items-start gap-3 mb-4">
                <div className={cn(
                  "p-2 rounded-xl shrink-0",
                  lessonType === "video"      ? "bg-[#6c63ff]/10 text-[#6c63ff]"    :
                  lessonType === "article"    ? "bg-blue-500/10 text-blue-400"       :
                  lessonType === "assignment" ? "bg-orange-500/10 text-orange-400"   :
                                               "bg-yellow-500/10 text-yellow-400"
                )}>
                  <LessonIcon className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="secondary" className="text-[10px] capitalize">{lessonType}</Badge>
                    {isCurrentComplete && (
                      <Badge variant="success" className="text-[10px]">
                        <CheckCircle className="w-2.5 h-2.5 mr-1" /> Completed
                      </Badge>
                    )}
                  </div>
                  <h1 className="text-white text-xl font-bold">{lesson.title}</h1>
                </div>
              </div>
            </div>

            {/* ── Video lesson ── */}
            {lessonType === "video" && (
              <div className="glass-card overflow-hidden">
                {resolvedVideoUrl ? (
                  <div className="aspect-video bg-black">
                    {/* Use <video> for Supabase-signed URLs; <iframe> for embeds (YouTube, Vimeo, etc.) */}
                    {resolvedVideoUrl.includes("supabase") || resolvedVideoUrl.includes("blob:") ? (
                      <video
                        src={resolvedVideoUrl}
                        controls
                        controlsList="nodownload"
                        className="w-full h-full"
                        preload="metadata"
                      />
                    ) : (
                      <iframe
                        src={resolvedVideoUrl}
                        className="w-full h-full"
                        allowFullScreen
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      />
                    )}
                  </div>
                ) : (
                  <div className="aspect-video bg-[#0d0d15] flex flex-col items-center justify-center gap-4 border border-white/[0.06]">
                    <div className="w-20 h-20 rounded-full bg-[#6c63ff]/10 flex items-center justify-center">
                      <PlayCircle className="w-10 h-10 text-[#6c63ff]/40" />
                    </div>
                    <div className="text-center">
                      <p className="text-slate-400 text-sm font-medium">Video content coming soon</p>
                      <p className="text-slate-600 text-xs mt-1">This lesson doesn&apos;t have a video yet</p>
                    </div>
                  </div>
                )}
                {(lesson as any).content && (
                  <div className="p-5 border-t border-white/5">
                    <h3 className="text-white font-semibold text-sm mb-3">Lesson Notes</h3>
                    <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                      {(lesson as any).content}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Article lesson ── */}
            {lessonType === "article" && (
              <div className="glass-card p-6">
                {(lesson as any).content ? (
                  <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                    {(lesson as any).content}
                  </div>
                ) : (
                  <div className="py-10 text-center">
                    <FileText className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">Article content coming soon.</p>
                  </div>
                )}
              </div>
            )}

            {/* ── Assignment lesson ── */}
            {lessonType === "assignment" && (
              <div className="space-y-4">
                {/* Instructions panel */}
                {(lesson as any).content && (
                  <div className="glass-card p-5">
                    <h2 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
                      <Upload className="w-4 h-4 text-orange-400" /> Assignment Instructions
                    </h2>
                    <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                      {(lesson as any).content}
                    </div>
                  </div>
                )}
                {/* MCQ quiz or fallback */}
                {lessonQuiz ? (
                  <LessonMCQQuiz
                    quiz={lessonQuiz}
                    lessonId={lessonId}
                    courseId={courseId}
                    pastAttempts={lessonQuizAttempts}
                    nextLessonId={nextLessonId}
                    isLastLesson={isLastLesson}
                  />
                ) : (
                  <div className="glass-card p-5">
                    <div className="p-4 rounded-xl bg-orange-500/5 border border-orange-500/20">
                      <p className="text-orange-300 text-sm font-medium mb-1">Submission Instructions</p>
                      <p className="text-slate-400 text-xs">
                        Complete this assignment and mark it as done below. For submission-based courses, use the Assignments page to upload your work.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── Quiz lesson ── */}
            {lessonType === "quiz" && (
              <div className="space-y-4">
                {(lesson as any).content && (
                  <div className="glass-card p-5">
                    <div className="text-slate-300 text-sm leading-relaxed whitespace-pre-wrap">
                      {(lesson as any).content}
                    </div>
                  </div>
                )}
                {lessonQuiz ? (
                  <LessonMCQQuiz
                    quiz={lessonQuiz}
                    lessonId={lessonId}
                    courseId={courseId}
                    pastAttempts={lessonQuizAttempts}
                    nextLessonId={nextLessonId}
                    isLastLesson={isLastLesson}
                  />
                ) : (
                  <div className="glass-card p-6">
                    <div className="py-6 text-center">
                      <FileText className="w-10 h-10 text-yellow-400/40 mx-auto mb-3" />
                      <p className="text-slate-300 text-sm font-medium">No quiz available yet</p>
                      <p className="text-slate-500 text-xs mt-2">The instructor hasn&apos;t added quiz questions. Mark the lesson complete below.</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Navigation */}
            <div className="flex items-center gap-3">
              {prevLesson ? (
                <Link href={`/student/courses/${courseId}/lessons/${(prevLesson as any).id}`} className="flex-1">
                  <Button variant="outline" className="w-full gap-2 justify-start">
                    <ChevronLeft className="w-4 h-4 shrink-0" />
                    <span className="truncate text-left">
                      <span className="block text-[10px] text-slate-500 font-normal">Previous</span>
                      <span className="text-xs">{(prevLesson as any).title}</span>
                    </span>
                  </Button>
                </Link>
              ) : (
                <div className="flex-1" />
              )}
              {nextLesson && (
                <Link href={`/student/courses/${courseId}/lessons/${(nextLesson as any).id}`} className="flex-1">
                  <Button className="w-full gap-2 justify-end">
                    <span className="truncate text-right">
                      <span className="block text-[10px] text-white/60 font-normal">Next</span>
                      <span className="text-xs">{(nextLesson as any).title}</span>
                    </span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </Button>
                </Link>
              )}
            </div>
          </div>

          {/* ── Sidebar: course outline ── */}
          <div className="space-y-4">

            {/* Progress */}
            <div className="glass-card p-4">
              <div className="flex justify-between mb-2">
                <span className="text-white text-xs font-medium">Course Progress</span>
                <span className="text-slate-400 text-xs">{completedCount}/{totalLessons}</span>
              </div>
              <Progress value={progress} className="h-1.5 mb-2" />
              <p className="text-slate-500 text-xs">{Math.round(progress)}% complete</p>
            </div>

            {/* Mark complete — hide for MCQ lessons (passing auto-completes) */}
            {!lessonQuiz && (
              <div className="glass-card p-4">
                <LessonCompleteButton
                  lessonId={lessonId}
                  courseId={courseId}
                  isComplete={isCurrentComplete}
                />
              </div>
            )}
            {lessonQuiz && isCurrentComplete && (
              <div className="glass-card p-4 flex items-center gap-2.5">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-emerald-400 text-sm font-medium">Quiz Passed!</span>
              </div>
            )}

            {/* Lesson list */}
            <div className="glass-card overflow-hidden">
              <div className="p-3 border-b border-white/5">
                <p className="text-white text-xs font-semibold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#6c63ff]" /> Curriculum
                </p>
              </div>
              <div className="divide-y divide-white/[0.04] max-h-[60vh] overflow-y-auto">
                {lessons.map((l: any, i: number) => {
                  const isActive = l.id === lessonId;
                  const isDone = completedSet.has(l.id);
                  const LIcon = TYPE_ICON[(l as any).lesson_type ?? "video"] ?? PlayCircle;
                  return (
                    <Link
                      key={l.id}
                      href={`/student/courses/${courseId}/lessons/${l.id}`}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-3 transition-colors",
                        isActive ? "bg-[#6c63ff]/10 border-l-2 border-[#6c63ff]" : "hover:bg-white/[0.02]"
                      )}
                    >
                      <div className={cn(
                        "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                        isDone ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-slate-500"
                      )}>
                        {isDone ? <CheckCircle className="w-3 h-3" /> : <span>{i + 1}</span>}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-xs truncate",
                          isActive ? "text-white font-medium" : isDone ? "text-slate-400" : "text-slate-300"
                        )}>
                          {l.title}
                        </p>
                        <p className="text-[10px] text-slate-600 capitalize">{(l as any).lesson_type}</p>
                      </div>
                      {isDone && !isActive && <CheckCircle className="w-3 h-3 text-emerald-400 shrink-0" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
