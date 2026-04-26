"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";

// ──────────────────────────────────────────────────────────────
// Internal helpers
// ──────────────────────────────────────────────────────────────

async function verifyAdmin(): Promise<{ userId: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") return { error: "Admin access required." };
  return { userId: user.id };
}

function invalidateCourse(courseId: string, lessonId?: string) {
  revalidatePath("/admin/courses");
  revalidatePath(`/admin/courses/${courseId}/edit`);
  revalidatePath(`/student/courses/${courseId}`);
  if (lessonId) {
    revalidatePath(`/student/courses/${courseId}/lessons/${lessonId}`);
  }
}

// ──────────────────────────────────────────────────────────────
// updateCourseMeta — update course title, description, etc.
// ──────────────────────────────────────────────────────────────

export async function updateCourseMeta(
  courseId: string,
  data: {
    title?: string;
    description?: string;
    level?: string;
    duration_hours?: number;
    tags?: string[];
    is_published?: boolean;
    thumbnail_url?: string;
  }
): Promise<{ success: boolean; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("courses")
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq("id", courseId);

  if (error) return { success: false, error: error.message };

  invalidateCourse(courseId);
  return { success: true };
}

// ──────────────────────────────────────────────────────────────
// getVideoUploadUrl — generate a signed upload URL for a video
// Uses the service role key so it bypasses ALL storage RLS
// policies and bucket MIME restrictions on the server side.
// The returned signedUrl is a one-time PUT URL valid for 1 hour.
// ──────────────────────────────────────────────────────────────

export async function getVideoUploadUrl(
  courseId: string,
  fileName: string
): Promise<{ success: boolean; signedUrl?: string; path?: string; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const ext = (fileName.split(".").pop() ?? "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
  const uniqueId = crypto.randomUUID();
  const path = `${courseId}/${uniqueId}/${Date.now()}.${ext}`;

  const service = createServiceClient();
  const { data, error } = await service.storage
    .from("lesson-videos")
    .createSignedUploadUrl(path);

  if (error) return { success: false, error: error.message };
  return { success: true, signedUrl: data.signedUrl, path };
}

// ──────────────────────────────────────────────────────────────
// addLesson — append a new lesson to a course
// ──────────────────────────────────────────────────────────────

export async function addLesson(
  courseId: string,
  data: {
    title: string;
    lesson_type: "video" | "article" | "assignment" | "quiz";
    duration_secs?: number;
    order_index: number;
    video_url?: string;
    content?: string | null;
  }
): Promise<{ success: boolean; lessonId?: string; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { data: lesson, error } = await service
    .from("lessons")
    .insert({
      course_id:     courseId,
      title:         data.title.trim(),
      lesson_type:   data.lesson_type,
      duration_secs: data.duration_secs ?? 0,
      order_index:   data.order_index,
      ...(data.video_url ? { video_url: data.video_url } : {}),
      ...(data.content   ? { content: data.content }     : {}),
    })
    .select("id")
    .single();

  if (error) return { success: false, error: error.message };

  invalidateCourse(courseId);
  return { success: true, lessonId: lesson.id };
}

// ──────────────────────────────────────────────────────────────
// updateLesson — edit lesson metadata + content
// ──────────────────────────────────────────────────────────────

export async function updateLesson(
  lessonId: string,
  courseId: string,
  data: {
    title?: string;
    lesson_type?: string;
    duration_secs?: number;
    content?: string;
    video_url?: string;
    order_index?: number;
    is_preview?: boolean;
  }
): Promise<{ success: boolean; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("lessons")
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq("id", lessonId);

  if (error) return { success: false, error: error.message };

  invalidateCourse(courseId, lessonId);
  return { success: true };
}

// ──────────────────────────────────────────────────────────────
// deleteLesson — remove a lesson (cascade deletes lesson_progress)
// ──────────────────────────────────────────────────────────────

export async function deleteLesson(
  lessonId: string,
  courseId: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();
  const { error } = await service
    .from("lessons")
    .delete()
    .eq("id", lessonId);

  if (error) return { success: false, error: error.message };

  invalidateCourse(courseId);
  return { success: true };
}

// ──────────────────────────────────────────────────────────────
// reorderLessons — batch-update order_index for a course's lessons
// ──────────────────────────────────────────────────────────────

export async function reorderLessons(
  courseId: string,
  orderedIds: string[]
): Promise<{ success: boolean; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();

  const updates = orderedIds.map((id, index) =>
    service
      .from("lessons")
      .update({ order_index: index + 1, updated_at: new Date().toISOString() })
      .eq("id", id)
  );

  const results = await Promise.all(updates);
  const failed = results.find((r) => r.error);
  if (failed?.error) return { success: false, error: failed.error.message };

  invalidateCourse(courseId);
  return { success: true };
}

// ──────────────────────────────────────────────────────────────
// deleteCourse — delete a course and all its lessons
// ──────────────────────────────────────────────────────────────

export async function deleteCourse(
  courseId: string
): Promise<{ success: boolean; error?: string }> {
  const auth = await verifyAdmin();
  if ("error" in auth) return { success: false, error: auth.error };

  const service = createServiceClient();
  // Lessons cascade-delete via FK ON DELETE CASCADE
  const { error } = await service.from("courses").delete().eq("id", courseId);

  if (error) return { success: false, error: error.message };

  revalidatePath("/admin/courses");
  return { success: true };
}
