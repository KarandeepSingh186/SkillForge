"use server";

import { createServiceClient } from "@/lib/supabase/service";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// ── Issue a certificate when course is 100% complete ──────────
export async function issueCertificate(
  courseId: string
): Promise<{ success: boolean; certId?: string; error?: string; alreadyExists?: boolean }> {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false, error: "Not authenticated." };

    const service = createServiceClient();

    // Check enrollment and progress
    const { data: enrollment } = await service
      .from("enrollments")
      .select("id, progress, completed_at")
      .eq("student_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle();

    if (!enrollment) return { success: false, error: "Not enrolled in this course." };

    // Check if cert already exists
    const { data: existing } = await service
      .from("certifications")
      .select("id")
      .eq("student_id", user.id)
      .eq("course_id", courseId)
      .maybeSingle();

    if (existing) {
      return { success: true, certId: existing.id, alreadyExists: true };
    }

    // Verify all lessons are complete (or enrollment is 100%)
    const { data: allLessons } = await service
      .from("lessons")
      .select("id")
      .eq("course_id", courseId);

    const { data: completedRows } = await service
      .from("lesson_progress")
      .select("lesson_id")
      .eq("student_id", user.id)
      .eq("completed", true);

    const totalLessons = allLessons?.length ?? 0;
    const completedIds = new Set((completedRows ?? []).map((r: any) => r.lesson_id));
    const completedCount = (allLessons ?? []).filter((l: any) => completedIds.has(l.id)).length;

    // Allow cert if 80%+ complete (in case some lessons have no MCQ yet)
    const completionPct = totalLessons > 0 ? (completedCount / totalLessons) * 100 : 0;
    if (completionPct < 80 && (enrollment.progress ?? 0) < 80) {
      return { success: false, error: "Complete at least 80% of the course to earn a certificate." };
    }

    // Mark enrollment as completed if not already
    if (!enrollment.completed_at) {
      await service
        .from("enrollments")
        .update({ completed_at: new Date().toISOString(), progress: 100 })
        .eq("id", enrollment.id);
    }

    // Issue certification
    const { data: cert, error: certErr } = await service
      .from("certifications")
      .insert({
        student_id: user.id,
        course_id:  courseId,
        issued_at:  new Date().toISOString(),
      })
      .select("id")
      .single();

    if (certErr || !cert) {
      return { success: false, error: certErr?.message ?? "Failed to issue certificate." };
    }

    revalidatePath(`/student/courses/${courseId}`);
    revalidatePath("/student/certificates");
    revalidatePath(`/student/courses/${courseId}/certificate`);

    return { success: true, certId: cert.id };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ── Fetch certificate data for display ────────────────────────
export async function getCertificateData(courseId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const service = createServiceClient();

  // Get student profile
  const { data: profile } = await service
    .from("profiles")
    .select("full_name, email")
    .eq("id", user.id)
    .single();

  // Get course
  const { data: course } = await service
    .from("courses")
    .select("id, title, level, duration_hours")
    .eq("id", courseId)
    .single();

  // Get certification record
  const { data: cert } = await service
    .from("certifications")
    .select("id, issued_at")
    .eq("student_id", user.id)
    .eq("course_id", courseId)
    .maybeSingle();

  if (!profile || !course) return null;

  return {
    studentName: profile.full_name || profile.email || "Student",
    courseName: course.title,
    courseLevel: course.level,
    durationHours: course.duration_hours,
    issuedAt: cert?.issued_at ?? new Date().toISOString(),
    certId: cert?.id ?? null,
  };
}
