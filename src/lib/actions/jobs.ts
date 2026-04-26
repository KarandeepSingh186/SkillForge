"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";

// ──────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────

export interface JobFormData {
  title: string;
  description: string;
  company: string;
  location: string;
  job_type: "full-time" | "part-time" | "internship" | "contract" | "freelance";
  required_skills: string[];
  min_skill_score: number;
  salary_range: string;
  is_active: boolean;
}

// ──────────────────────────────────────────────────────────────
// createJob — Admin only
// ──────────────────────────────────────────────────────────────

export async function createJob(
  data: JobFormData
): Promise<{ success: boolean; jobId?: string; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    // Verify admin role
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { success: false, error: "Only admins can post jobs." };
    }

    const service = createServiceClient();
    const { data: job, error } = await service
      .from("jobs")
      .insert({
        title:           data.title.trim(),
        description:     data.description.trim(),
        company:         data.company.trim(),
        location:        data.location.trim(),
        job_type:        data.job_type,
        required_skills: data.required_skills,
        min_skill_score: data.min_skill_score,
        salary_range:    data.salary_range.trim(),
        is_active:       data.is_active,
        posted_by:       user.id,
      })
      .select("id")
      .single();

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/jobs");
    revalidatePath("/student/jobs");
    revalidatePath("/corporate");

    return { success: true, jobId: job.id };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// deleteJob — Admin only
// ──────────────────────────────────────────────────────────────

export async function deleteJob(
  jobId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { success: false, error: "Only admins can delete jobs." };
    }

    const service = createServiceClient();
    const { error } = await service.from("jobs").delete().eq("id", jobId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/jobs");
    revalidatePath("/student/jobs");
    revalidatePath("/corporate");

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// updateJobStatus — Admin only
// Changes job status: draft | pending | active | completed
// Also keeps is_active in sync (handled by DB trigger too)
// ──────────────────────────────────────────────────────────────

export type JobStatus = "draft" | "pending" | "active" | "completed";

export async function updateJobStatus(
  jobId: string,
  status: JobStatus
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { success: false, error: "Only admins can update job status." };
    }

    const service = createServiceClient();
    const { error } = await service
      .from("jobs")
      .update({
        status,
        is_active: status === "active",
        updated_at: new Date().toISOString(),
      })
      .eq("id", jobId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/jobs");
    revalidatePath("/student/jobs");
    revalidatePath("/corporate");

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// updateJob — Admin only
// ──────────────────────────────────────────────────────────────

export async function updateJob(
  jobId: string,
  data: Partial<JobFormData>
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile?.role !== "admin") {
      return { success: false, error: "Only admins can update jobs." };
    }

    const service = createServiceClient();
    const { error } = await service
      .from("jobs")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", jobId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/jobs");
    revalidatePath("/student/jobs");

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// assignPlacement — Corporate or Admin
// ──────────────────────────────────────────────────────────────

export async function assignPlacement(
  studentId: string,
  jobId: string,
  notes?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!["admin", "corporate"].includes(profile?.role ?? "")) {
      return { success: false, error: "Only admins and corporate users can assign placements." };
    }

    const service = createServiceClient();
    const { error } = await service
      .from("placements")
      .upsert(
        {
          student_id:  studentId,
          job_id:      jobId,
          assigned_by: user.id,
          status:      "pending",
          notes:       notes ?? null,
          assigned_at: new Date().toISOString(),
        },
        { onConflict: "student_id,job_id" }
      );

    if (error) return { success: false, error: error.message };

    revalidatePath(`/corporate/talent/${studentId}`);
    revalidatePath(`/admin/users`);
    revalidatePath(`/student/jobs`);

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}

// ──────────────────────────────────────────────────────────────
// updatePlacementStatus — Corporate or Admin
// ──────────────────────────────────────────────────────────────

export async function updatePlacementStatus(
  placementId: string,
  status: "pending" | "accepted" | "rejected" | "active" | "completed",
  notes?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Not authenticated." };

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!["admin", "corporate"].includes(profile?.role ?? "")) {
      return { success: false, error: "Unauthorized." };
    }

    const service = createServiceClient();
    const updatePayload: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (notes !== undefined) updatePayload.notes = notes;

    const { error } = await service
      .from("placements")
      .update(updatePayload)
      .eq("id", placementId);

    if (error) return { success: false, error: error.message };

    revalidatePath("/corporate/talent");
    revalidatePath("/admin/users");
    revalidatePath("/student/jobs");

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}
