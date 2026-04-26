import { SupabaseClient } from "@supabase/supabase-js";

// ── Talent pool with skill scores, cert counts, and completed courses ──
export async function getTalentPool(supabase: SupabaseClient) {
  // Fetch student profiles
  const { data: profiles, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, bio, skills, location, linkedin_url, github_url")
    .eq("role", "student")
    .order("full_name");

  if (profileError) { console.error("getTalentPool profiles:", profileError.message); return []; }
  if (!profiles?.length) return [];

  const ids = profiles.map((p) => p.id);

  // Fetch certifications counts per student
  const { data: certs } = await supabase
    .from("certifications")
    .select("student_id, course_id")
    .in("student_id", ids);

  // Fetch enrollments with course info (to know which courses each student completed)
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("student_id, course_id, progress, completed_at, courses(id, title)")
    .in("student_id", ids);

  // Fetch skill scores
  const { data: skillScores } = await supabase
    .from("skill_scores")
    .select("student_id, skill_name, score")
    .in("student_id", ids);

  // Aggregate per student
  const certMap: Record<string, number> = {};
  for (const c of certs ?? []) {
    certMap[c.student_id] = (certMap[c.student_id] ?? 0) + 1;
  }

  const enrollMap: Record<string, number> = {};
  const completedCoursesMap: Record<string, { id: string; title: string }[]> = {};
  for (const e of (enrollments ?? []) as any[]) {
    enrollMap[e.student_id] = (enrollMap[e.student_id] ?? 0) + 1;
    // A course is "completed" when progress === 100 or completed_at is set
    if (e.completed_at || e.progress >= 100) {
      if (!completedCoursesMap[e.student_id]) completedCoursesMap[e.student_id] = [];
      const courseInfo = e.courses;
      if (courseInfo) {
        completedCoursesMap[e.student_id].push({ id: courseInfo.id, title: courseInfo.title });
      }
    }
  }

  const scoresMap: Record<string, { skill_name: string; score: number }[]> = {};
  for (const s of skillScores ?? []) {
    if (!scoresMap[s.student_id]) scoresMap[s.student_id] = [];
    scoresMap[s.student_id].push({ skill_name: s.skill_name, score: s.score });
  }

  return profiles.map((p) => {
    const scores = scoresMap[p.id] ?? [];
    const avgScore = scores.length
      ? Math.round(scores.reduce((a, b) => a + b.score, 0) / scores.length)
      : 0;
    return {
      ...p,
      certifications_count: certMap[p.id] ?? 0,
      enrollments_count:    enrollMap[p.id] ?? 0,
      avg_score:            avgScore,
      skill_scores:         scores.sort((a, b) => b.score - a.score),
      completed_courses:    completedCoursesMap[p.id] ?? [],
    };
  });
}

// ── Unique skill list (for filter dropdown) ────────────────────────────
export async function getAllSkillTags(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("profiles")
    .select("skills")
    .eq("role", "student");

  const tags = new Set<string>();
  for (const row of data ?? []) {
    for (const s of row.skills ?? []) tags.add(s);
  }
  return Array.from(tags).sort();
}

// ── All published courses (for "completed course" filter) ──────────────
export async function getAllPublishedCourses(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("courses")
    .select("id, title")
    .eq("is_published", true)
    .order("title");
  return (data ?? []) as { id: string; title: string }[];
}
