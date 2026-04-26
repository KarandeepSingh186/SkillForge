import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { JobCreatorForm } from "@/components/admin/JobCreatorForm";

export default async function NewJobPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") redirect("/student");

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Link href="/admin/jobs" className="flex items-center gap-1 hover:text-white transition-colors">
          <ChevronLeft className="w-4 h-4" />
          Job Postings
        </Link>
        <span className="text-slate-600">/</span>
        <span className="text-white">New Job</span>
      </div>

      {/* Title */}
      <div>
        <h1 className="text-2xl font-bold text-white">Post a New Job</h1>
        <p className="text-slate-400 text-sm mt-1">
          Fill in the details below. Students whose skills match will be surfaced in the talent pool.
        </p>
      </div>

      {/* Form */}
      <JobCreatorForm />
    </div>
  );
}
