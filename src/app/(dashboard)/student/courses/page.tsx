import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TopBar } from "@/components/layout/TopBar";
import { CoursesSearchableList } from "@/components/student/CoursesSearchableList";

export const metadata: Metadata = { title: "Courses | Student" };

// Case-insensitive tag overlap count
function matchScore(courseTags: string[], goals: string[]): number {
  if (!goals.length || !courseTags.length) return 0;
  const goalSet = new Set(goals.map((g) => g.toLowerCase()));
  return courseTags.filter((t) => goalSet.has(t.toLowerCase())).length;
}

function matchingTags(courseTags: string[], goals: string[]): string[] {
  const goalSet = new Set(goals.map((g) => g.toLowerCase()));
  return courseTags.filter((t) => goalSet.has(t.toLowerCase()));
}

export default async function StudentCoursesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Student profile — fetch learning_goals for recommendations
  const { data: profile } = await supabase
    .from("profiles")
    .select("learning_goals")
    .eq("id", user.id)
    .single();

  const learningGoals: string[] = (profile as any)?.learning_goals ?? [];

  // Enrolled courses with progress
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select(`
      id, progress, enrolled_at, completed_at,
      courses (
        id, title, slug, thumbnail_url, level, tags,
        duration_hours, description,
        lessons ( id )
      )
    `)
    .eq("student_id", user.id)
    .order("enrolled_at", { ascending: false });

  // All published courses
  const { data: allCourses } = await supabase
    .from("courses")
    .select("id, title, slug, thumbnail_url, level, tags, duration_hours, description")
    .eq("is_published", true)
    .order("created_at", { ascending: false });

  const enrolledIds = new Set((enrollments ?? []).map((e: any) => e.courses?.id));
  const unenrolled = (allCourses ?? []).filter((c: any) => !enrolledIds.has(c.id));

  // Split into recommended (tag match) + rest
  const withScore = unenrolled.map((c: any) => ({
    ...c,
    _score:       matchScore(c.tags ?? [], learningGoals),
    _matchingTags: matchingTags(c.tags ?? [], learningGoals),
  }));

  const recommended = withScore
    .filter((c: any) => c._score > 0)
    .sort((a: any, b: any) => b._score - a._score);

  const recommendedIds = new Set(recommended.map((c: any) => c.id));
  const available = unenrolled.filter((c: any) => !recommendedIds.has(c.id));

  return (
    <div className="flex flex-col">
      <TopBar title="Courses" subtitle="Track progress and explore new learning paths" />
      <div className="flex-1 p-6">
        <CoursesSearchableList
          enrollments={(enrollments ?? []) as any}
          recommended={recommended as any}
          available={available as any}
          learningGoals={learningGoals}
          userId={user.id}
        />
      </div>
    </div>
  );
}
