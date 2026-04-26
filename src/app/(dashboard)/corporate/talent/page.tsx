import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTalentPool, getAllSkillTags, getAllPublishedCourses } from "@/lib/queries/corporate";
import { TopBar } from "@/components/layout/TopBar";
import { TalentDashboard } from "@/components/corporate/TalentDashboard";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

export const metadata: Metadata = { title: "Talent Search | Corporate" };

export default async function TalentSearchPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [talent, skillTags, allCourses] = await Promise.all([
    getTalentPool(supabase),
    getAllSkillTags(supabase),
    getAllPublishedCourses(supabase),
  ]);

  return (
    <div className="flex flex-col">
      <TopBar
        title="Talent Search"
        subtitle="Search and filter certified candidates by skill, course, and location"
        actions={
          <Button variant="outline" size="sm">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        }
      />
      <div className="flex-1 p-6">
        <TalentDashboard talent={talent} allSkillTags={skillTags} allCourses={allCourses} />
      </div>
    </div>
  );
}
