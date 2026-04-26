import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { CourseEditor } from "@/components/admin/CourseEditor";
import { TopBar } from "@/components/layout/TopBar";
import { Button } from "@/components/ui/button";
import { ChevronLeft } from "lucide-react";

export const metadata: Metadata = { title: "Edit Course | Admin" };

export default async function CourseEditPage({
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

  // Verify admin role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/student");

  // Fetch course metadata
  const { data: course } = await supabase
    .from("courses")
    .select(
      "id, title, description, level, duration_hours, tags, is_published, thumbnail_url"
    )
    .eq("id", courseId)
    .single();

  if (!course) notFound();

  // Fetch lessons ordered by position
  const { data: lessonsRaw } = await supabase
    .from("lessons")
    .select(
      "id, title, lesson_type, order_index, duration_secs, content, video_url, is_preview"
    )
    .eq("course_id", courseId)
    .order("order_index", { ascending: true });

  const lessons = (lessonsRaw ?? []).map((l: any) => ({
    id:           l.id,
    title:        l.title,
    lesson_type:  l.lesson_type ?? "video",
    order_index:  l.order_index ?? 0,
    duration_secs: l.duration_secs ?? 0,
    content:      l.content ?? null,
    video_url:    l.video_url ?? null,
    is_preview:   l.is_preview ?? false,
  }));

  return (
    <div className="flex flex-col">
      <TopBar
        title="Edit Course"
        subtitle={course.title}
        actions={
          <Link href="/admin/courses">
            <Button variant="outline" size="sm" className="gap-1.5">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Courses
            </Button>
          </Link>
        }
      />
      <div className="flex-1 p-6">
        <CourseEditor
          courseId={courseId}
          initialCourse={{
            title:          course.title,
            description:    course.description ?? null,
            level:          (course.level as "beginner" | "intermediate" | "advanced") ?? "beginner",
            duration_hours: course.duration_hours ?? 0,
            tags:           course.tags ?? [],
            is_published:   course.is_published ?? false,
            thumbnail_url:  course.thumbnail_url ?? null,
          }}
          initialLessons={lessons}
        />
      </div>
    </div>
  );
}
