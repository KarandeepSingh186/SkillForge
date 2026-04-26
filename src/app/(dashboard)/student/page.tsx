import { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  getStudentStats,
  getStudentEnrollments,
  getStudentSkillScores,
  getStudentActivity,
} from "@/lib/queries/student";
import { TopBar } from "@/components/layout/TopBar";
import { StatCardItem } from "@/components/student/StatsWidget";
import { CourseProgressList } from "@/components/student/CourseProgress";
import { ActivityFeed } from "@/components/student/ActivityFeed";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen, Award, TrendingUp, FileCheck,
  Clock, ArrowRight, Plus, Flame, Target,
} from "lucide-react";
import type { CourseWithEnrollment, ActivityItem } from "@/lib/types";

export const metadata: Metadata = { title: "Student Dashboard" };

export default async function StudentDashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // ── Parallel data fetch ──────────────────────────────────────────
  const [stats, enrollmentsRaw, skillScores, activityRaw] = await Promise.all([
    getStudentStats(supabase, user.id),
    getStudentEnrollments(supabase, user.id),
    getStudentSkillScores(supabase, user.id),
    getStudentActivity(supabase, user.id),
  ]);

  // ── Shape enrollments → CourseWithEnrollment ─────────────────────
  const courses: CourseWithEnrollment[] = enrollmentsRaw.map((e: any) => ({
    id: e.courses?.id ?? "",
    title: e.courses?.title ?? "Untitled",
    slug: e.courses?.slug ?? "",
    description: null,
    thumbnail_url: e.courses?.thumbnail_url ?? null,
    level: e.courses?.level ?? "beginner",
    tags: e.courses?.tags ?? [],
    duration_hours: e.courses?.duration_hours ?? 0,
    is_published: e.courses?.is_published ?? true,
    created_by: null,
    created_at: "",
    updated_at: "",
    enrollment: {
      id: e.id,
      student_id: user.id,
      course_id: e.courses?.id ?? "",
      enrolled_at: e.enrolled_at,
      completed_at: e.completed_at,
      progress: e.progress ?? 0,
    },
    lesson_count: e.courses?.lessons?.length ?? 0,
  }));

  // ── Shape activity ────────────────────────────────────────────────
  const activity: ActivityItem[] = activityRaw.map((a: any) => ({
    id: a.id,
    type: a.type as ActivityItem["type"],
    message: a.message,
    time: a.time,
  }));

  // ── Skill score colours ──────────────────────────────────────────
  const SKILL_COLORS = [
    "from-[#6c63ff] to-[#8b5cf6]",
    "from-[#00d4ff] to-blue-400",
    "from-emerald-500 to-emerald-400",
    "from-blue-500 to-blue-400",
    "from-purple-500 to-purple-400",
    "from-yellow-500 to-orange-400",
    "from-pink-500 to-rose-400",
    "from-cyan-500 to-teal-400",
  ];

  const greeting = getGreeting();

  return (
    <div className="flex flex-col">
      <TopBar
        title="Student Dashboard"
        subtitle={`${greeting} — Keep the momentum going!`}
        actions={
          <Link href="/student/courses">
            <Button size="sm" variant="accent">
              <Plus className="w-3.5 h-3.5" /> Browse Courses
            </Button>
          </Link>
        }
      />

      <div className="flex-1 p-6 space-y-6">

        {/* ── Stats ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCardItem stat={{ label: "Enrolled Courses",  value: stats.enrolledCourses,              delta: "+1",           deltaType: "positive", icon: "BookOpen",  color: "primary", iconNode: <BookOpen className="w-5 h-5" />  }} delay={0}   />
          <StatCardItem stat={{ label: "Certificates",      value: stats.certificates,                  delta: "+2",           deltaType: "positive", icon: "Award",     color: "success", iconNode: <Award className="w-5 h-5" />    }} delay={80}  />
          <StatCardItem stat={{ label: "Avg Score",         value: stats.avgScore != null ? `${stats.avgScore}%` : "N/A", delta: stats.avgScore ? "+6%" : undefined, deltaType: "positive", icon: "TrendingUp",color: "accent",  iconNode: <TrendingUp className="w-5 h-5" />}} delay={160} />
          <StatCardItem stat={{ label: "Submissions",       value: stats.totalSubmissions,              delta: stats.pendingSubmissions ? `${stats.pendingSubmissions} pending` : "All reviewed", deltaType: "neutral", icon: "FileCheck",color: "warning", iconNode: <FileCheck className="w-5 h-5" /> }} delay={240} />
        </div>

        {/* ── Main grid ── */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Left: courses (2/3) */}
          <div className="xl:col-span-2 space-y-6">

            {/* In-progress courses */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-white font-semibold text-base">Courses</h2>
                  <p className="text-slate-400 text-xs mt-0.5">Continue where you left off</p>
                </div>
                <Link href="/student/courses">
                  <Button variant="ghost" size="sm" className="text-[#6c63ff] text-xs">
                    View all <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </Link>
              </div>
              {courses.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <BookOpen className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-slate-400 text-sm">You haven't enrolled in any courses yet.</p>
                  <Link href="/student/courses">
                    <Button size="sm" variant="outline">Browse Courses</Button>
                  </Link>
                </div>
              ) : (
                <CourseProgressList courses={courses} />
              )}
            </div>

            {/* Weekly streak (static UI — can be made dynamic with a streak table) */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-orange-500/10">
                    <Flame className="w-4 h-4 text-orange-400" />
                  </div>
                  <div>
                    <h2 className="text-white font-semibold text-sm">Weekly Goal</h2>
                    <p className="text-slate-400 text-xs">Complete 5 lessons this week</p>
                  </div>
                </div>
                <span className="text-orange-400 font-bold text-xl">🔥</span>
              </div>
              <div className="p-3 rounded-xl bg-orange-500/5 border border-orange-500/15 flex items-center gap-3">
                <Target className="w-4 h-4 text-orange-400 shrink-0" />
                <div className="flex-1">
                  <p className="text-orange-300 text-xs font-medium">
                    {stats.enrolledCourses} course{stats.enrolledCourses !== 1 ? "s" : ""} enrolled
                  </p>
                  <Progress
                    value={Math.min((stats.totalSubmissions / 5) * 100, 100)}
                    className="h-1 mt-1.5"
                    indicatorClassName="from-orange-400 to-yellow-400"
                  />
                </div>
                <span className="text-orange-400 text-xs font-bold">
                  {Math.min(stats.totalSubmissions, 5)}/5
                </span>
              </div>
            </div>
          </div>

          {/* Right: skills + activity */}
          <div className="space-y-6">

            {/* Skill scores */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-5">
                <h2 className="text-white font-semibold text-sm">Skill Scores</h2>
                <Badge variant="default" className="text-[10px]">
                  {skillScores.length} skills
                </Badge>
              </div>
              {skillScores.length === 0 ? (
                <p className="text-slate-500 text-sm text-center py-4">
                  No skill scores yet. Complete assignments to build your profile.
                </p>
              ) : (
                <div className="space-y-4">
                  {skillScores.map((s: any, i: number) => (
                    <div key={s.skill_name} className="animate-fade-in" style={{ animationDelay: `${i * 80}ms` }}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-slate-300 text-xs font-medium">{s.skill_name}</span>
                        <span className="text-white text-xs font-bold">{s.score}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${SKILL_COLORS[i % SKILL_COLORS.length]} transition-all duration-1000`}
                          style={{ width: `${s.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent activity */}
            <div className="glass-card p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-white font-semibold text-sm">Recent Activity</h2>
                <Clock className="w-4 h-4 text-slate-500" />
              </div>
              <ActivityFeed activities={activity} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}
