import { SupabaseClient } from "@supabase/supabase-js";

// ── Enrollments with full course details ─────────────────────────────
export async function getStudentEnrollments(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("enrollments")
    .select(`
      id, progress, enrolled_at, completed_at,
      courses (
        id, title, slug, thumbnail_url, level, tags,
        duration_hours, is_published,
        lessons ( id )
      )
    `)
    .eq("student_id", userId)
    .order("enrolled_at", { ascending: false });

  if (error) { console.error("getStudentEnrollments:", error.message); return []; }
  return data ?? [];
}

// ── Certifications ────────────────────────────────────────────────────
export async function getStudentCertifications(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("certifications")
    .select(`
      id, issued_at, certificate_url,
      courses ( id, title, level, thumbnail_url )
    `)
    .eq("student_id", userId)
    .order("issued_at", { ascending: false });

  if (error) { console.error("getStudentCertifications:", error.message); return []; }
  return data ?? [];
}

// ── Skill scores ──────────────────────────────────────────────────────
export async function getStudentSkillScores(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("skill_scores")
    .select("skill_name, score")
    .eq("student_id", userId)
    .order("score", { ascending: false })
    .limit(8);

  if (error) { console.error("getStudentSkillScores:", error.message); return []; }
  return data ?? [];
}

// ── Submissions (for the student) ─────────────────────────────────────
export async function getStudentSubmissions(supabase: SupabaseClient, userId: string) {
  const { data, error } = await supabase
    .from("submissions")
    .select(`
      id, status, score, feedback, submitted_at, file_name, file_size, file_type,
      lessons (
        id, title,
        courses ( id, title )
      )
    `)
    .eq("student_id", userId)
    .order("submitted_at", { ascending: false });

  if (error) { console.error("getStudentSubmissions:", error.message); return []; }
  return data ?? [];
}

// ── Dashboard stats ───────────────────────────────────────────────────
export async function getStudentStats(supabase: SupabaseClient, userId: string) {
  const [enrollRes, certRes, subRes] = await Promise.all([
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("student_id", userId),
    supabase.from("certifications").select("id", { count: "exact", head: true }).eq("student_id", userId),
    supabase.from("submissions").select("status, score").eq("student_id", userId),
  ]);

  const submissions = subRes.data ?? [];
  const pendingCount = submissions.filter((s) => s.status === "pending").length;
  const scores = submissions.filter((s) => s.status === "approved" && s.score != null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const avgScore = scores.length ? Math.round(scores.reduce((a: number, b: any) => a + b.score, 0) / scores.length) : null;

  return {
    enrolledCourses: enrollRes.count ?? 0,
    certificates: certRes.count ?? 0,
    totalSubmissions: submissions.length,
    pendingSubmissions: pendingCount,
    avgScore,
  };
}

// ── Recent activity (merged from multiple tables) ─────────────────────
export async function getStudentActivity(supabase: SupabaseClient, userId: string) {
  const [subRes, enrollRes, certRes] = await Promise.all([
    supabase
      .from("submissions")
      .select("id, status, score, submitted_at, lessons(title)")
      .eq("student_id", userId)
      .order("submitted_at", { ascending: false })
      .limit(5),
    supabase
      .from("enrollments")
      .select("id, enrolled_at, courses(title)")
      .eq("student_id", userId)
      .order("enrolled_at", { ascending: false })
      .limit(3),
    supabase
      .from("certifications")
      .select("id, issued_at, courses(title)")
      .eq("student_id", userId)
      .order("issued_at", { ascending: false })
      .limit(3),
  ]);

  const items: { id: string; type: string; message: string; time: string }[] = [];

  for (const s of subRes.data ?? []) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lesson = (s.lessons as any)?.title ?? "a lesson";
    items.push({
      id: `sub-${s.id}`,
      type: s.status === "approved" ? "review" : "submission",
      message: s.status === "approved"
        ? `Assignment scored ${s.score}/100 — ${lesson}`
        : s.status === "rejected"
        ? `Assignment rejected — ${lesson}. Please resubmit.`
        : `Submitted assignment for "${lesson}" — awaiting review`,
      time: s.submitted_at,
    });
  }
  for (const e of enrollRes.data ?? []) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const course = (e.courses as any)?.title ?? "a course";
    items.push({ id: `enroll-${e.id}`, type: "enrollment", message: `Enrolled in "${course}"`, time: e.enrolled_at });
  }
  for (const c of certRes.data ?? []) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const course = (c.courses as any)?.title ?? "a course";
    items.push({ id: `cert-${c.id}`, type: "certification", message: `Certificate issued for "${course}"`, time: c.issued_at });
  }

  return items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime()).slice(0, 8);
}
