import { SupabaseClient } from "@supabase/supabase-js";

// ── Dashboard summary stats ───────────────────────────────────────────
export async function getAdminStats(supabase: SupabaseClient) {
  const [studentsRes, coursesRes, pendingRes, certsRes] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("is_published", true),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
    supabase.from("certifications").select("id", { count: "exact", head: true }),
  ]);

  return {
    totalStudents: studentsRes.count ?? 0,
    activeCourses: coursesRes.count ?? 0,
    pendingReviews: pendingRes.count ?? 0,
    totalCerts: certsRes.count ?? 0,
  };
}

// ── Recent submissions with student + course info ─────────────────────
export async function getRecentSubmissions(supabase: SupabaseClient, limit = 8) {
  const { data, error } = await supabase
    .from("submissions")
    .select(`
      id, status, score, submitted_at, file_name,
      profiles:student_id ( id, full_name, email, avatar_url ),
      lessons (
        id, title,
        courses ( id, title )
      )
    `)
    .order("submitted_at", { ascending: false })
    .limit(limit);

  if (error) { console.error("getRecentSubmissions:", error.message); return []; }
  return data ?? [];
}

// ── All submissions for review queue ─────────────────────────────────
export async function getAllSubmissions(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("submissions")
    .select(`
      id, status, score, feedback, submitted_at, reviewed_at,
      file_name, file_size, file_type, file_path,
      profiles:student_id ( id, full_name, email, avatar_url ),
      lessons (
        id, title,
        courses ( id, title )
      )
    `)
    .order("submitted_at", { ascending: false });

  if (error) { console.error("getAllSubmissions:", error.message); return []; }
  return data ?? [];
}

// ── Courses with enrollment counts + quiz status ───────────────────────
export async function getCoursesWithStats(supabase: SupabaseClient) {
  const { data: courses, error } = await supabase
    .from("courses")
    .select(`
      id, title, slug, level, tags, duration_hours, is_published, created_at, thumbnail_url,
      lessons ( id ),
      enrollments ( id ),
      quizzes ( id )
    `)
    .order("created_at", { ascending: false });

  if (error) { console.error("getCoursesWithStats:", error.message); return []; }
  return (courses ?? []).map((c) => ({
    ...c,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    lesson_count: (c.lessons as any[])?.length ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    enrollment_count: (c.enrollments as any[])?.length ?? 0,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    has_quiz: ((c.quizzes as any[])?.length ?? 0) > 0,
  }));
}

// ── All users (admin view) ────────────────────────────────────────────
export async function getAllUsers(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, skills, location, created_at, avatar_url")
    .order("created_at", { ascending: false });

  if (error) { console.error("getAllUsers:", error.message); return []; }
  return data ?? [];
}

// ── Review a submission ───────────────────────────────────────────────
export async function reviewSubmission(
  supabase: SupabaseClient,
  submissionId: string,
  decision: "approved" | "rejected",
  score: number | null,
  feedback: string,
  reviewerId: string
) {
  const { error } = await supabase
    .from("submissions")
    .update({
      status: decision,
      score: score ?? null,
      feedback: feedback || null,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", submissionId);

  if (error) throw new Error(error.message);
}

// ── Enrollment trend (last 30 days) ──────────────────────────────────
export async function getEnrollmentTrend(supabase: SupabaseClient) {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
  const { data, error } = await supabase
    .from("enrollments")
    .select("enrolled_at")
    .gte("enrolled_at", thirtyDaysAgo)
    .order("enrolled_at", { ascending: true });

  if (error) { console.error("getEnrollmentTrend:", error.message); return []; }

  // Group by day → array of 30 day-counts
  const counts: Record<string, number> = {};
  for (let i = 0; i < 30; i++) {
    const d = new Date(Date.now() - (29 - i) * 86400000);
    const key = d.toISOString().slice(0, 10);
    counts[key] = 0;
  }
  for (const row of data ?? []) {
    const key = row.enrolled_at.slice(0, 10);
    if (key in counts) counts[key]++;
  }
  return Object.values(counts);
}
