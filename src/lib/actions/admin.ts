"use server";

import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { revalidatePath } from "next/cache";

export type UserRole = "student" | "admin" | "corporate";

/**
 * Change any user's role (student ↔ corporate ↔ admin).
 * Callable only by an authenticated admin.
 * Uses the service-role client to bypass RLS.
 */
export async function changeUserRole(
  targetUserId: string,
  newRole: UserRole
): Promise<{ success: boolean; error?: string }> {
  try {
    // 1. Verify the caller is an authenticated admin
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { success: false, error: "Not authenticated." };
    }

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (callerProfile?.role !== "admin") {
      return { success: false, error: "Only admins can change user roles." };
    }

    // 2. Prevent self-demotion
    if (targetUserId === user.id && newRole !== "admin") {
      return {
        success: false,
        error: "You cannot change your own role. Ask another admin.",
      };
    }

    // 3. Apply via service-role client (bypasses RLS)
    const serviceClient = createServiceClient();
    const { error } = await serviceClient
      .from("profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", targetUserId);

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/admin/users");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err.message ?? "Unexpected error." };
  }
}
