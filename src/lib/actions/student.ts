"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

/**
 * Mark a lesson as complete for the current student.
 * Upserts a lesson_progress row, then recalculates and updates
 * the parent enrollment's progress percentage.
 * On 100% completion, issues a certification and updates skill scores.
 */
export async function markLessonComplete(
  lessonId: string,
  courseId: string
): Promise<{ success: boolean; newProgress?: number; certified?: boolean; courseTitle?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    // 1. Upsert lesson_progress — mark as completed
    const { error: lpError } = await supabase.from("lesson_progress").upsert(
      {
        student_id:   user.id,
        lesson_id:    lessonId,
        completed:    true,
        watch_pct:    100,
        completed_at: new Date().toISOString(),
      },
      { onConflict: "student_id,lesson_id" }
    );

    if (lpError) return { success: false, error: lpError.message };

    // 2. Get all lesson IDs for this course
    const { data: courseLessons } = await supabase
      .from("lessons")
      .select("id")
      .eq("course_id", courseId);

    const courseLessonIds = (courseLessons ?? []).map((l: any) => l.id);
    const total = courseLessonIds.length;

    if (total === 0) return { success: true, newProgress: 0 };

    // 3. Count how many of those lessons the student has completed
    const { data: completedRows } = await supabase
      .from("lesson_progress")
      .select("lesson_id")
      .eq("student_id", user.id)
      .eq("completed", true)
      .in("lesson_id", courseLessonIds);

    const completedCount = completedRows?.length ?? 0;

    // 4. Calculate new progress %
    const newProgress = Math.round((completedCount / total) * 100);

    // 5. Update enrollment progress
    const updateData: Record<string, unknown> = { progress: newProgress };
    if (newProgress >= 100) {
      updateData.completed_at = new Date().toISOString();
    }

    await supabase
      .from("enrollments")
      .update(updateData)
      .eq("student_id", user.id)
      .eq("course_id", courseId);

    // 6. On 100% completion: issue cert + update skill scores
    let justCertified = false;
    let courseTitle: string | undefined;

    if (newProgress >= 100) {
      // Check if cert already issued
      const { data: existingCert } = await supabase
        .from("certifications")
        .select("id")
        .eq("student_id", user.id)
        .eq("course_id", courseId)
        .maybeSingle();

      if (!existingCert) {
        await supabase.from("certifications").insert({
          student_id: user.id,
          course_id:  courseId,
        });
        justCertified = true;

        // Fetch course title + tags to update skill scores
        const { data: courseData } = await supabase
          .from("courses")
          .select("title, tags")
          .eq("id", courseId)
          .single();

        courseTitle = courseData?.title;

        if (courseData?.tags?.length) {
          // Upsert skill scores for each tag (score 85 if not already higher)
          for (const tag of courseData.tags) {
            const { data: existing } = await supabase
              .from("skill_scores")
              .select("score")
              .eq("student_id", user.id)
              .eq("skill_name", tag)
              .maybeSingle();

            const newScore = Math.max(85, existing?.score ?? 0);
            await supabase.from("skill_scores").upsert(
              { student_id: user.id, skill_name: tag, score: newScore },
              { onConflict: "student_id,skill_name" }
            );
          }

          // Merge tags into the student's skills array on their profile
          const { data: profile } = await supabase
            .from("profiles")
            .select("skills")
            .eq("id", user.id)
            .single();

          const existingSkills: string[] = profile?.skills ?? [];
          const merged = Array.from(new Set([...existingSkills, ...courseData.tags]));
          await supabase
            .from("profiles")
            .update({ skills: merged })
            .eq("id", user.id);
        }
      }
    }

    revalidatePath(`/student/courses/${courseId}`);
    revalidatePath(`/student/courses/${courseId}/lessons/${lessonId}`);
    revalidatePath("/student");
    revalidatePath("/student/certificates");
    revalidatePath("/corporate/talent");

    return { success: true, newProgress, certified: justCertified, courseTitle };
  } catch (err: any) {
    console.error("markLessonComplete error:", err);
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}
