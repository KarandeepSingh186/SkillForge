import { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import {
  getAdminStats,
  getRecentSubmissions,
  getCoursesWithStats,
  getEnrollmentTrend,
} from "@/lib/queries/admin";
import { TopBar } from "@/components/layout/TopBar";
import { StatCardItem } from "@/components/student/StatsWidget";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Users, BookOpen, ClipboardList, Award,
  PlusCircle, TrendingUp, Eye, Clock,
  CheckCircle, XCircle, ArrowRight,
} from "lucide-react";
import { timeAgo } from "@/lib/utils";

export const metadata: Metadata = { title: "Admin Dashboard" };

const STATUS_CONFIG = {
  pending:  { label: "Pending",  icon: Clock,       cls: "status-pending"  },
  approved: { label: "Approved", icon: CheckCircle, cls: "status-approved" },
  rejected: { label: "Rejected", icon: XCircle,     cls: "status-rejected" },
};

export default async function AdminDashboard() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [stats, recentSubs, courses, trendData] = await Promise.all([
    getAdminStats(supabase),
    getRecentSubmissions(supabase, 6),
    getCoursesWithStats(supabase),
    getEnrollmentTrend(supabase),
  ]);

  // Normalise trend to 0–100 scale for bar heights
  const trendMax = Math.max(...trendData, 1);
  const trendBars = trendData.map((v) => Math.round((v / trendMax) * 100));

  return (
    <div className="flex flex-col">
      <TopBar
        title="Admin Dashboard"
        subtitle="Manage courses, review submissions, monitor users"
        actions={
          <Link href="/admin/courses/new">
            <Button size="sm"><PlusCircle className="w-3.5 h-3.5" /> New Course</Button>
          </Link>
        }
      />

      <div className="flex-1 p-6 space-y-6">

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCardItem stat={{ label: "Total Students", value: stats.totalStudents.toLocaleString(), icon: "Users",         color: "primary", iconNode: <Users className="w-5 h-5" />        }} delay={0}   />
          <StatCardItem stat={{ label: "Active Courses",  value: stats.activeCourses,                  icon: "BookOpen",     color: "accent",  iconNode: <BookOpen className="w-5 h-5" />     }} delay={80}  />
          <StatCardItem stat={{ label: "Review Queue",    value: stats.pendingReviews, delta: stats.pendingReviews > 0 ? `${stats.pendingReviews} new` : "All clear", deltaType: stats.pendingReviews > 0 ? "neutral" : "positive", icon: "ClipboardList", color: "warning", iconNode: <ClipboardList className="w-5 h-5" /> }} delay={160} />
          <StatCardItem stat={{ label: "Certs Issued",    value: stats.totalCerts.toLocaleString(),     icon: "Award",        color: "success", iconNode: <Award className="w-5 h-5" />        }} delay={240} />
        </div>

        {/* Main grid */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* Recent submissions (2/3) */}
          <div className="xl:col-span-2 glass-card p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-white font-semibold">Recent Submissions</h2>
                <p className="text-slate-400 text-xs mt-0.5">
                  {stats.pendingReviews} awaiting review
                </p>
              </div>
              <Link href="/admin/submissions">
                <Button variant="outline" size="sm" className="text-xs">
                  View All <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            </div>

            {recentSubs.length === 0 ? (
              <div className="py-12 text-center">
                <CheckCircle className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 text-sm">No submissions yet.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/5">
                      {["Student", "Course", "Submitted", "Score", "Status", ""].map((h) => (
                        <th key={h} className="pb-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider px-2 first:pl-0 last:text-right">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {recentSubs.map((sub: any, i: number) => {
                      const cfg = STATUS_CONFIG[sub.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending;
                      const Icon = cfg.icon;
                      const student = sub.profiles;
                      const course = sub.lessons?.courses;
                      return (
                        <tr key={sub.id} className="group hover:bg-white/[0.02] transition-colors animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                          <td className="py-3 pr-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#6c63ff] to-[#8b5cf6] flex items-center justify-center text-white text-xs font-bold shrink-0">
                                {(student?.full_name ?? "?").split(" ").map((n: string) => n[0]).join("").slice(0,2)}
                              </div>
                              <span className="text-slate-200 font-medium text-xs truncate max-w-[100px]">
                                {student?.full_name ?? "Unknown"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-slate-400 text-xs truncate max-w-[130px]">
                            {course?.title ?? sub.lessons?.title ?? "—"}
                          </td>
                          <td className="py-3 px-2 text-slate-500 text-xs whitespace-nowrap">
                            {timeAgo(sub.submitted_at)}
                          </td>
                          <td className="py-3 px-2 text-center">
                            {sub.score != null
                              ? <span className="text-white text-xs font-bold">{sub.score}</span>
                              : <span className="text-slate-600 text-xs">—</span>
                            }
                          </td>
                          <td className="py-3 px-2">
                            <span className={cfg.cls}>
                              <Icon className="w-3 h-3" />{cfg.label}
                            </span>
                          </td>
                          <td className="py-3 pl-2 text-right">
                            {sub.status === "pending" && (
                              <Link href={`/admin/submissions`}>
                                <Button variant="accent" size="sm" className="text-[10px] h-7 px-2.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Eye className="w-3 h-3" /> Review
                                </Button>
                              </Link>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Course list (1/3) */}
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-white font-semibold">Courses</h2>
              <Link href="/admin/courses">
                <Button variant="ghost" size="sm" className="text-xs text-[#6c63ff]">
                  Manage <ArrowRight className="w-3 h-3 ml-1" />
                </Button>
              </Link>
            </div>

            {courses.length === 0 ? (
              <div className="py-8 text-center">
                <BookOpen className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                <p className="text-slate-400 text-sm">No courses yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {courses.slice(0, 5).map((course: any, i: number) => (
                  <div key={course.id}
                    className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:border-[#6c63ff]/25 hover:bg-white/[0.05] transition-all group animate-fade-in"
                    style={{ animationDelay: `${i * 80}ms` }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-slate-200 text-xs font-medium leading-snug">{course.title}</p>
                      <Badge variant={course.is_published ? "success" : "secondary"} className="shrink-0 text-[10px]">
                        {course.is_published ? "Live" : "Draft"}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-slate-500">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" />{course.enrollment_count}</span>
                      <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" />{course.lesson_count} lessons</span>
                      <Link href={`/admin/courses`} className="ml-auto text-[#6c63ff] opacity-0 group-hover:opacity-100 transition-opacity font-medium">
                        Edit →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Link href="/admin/courses/new" className="block mt-4">
              <Button variant="outline" size="sm" className="w-full text-xs border-dashed">
                <PlusCircle className="w-3.5 h-3.5" /> Create New Course
              </Button>
            </Link>
          </div>
        </div>

        {/* Enrollment trend */}
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-white font-semibold">Enrollment Trend</h2>
              <p className="text-slate-400 text-xs mt-0.5">Last 30 days</p>
            </div>
            {trendData.length > 0 && (
              <div className="flex items-center gap-1.5 text-emerald-400 text-sm font-medium">
                <TrendingUp className="w-4 h-4" />
                {trendData.reduce((a, b) => a + b, 0)} enrollments
              </div>
            )}
          </div>
          {trendBars.every((v) => v === 0) ? (
            <div className="h-24 flex items-center justify-center text-slate-500 text-sm">
              No enrollment data yet
            </div>
          ) : (
            <>
              <div className="flex items-end gap-1.5 h-24">
                {trendBars.map((v, i) => (
                  <div key={i} className="flex-1 rounded-sm transition-all duration-500 cursor-pointer hover:opacity-80"
                    style={{
                      height: `${Math.max(v, 4)}%`,
                      background: `linear-gradient(180deg, #6c63ff ${100 - v}%, #00d4ff 100%)`,
                      opacity: 0.4 + (i / 30) * 0.6,
                    }}
                    title={`Day ${i + 1}: ${trendData[i]} enrollments`}
                  />
                ))}
              </div>
              <div className="flex justify-between text-[10px] text-slate-600 mt-2">
                <span>30 days ago</span><span>15 days ago</span><span>Today</span>
              </div>
            </>
          )}
        </div>

      </div>
    </div>
  );
}
