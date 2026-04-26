import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getStudentSubmissions } from "@/lib/queries/student";
import { TopBar } from "@/components/layout/TopBar";
import { AssignmentList } from "@/components/student/AssignmentList";
import type { AssignmentRow } from "@/components/student/AssignmentList";

export const metadata: Metadata = { title: "Assignments | Student" };

export default async function AssignmentsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const submissions = await getStudentSubmissions(supabase, user.id);

  return (
    <div className="flex flex-col">
      <TopBar
        title="My Assignments"
        subtitle="Track your submitted work and instructor feedback"
      />
      <div className="flex-1 p-6">
        <AssignmentList
          submissions={submissions as unknown as AssignmentRow[]}
          userId={user.id}
        />
      </div>
    </div>
  );
}
