import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Root page — redirect authenticated users to their role-based dashboard.
 * Unauthenticated users land on the login page.
 */
export default async function RootPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Fetch the user's role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  const role = profile?.role ?? "student";

  switch (role) {
    case "admin":
      redirect("/admin");
    case "corporate":
      redirect("/corporate");
    default:
      redirect("/student");
  }
}
