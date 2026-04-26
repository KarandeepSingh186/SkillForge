"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createJob } from "@/lib/actions/jobs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, X, Briefcase } from "lucide-react";
import { cn } from "@/lib/utils";

const JOB_TYPES = [
  { value: "full-time",  label: "Full-Time" },
  { value: "part-time",  label: "Part-Time" },
  { value: "internship", label: "Internship" },
  { value: "contract",   label: "Contract" },
  { value: "freelance",  label: "Freelance" },
] as const;

const SKILL_SUGGESTIONS = [
  "React", "Next.js", "TypeScript", "JavaScript", "Python", "Pandas",
  "Machine Learning", "Supabase", "PostgreSQL", "AWS", "Docker", "Kubernetes",
  "Figma", "Design Systems", "Accessibility", "Node.js", "GraphQL", "TailwindCSS",
];

type JobType = "full-time" | "part-time" | "internship" | "contract" | "freelance";

export function JobCreatorForm() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [jobType, setJobType] = useState<JobType>("full-time");
  const [salaryRange, setSalaryRange] = useState("");
  const [minSkillScore, setMinSkillScore] = useState(60);
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addSkill(skill: string) {
    const trimmed = skill.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setSkillInput("");
  }

  function removeSkill(skill: string) {
    setSkills((prev) => prev.filter((s) => s !== skill));
  }

  function handleSkillKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addSkill(skillInput);
    }
    if (e.key === "Backspace" && skillInput === "" && skills.length > 0) {
      setSkills((prev) => prev.slice(0, -1));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) { setError("Job title is required."); return; }
    if (!company.trim()) { setError("Company name is required."); return; }
    if (skills.length === 0) { setError("Add at least one required skill."); return; }

    setLoading(true);

    const result = await createJob({
      title,
      description,
      company,
      location,
      job_type: jobType,
      required_skills: skills,
      min_skill_score: minSkillScore,
      salary_range: salaryRange,
      is_active: isActive,
    });

    if (!result.success) {
      setError(result.error ?? "Failed to create job.");
      setLoading(false);
      return;
    }

    router.push("/admin/jobs");
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {/* Title */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300">Job Title *</label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Frontend Developer"
          required
        />
      </div>

      {/* Company */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300">Company Name *</label>
        <Input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          placeholder="e.g. TechNova Solutions"
          required
        />
      </div>

      {/* Location + Job Type row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Location</label>
          <Input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Bangalore, India (Hybrid)"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-slate-300">Job Type</label>
          <div className="flex flex-wrap gap-2">
            {JOB_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setJobType(t.value)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                  jobType === t.value
                    ? "bg-[#6c63ff]/20 text-[#a78bfa] border-[#6c63ff]/40"
                    : "bg-white/[0.03] text-slate-400 border-[#2a2a3d] hover:border-[#6c63ff]/30 hover:text-white"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300">Description</label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the role, responsibilities, and what you're looking for..."
          rows={4}
        />
      </div>

      {/* Salary Range */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300">Salary / Stipend Range</label>
        <Input
          value={salaryRange}
          onChange={(e) => setSalaryRange(e.target.value)}
          placeholder="e.g. ₹8L – ₹14L per annum"
        />
      </div>

      {/* Required Skills */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300">Required Skills *</label>
        <div className="rounded-xl border border-[#2a2a3d] bg-[#0d0d15] p-3 min-h-[52px] flex flex-wrap gap-2 focus-within:border-[#6c63ff]/50 transition-colors">
          {skills.map((skill) => (
            <span
              key={skill}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#6c63ff]/15 text-[#a78bfa] border border-[#6c63ff]/25"
            >
              {skill}
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                className="hover:text-white transition-colors ml-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <input
            value={skillInput}
            onChange={(e) => setSkillInput(e.target.value)}
            onKeyDown={handleSkillKeyDown}
            placeholder={skills.length === 0 ? "Type a skill and press Enter…" : ""}
            className="flex-1 min-w-[140px] bg-transparent text-sm text-white placeholder-slate-600 outline-none"
          />
        </div>
        {/* Quick-add suggestions */}
        <div className="flex flex-wrap gap-1.5">
          {SKILL_SUGGESTIONS.filter((s) => !skills.includes(s)).slice(0, 10).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => addSkill(s)}
              className="px-2 py-0.5 rounded-md text-[11px] font-medium text-slate-400 bg-white/[0.03] border border-[#2a2a3d] hover:text-white hover:border-[#6c63ff]/30 transition-all"
            >
              + {s}
            </button>
          ))}
        </div>
      </div>

      {/* Minimum Skill Score */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-slate-300 flex items-center justify-between">
          Minimum Skill Score Threshold
          <span className="text-[#6c63ff] font-bold text-base">{minSkillScore}%</span>
        </label>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={minSkillScore}
          onChange={(e) => setMinSkillScore(Number(e.target.value))}
          className="w-full accent-[#6c63ff]"
        />
        <p className="text-xs text-slate-500">
          Only students with an average skill score ≥ {minSkillScore}% will appear as matches for this job.
        </p>
      </div>

      {/* Active toggle */}
      <div className="flex items-center justify-between rounded-xl border border-[#2a2a3d] bg-white/[0.02] p-4">
        <div>
          <p className="text-sm font-medium text-white">Publish immediately</p>
          <p className="text-xs text-slate-400 mt-0.5">
            Active jobs are visible to students on the job board.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsActive(!isActive)}
          className={cn(
            "relative w-11 h-6 rounded-full transition-colors duration-200",
            isActive ? "bg-[#6c63ff]" : "bg-white/10"
          )}
        >
          <span
            className={cn(
              "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200",
              isActive ? "left-6" : "left-1"
            )}
          />
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <Button type="submit" disabled={loading} className="flex items-center gap-2">
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" />Posting…</>
          ) : (
            <><Briefcase className="w-4 h-4" />Post Job</>
          )}
        </Button>
        <button
          type="button"
          onClick={() => router.push("/admin/jobs")}
          className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 bg-white/[0.03] border border-[#2a2a3d] hover:text-white hover:border-[#6c63ff]/30 transition-all"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
