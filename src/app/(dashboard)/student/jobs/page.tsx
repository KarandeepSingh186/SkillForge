import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Briefcase, MapPin, Tag, CheckCircle, Clock,
  Star, TrendingUp, XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default async function StudentJobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Fetch student's skill scores to determine match quality
  const { data: skillScores } = await supabase
    .from("skill_scores")
    .select("skill_name, score")
    .eq("student_id", user.id);

  // Fetch student's placements
  const { data: myPlacements } = await supabase
    .from("placements")
    .select("job_id, status, notes, jobs(id, title, company, job_type, required_skills, location, salary_range)")
    .eq("student_id", user.id)
    .order("assigned_at", { ascending: false });

  // Fetch all active jobs
  const { data: allJobs } = await supabase
    .from("jobs")
    .select("id, title, description, company, location, job_type, required_skills, min_skill_score, salary_range")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  const myScoreMap: Record<string, number> = {};
  for (const s of skillScores ?? []) {
    myScoreMap[s.skill_name] = s.score;
  }

  const placedJobIds = new Set((myPlacements ?? []).map((p) => p.job_id));

  // Compute match score per job
  function getMatchInfo(job: {
    required_skills: string[];
    min_skill_score: number;
  }) {
    if (!job.required_skills?.length) return { pct: 0, matchedCount: 0, total: 0 };
    const matched = job.required_skills.filter((s) => s in myScoreMap);
    const pct = Math.round((matched.length / job.required_skills.length) * 100);
    return { pct, matchedCount: matched.length, total: job.required_skills.length };
  }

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

  const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
    pending:   { label: "Awaiting Response", icon: Clock,        color: "text-amber-400 bg-amber-500/10 border-amber-500/20" },
    accepted:  { label: "Accepted",           icon: CheckCircle,  color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20" },
    active:    { label: "Active",             icon: TrendingUp,   color: "text-[#a78bfa] bg-[#6c63ff]/10 border-[#6c63ff]/20" },
    completed: { label: "Completed",          icon: Star,         color: "text-[#00d4ff] bg-[#00d4ff]/10 border-[#00d4ff]/20" },
    rejected:  { label: "Not Selected",       icon: XCircle,      color: "text-red-400 bg-red-500/10 border-red-500/20" },
  };

  const placementsWithJobs = (myPlacements ?? []).filter((p) => p.jobs);
  const openJobs = (allJobs ?? []).filter((j) => !placedJobIds.has(j.id));

  return (
    <div className="p-6 lg:p-8 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Job Board</h1>
        <p className="text-slate-400 text-sm mt-1">
          Jobs matched to your skills — complete more courses to unlock better opportunities.
        </p>
      </div>

      {/* My Placements section */}
      {placementsWithJobs.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
            My Placements
          </h2>
          <div className="grid gap-4">
            {placementsWithJobs.map((p: any) => {
              const job = p.jobs;
              const statusCfg = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.pending;
              const StatusIcon = statusCfg.icon;
              return (
                <div
                  key={p.job_id}
                  className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-5 hover:border-emerald-500/20 transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-white font-semibold">{job.title}</h3>
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border",
                          jobTypeColor[job.job_type] ?? "bg-white/5 text-slate-400 border-white/10"
                        )}>
                          {jobTypeLabel[job.job_type] ?? job.job_type}
                        </span>
                      </div>
                      <p className="text-slate-400 text-sm mt-1">
                        {job.company}
                        {job.location && <span className="text-slate-500"> · {job.location}</span>}
                      </p>
                      {p.notes && (
                        <p className="text-slate-400 text-xs mt-2 italic bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-2">
                          💬 "{p.notes}"
                        </p>
                      )}
                    </div>
                    <span className={cn(
                      "shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border",
                      statusCfg.color
                    )}>
                      <StatusIcon className="w-3.5 h-3.5" />
                      {statusCfg.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Open jobs */}
      <section>
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-3">
          {openJobs.length > 0
            ? `Open Positions (${openJobs.length})`
            : "Open Positions"}
        </h2>

        {openJobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#6c63ff]/10 flex items-center justify-center mb-3">
              <Briefcase className="w-7 h-7 text-[#6c63ff]" />
            </div>
            <p className="text-white font-semibold">No open positions right now</p>
            <p className="text-slate-400 text-sm mt-1">
              Check back soon — new jobs are posted regularly.
            </p>
          </div>
        ) : (
          <div className="grid gap-4">
            {openJobs.map((job) => {
              const { pct, matchedCount, total } = getMatchInfo(job as any);
              const isGoodMatch = pct >= 66;
              const isPartialMatch = pct > 0 && pct < 66;

              return (
                <div
                  key={job.id}
                  className={cn(
                    "rounded-xl border bg-[#0d0d15] p-5 transition-all",
                    isGoodMatch
                      ? "border-[#6c63ff]/30 hover:border-[#6c63ff]/50"
                      : "border-[#1e1e2e] hover:border-[#6c63ff]/20"
                  )}
                >
                  <div className="flex items-start gap-4">
                    {/* Match score badge */}
                    <div className={cn(
                      "shrink-0 w-12 h-12 rounded-xl flex flex-col items-center justify-center border",
                      isGoodMatch
                        ? "bg-[#6c63ff]/15 border-[#6c63ff]/30 text-[#a78bfa]"
                        : isPartialMatch
                          ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                          : "bg-white/[0.04] border-white/[0.08] text-slate-400"
                    )}>
                      <span className="text-sm font-bold leading-none">{pct}%</span>
                      <span className="text-[9px] mt-0.5 opacity-70">match</span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-white font-semibold">{job.title}</h3>
                        <span className={cn(
                          "inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border",
                          jobTypeColor[job.job_type] ?? "bg-white/5 text-slate-400 border-white/10"
                        )}>
                          {jobTypeLabel[job.job_type] ?? job.job_type}
                        </span>
                        {isGoodMatch && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <Star className="w-2.5 h-2.5" />
                            Good Match
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-sm text-slate-400">
                        <span className="font-medium text-slate-300">{job.company}</span>
                        {job.location && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="flex items-center gap-1 text-xs">
                              <MapPin className="w-3 h-3" />{job.location}
                            </span>
                          </>
                        )}
                        {job.salary_range && (
                          <>
                            <span className="text-slate-600">·</span>
                            <span className="text-emerald-400 text-xs font-medium">{job.salary_range}</span>
                          </>
                        )}
                      </div>

                      {/* Description */}
                      {job.description && (
                        <p className="text-slate-400 text-xs mt-2 leading-relaxed line-clamp-2">
                          {job.description}
                        </p>
                      )}

                      {/* Required skills with match highlighting */}
                      {(job.required_skills as string[])?.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-3 flex-wrap">
                          <Tag className="w-3 h-3 text-slate-500 shrink-0" />
                          {(job.required_skills as string[]).map((skill) => {
                            const hasSkill = skill in myScoreMap;
                            return (
                              <span
                                key={skill}
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[11px] font-medium border",
                                  hasSkill
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : "bg-white/[0.03] text-slate-500 border-white/[0.08]"
                                )}
                              >
                                {hasSkill && "✓ "}{skill}
                              </span>
                            );
                          })}
                        </div>
                      )}

                      {/* Match feedback */}
                      {total > 0 && (
                        <p className="text-xs mt-2 text-slate-500">
                          You have{" "}
                          <span className={matchedCount === total ? "text-emerald-400" : "text-amber-400"}>
                            {matchedCount}/{total} required skills
                          </span>
                          {matchedCount < total && " — enroll in more courses to qualify."}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
