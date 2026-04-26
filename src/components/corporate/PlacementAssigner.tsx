"use client";

import React, { useState } from "react";
import { assignPlacement } from "@/lib/actions/jobs";
import { Briefcase, CheckCircle, Loader2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface Job {
  id: string;
  title: string;
  company: string;
  job_type: string;
  required_skills: string[];
}

interface Placement {
  id: string;
  job_id: string;
  status: string;
  notes: string | null;
  jobs: { title: string; company: string } | null;
}

interface Props {
  studentId: string;
  studentName: string;
  availableJobs: Job[];
  existingPlacements: Placement[];
}

const STATUS_COLORS: Record<string, string> = {
  pending:   "bg-amber-500/10 text-amber-400 border-amber-500/20",
  accepted:  "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  active:    "bg-[#6c63ff]/10 text-[#a78bfa] border-[#6c63ff]/20",
  completed: "bg-[#00d4ff]/10 text-[#00d4ff] border-[#00d4ff]/20",
  rejected:  "bg-red-500/10 text-red-400 border-red-500/20",
};

export function PlacementAssigner({ studentId, studentName, availableJobs, existingPlacements }: Props) {
  const [selectedJobId, setSelectedJobId] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  // IDs already assigned
  const assignedJobIds = new Set(existingPlacements.map((p) => p.job_id));
  const unassignedJobs = availableJobs.filter((j) => !assignedJobIds.has(j.id));

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJobId) return;
    setError(null);
    setLoading(true);

    const result = await assignPlacement(studentId, selectedJobId, notes.trim() || undefined);
    setLoading(false);

    if (!result.success) {
      setError(result.error ?? "Failed to assign placement.");
      return;
    }

    setSuccess(true);
    setSelectedJobId("");
    setNotes("");
    setTimeout(() => { setSuccess(false); setOpen(false); }, 2000);
  }

  return (
    <div className="glass-card p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-white font-semibold text-sm flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-emerald-400" />
          Placements
        </h2>
        {unassignedJobs.length > 0 && (
          <button
            onClick={() => setOpen(!open)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white transition-all"
            style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
          >
            Assign to Job
            <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", open && "rotate-180")} />
          </button>
        )}
      </div>

      {/* Existing placements */}
      {existingPlacements.length > 0 ? (
        <div className="space-y-2 mb-4">
          {existingPlacements.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div className="min-w-0">
                <p className="text-white text-sm font-medium truncate">
                  {p.jobs?.title ?? "Job"}
                </p>
                <p className="text-slate-500 text-xs">{p.jobs?.company}</p>
                {p.notes && (
                  <p className="text-slate-400 text-xs mt-1 italic">"{p.notes}"</p>
                )}
              </div>
              <span className={cn(
                "shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium border capitalize",
                STATUS_COLORS[p.status] ?? "bg-white/5 text-slate-400 border-white/10"
              )}>
                {p.status}
              </span>
            </div>
          ))}
        </div>
      ) : (
        !open && (
          <p className="text-slate-500 text-sm mb-4">
            No placements assigned to {studentName} yet.
          </p>
        )
      )}

      {/* Assign form */}
      {open && unassignedJobs.length > 0 && (
        <form onSubmit={handleAssign} className="space-y-3 pt-3 border-t border-[#1e1e2e]">
          <p className="text-sm text-slate-300 font-medium">Assign to a Job Opening</p>

          {/* Job selector */}
          <div className="relative">
            <select
              value={selectedJobId}
              onChange={(e) => setSelectedJobId(e.target.value)}
              required
              className="w-full appearance-none rounded-xl border border-[#2a2a3d] bg-[#0d0d15] text-white text-sm px-3 py-2.5 pr-8 focus:outline-none focus:border-[#6c63ff]/50 transition-colors"
            >
              <option value="" className="text-slate-500">— Select a job opening —</option>
              {unassignedJobs.map((job) => (
                <option key={job.id} value={job.id} className="bg-[#0d0d15]">
                  {job.title} · {job.company}
                </option>
              ))}
            </select>
            <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          </div>

          {/* Notes */}
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note for the student (e.g. 'Strong fit for the ML role')…"
            rows={2}
            className="w-full rounded-xl border border-[#2a2a3d] bg-[#0d0d15] text-white text-sm px-3 py-2.5 placeholder-slate-600 focus:outline-none focus:border-[#6c63ff]/50 resize-none transition-colors"
          />

          {error && (
            <p className="text-red-400 text-xs">{error}</p>
          )}

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={loading || !selectedJobId}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
            >
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" />Assigning…</>
              ) : success ? (
                <><CheckCircle className="w-4 h-4" />Assigned!</>
              ) : (
                <><Briefcase className="w-4 h-4" />Assign Placement</>
              )}
            </button>
            <button
              type="button"
              onClick={() => { setOpen(false); setError(null); }}
              className="px-3 py-2 rounded-xl text-sm text-slate-400 hover:text-white bg-white/[0.03] border border-[#2a2a3d] hover:border-[#6c63ff]/30 transition-all"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {unassignedJobs.length === 0 && existingPlacements.length > 0 && (
        <p className="text-slate-500 text-xs mt-2">
          All active jobs have been assigned to this student.
        </p>
      )}
    </div>
  );
}
