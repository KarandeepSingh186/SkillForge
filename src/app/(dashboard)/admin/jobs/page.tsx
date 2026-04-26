import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Briefcase,
  PlusCircle,
  MapPin,
  Tag,
  Users,
  Clock,
  Zap,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { JobActionsMenu } from "@/components/admin/JobActionsMenu";

// Status display config
const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ElementType; color: string; bg: string; border: string }
> = {
  active: {
    label: "Active",
    icon: Zap,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },
  pending: {
    label: "Pending",
    icon: Clock,
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
  },
  draft: {
    label: "Draft",
    icon: EyeOff,
    color: "text-slate-400",
    bg: "bg-white/5",
    border: "border-white/10",
  },
};

const jobTypeLabel: Record<string, string> = {
  "full-time": "Full-Time",
  "part-time": "Part-Time",
  internship: "Internship",
  contract: "Contract",
  freelance: "Freelance",
};

const jobTypeColor: Record<string, string> = {
  "full-time":  "bg-[#6c63ff]/15 text-[#a78bfa] border-[#6c63ff]/20",
  "part-time":  "bg-blue-500/10 text-blue-400 border-blue-500/20",
  internship:   "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  contract:     "bg-amber-500/10 text-amber-400 border-amber-500/20",
  freelance:    "bg-pink-500/10 text-pink-400 border-pink-500/20",
};

export default async function AdminJobsPage() {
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

  // Fetch all jobs with placement counts + status
  const { data: jobs } = await supabase
    .from("jobs")
    .select(`
      id, title, company, location, job_type, required_skills,
      salary_range, is_active, status, created_at,
      placements(count)
    `)
    .order("created_at", { ascending: false });

  const totalPlacements =
    jobs?.reduce((sum, j) => sum + ((j.placements as any)?.[0]?.count ?? 0), 0) ?? 0;

  return (
    <div className="p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Job Postings</h1>
          <p className="text-slate-400 text-sm mt-1">
            {jobs?.length ?? 0} job{(jobs?.length ?? 0) !== 1 ? "s" : ""} posted
          </p>
        </div>
        <Link
          href="/admin/jobs/new"
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white transition-all"
          style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
        >
          <PlusCircle className="w-4 h-4" />
          Post New Job
        </Link>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          {
            label: "Total Jobs",
            value: jobs?.length ?? 0,
            color: "text-[#6c63ff]",
          },
          {
            label: "Active",
            value: jobs?.filter((j) => (j as any).status === "active").length ?? 0,
            color: "text-emerald-400",
          },
          {
            label: "Pending / Draft",
            value:
              (jobs?.filter((j) => (j as any).status === "pending").length ?? 0) +
              (jobs?.filter((j) => (j as any).status === "draft").length ?? 0),
            color: "text-amber-400",
          },
          {
            label: "Total Placements",
            value: totalPlacements,
            color: "text-[#00d4ff]",
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-4"
          >
            <p className="text-slate-500 text-xs font-medium uppercase tracking-wide">
              {stat.label}
            </p>
            <p className={`text-2xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Jobs list */}
      {!jobs || jobs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#6c63ff]/10 flex items-center justify-center mb-4">
            <Briefcase className="w-8 h-8 text-[#6c63ff]" />
          </div>
          <h3 className="text-white font-semibold text-lg">No jobs posted yet</h3>
          <p className="text-slate-400 text-sm mt-2 max-w-xs">
            Post your first job to start matching students with opportunities.
          </p>
          <Link
            href="/admin/jobs/new"
            className="mt-5 flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white"
            style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
          >
            <PlusCircle className="w-4 h-4" />
            Post First Job
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {jobs.map((job) => {
            const placementCount = (job.placements as any)?.[0]?.count ?? 0;
            const jobStatus = (job as any).status ?? (job.is_active ? "active" : "draft");
            const statusCfg = STATUS_CONFIG[jobStatus] ?? STATUS_CONFIG.draft;
            const StatusIcon = statusCfg.icon;

            return (
              <div
                key={job.id}
                className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-5 hover:border-[#6c63ff]/30 transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Title + badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-white font-semibold text-base">{job.title}</h3>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                          jobTypeColor[job.job_type] ?? "bg-white/5 text-slate-400 border-white/10"
                        }`}
                      >
                        {jobTypeLabel[job.job_type] ?? job.job_type}
                      </span>
                      {/* Status badge (read-only display) */}
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${statusCfg.bg} ${statusCfg.color} ${statusCfg.border}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {statusCfg.label}
                      </span>
                    </div>

                    {/* Company + location */}
                    <div className="flex items-center gap-3 mt-1.5 text-sm text-slate-400">
                      <span className="font-medium text-slate-300">{job.company}</span>
                      {job.location && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {job.location}
                          </span>
                        </>
                      )}
                      {job.salary_range && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span className="text-emerald-400 font-medium">{job.salary_range}</span>
                        </>
                      )}
                    </div>

                    {/* Skills */}
                    {job.required_skills?.length > 0 && (
                      <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                        <Tag className="w-3 h-3 text-slate-500 shrink-0" />
                        {job.required_skills.map((skill: string) => (
                          <span
                            key={skill}
                            className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#6c63ff]/10 text-[#a78bfa] border border-[#6c63ff]/20"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Right side: placement count + action menu */}
                  <div className="flex flex-col items-end gap-3 shrink-0">
                    <div className="flex items-center gap-1 text-sm text-slate-400">
                      <Users className="w-3.5 h-3.5" />
                      <span>{placementCount} placement{placementCount !== 1 ? "s" : ""}</span>
                    </div>
                    {/* Status changer + delete — client component */}
                    <JobActionsMenu
                      jobId={job.id}
                      currentStatus={jobStatus}
                      jobTitle={job.title}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
