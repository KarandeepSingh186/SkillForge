import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Sidebar } from "@/components/layout/Sidebar";
import type { UserRole } from "@/lib/types";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, email, avatar_url")
    .eq("id", user.id)
    .single();

  const role = (profile?.role ?? "student") as UserRole;
  const userName = profile?.full_name ?? user.email?.split("@")[0] ?? "User";

  // ── Dynamic badge counts based on role ──────────────────────────────
  let badgeCounts: { assignments?: number; reviewQueue?: number } = {};

  if (role === "student") {
    const { count } = await supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("student_id", user.id)
      .eq("status", "pending");
    if (count && count > 0) badgeCounts.assignments = count;
  } else if (role === "admin") {
    const { count } = await supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    if (count && count > 0) badgeCounts.reviewQueue = count;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0a0a0f]">
      <Sidebar
        role={role}
        userName={userName}
        userEmail={profile?.email ?? user.email ?? undefined}
        avatarUrl={profile?.avatar_url ?? undefined}
        badgeCounts={badgeCounts}
      />
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto">{children}</div>
      </main>
    </div>
  );
}
