import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { TopBar } from "@/components/layout/TopBar";
import { SettingsForm } from "@/components/settings/SettingsForm";

export const metadata: Metadata = { title: "Settings | SkillForge" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch full profile including notification prefs
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, bio, skills, learning_goals, location, linkedin_url, github_url, avatar_url, notification_prefs")
    .eq("id", user.id)
    .single();

  return (
    <div className="flex flex-col">
      <TopBar title="Account Settings" subtitle="Manage your profile and preferences" />
      <div className="flex-1 p-6">
        <SettingsForm profile={profile ?? { id: user.id, email: user.email, role: "student" }} />
      </div>
    </div>
  );
}
