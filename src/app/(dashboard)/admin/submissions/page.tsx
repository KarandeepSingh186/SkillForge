import { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAllSubmissions } from "@/lib/queries/admin";
import { TopBar } from "@/components/layout/TopBar";
import { SubmissionReviewQueue } from "@/components/admin/SubmissionReviewQueue";
import type { SubmissionRow } from "@/components/admin/SubmissionReviewQueue";

export const metadata: Metadata = { title: "Review Queue | Admin" };

export default async function AdminSubmissionsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const submissions = await getAllSubmissions(supabase);

  return (
    <div className="flex flex-col">
      <TopBar
        title="Review Queue"
        subtitle="Grade student submissions and provide feedback"
      />
      <div className="flex-1 p-6">
        <SubmissionReviewQueue initialData={submissions as unknown as SubmissionRow[]} />
      </div>
    </div>
  );
}
