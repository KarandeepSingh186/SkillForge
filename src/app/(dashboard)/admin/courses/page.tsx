import { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCoursesWithStats } from "@/lib/queries/admin";
import { TopBar } from "@/components/layout/TopBar";
import { Button } from "@/components/ui/button";
import { AdminCoursesSearch } from "@/components/admin/AdminCoursesSearch";
import {
  BookOpen,
  Plus,
  Globe,
  EyeOff,
  LayoutGrid,
  PlayCircle,
} from "lucide-react";

export const metadata: Metadata = { title: "Courses | Admin" };

export default async function AdminCoursesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const courses = await getCoursesWithStats(supabase);

  const published = courses.filter((c: any) => c.is_published).length;
  const drafts = courses.length - published;

  return (
    <div className="flex flex-col">
      <TopBar
        title="Course Manager"
        subtitle="Create, manage and publish learning content"
        actions={
          <Link href="/admin/courses/new">
            <Button size="sm" className="gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Course
            </Button>
          </Link>
        }
      />
      <div className="flex-1 p-6 space-y-6">

        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total Courses",  value: courses.length, icon: LayoutGrid,  color: "text-[#6c63ff]",   bg: "bg-[#6c63ff]/10"   },
            { label: "Published",      value: published,      icon: Globe,        color: "text-emerald-400", bg: "bg-emerald-500/10" },
            { label: "Drafts",         value: drafts,         icon: EyeOff,       color: "text-yellow-400",  bg: "bg-yellow-500/10"  },
            { label: "Total Lessons",  value: courses.reduce((sum: number, c: any) => sum + c.lesson_count, 0), icon: PlayCircle, color: "text-[#00d4ff]", bg: "bg-[#00d4ff]/10" },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="glass-card p-4 flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${stat.bg}`}>
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                  <p className="text-slate-400 text-xs">{stat.label}</p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Course cards */}
        {courses.length === 0 ? (
          <div className="glass-card py-20 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-[#6c63ff]/10 flex items-center justify-center mx-auto mb-4">
              <BookOpen className="w-8 h-8 text-[#6c63ff]/30" />
            </div>
            <p className="text-slate-300 font-medium">No courses yet</p>
            <p className="text-slate-500 text-sm mt-1 mb-6">Create your first course to get started</p>
            <Link href="/admin/courses/new">
              <Button><Plus className="w-4 h-4" /> Create Course</Button>
            </Link>
          </div>
        ) : (
          <AdminCoursesSearch courses={courses as any} />
        )}
      </div>
    </div>
  );
}
