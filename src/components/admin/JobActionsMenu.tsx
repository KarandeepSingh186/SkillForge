"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteJob, updateJobStatus, JobStatus } from "@/lib/actions/jobs";
import {
  Trash2,
  ChevronDown,
  CheckCircle2,
  Clock,
  EyeOff,
  Zap,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Status config ──────────────────────────────────────────────────────────

const STATUS_OPTIONS: {
  value: JobStatus;
  label: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    value: "active",
    label: "Active",
    icon: Zap,
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
  },
  {
    value: "pending",
    label: "Pending",
    icon: Clock,
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
  },
  {
    value: "completed",
    label: "Completed",
    icon: CheckCircle2,
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
  },
  {
    value: "draft",
    label: "Draft",
    icon: EyeOff,
    color: "text-slate-400",
    bg: "bg-white/5",
    border: "border-white/10",
  },
];

function getStatusConfig(status: string) {
  return STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[3];
}

// ── Props ──────────────────────────────────────────────────────────────────

interface JobActionsMenuProps {
  jobId: string;
  currentStatus: string; // 'draft' | 'pending' | 'active' | 'completed'
  jobTitle: string;
}

// ── Component ──────────────────────────────────────────────────────────────

export function JobActionsMenu({
  jobId,
  currentStatus,
  jobTitle,
}: JobActionsMenuProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [optimisticStatus, setOptimisticStatus] = useState(currentStatus);
  const [error, setError] = useState<string | null>(null);

  const cfg = getStatusConfig(optimisticStatus);
  const StatusIcon = cfg.icon;

  // ── Status change ──────────────────────────────────────────────────────

  function handleStatusChange(newStatus: JobStatus) {
    setDropdownOpen(false);
    if (newStatus === optimisticStatus) return;
    const prev = optimisticStatus;
    setOptimisticStatus(newStatus); // optimistic
    setError(null);

    startTransition(async () => {
      const result = await updateJobStatus(jobId, newStatus);
      if (!result.success) {
        setOptimisticStatus(prev); // revert
        setError(result.error ?? "Failed to update status.");
      }
    });
  }

  // ── Delete ─────────────────────────────────────────────────────────────

  function handleDeleteConfirm() {
    setShowDeleteConfirm(false);
    setError(null);

    startTransition(async () => {
      const result = await deleteJob(jobId);
      if (!result.success) {
        setError(result.error ?? "Failed to delete job.");
      }
      // If success, the page revalidates and the card disappears
    });
  }

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col items-end gap-2">
      {/* Error inline */}
      {error && (
        <p className="text-[11px] text-red-400 max-w-[160px] text-right">{error}</p>
      )}

      <div className="flex items-center gap-2">
        {/* Status dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            disabled={isPending}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all",
              cfg.bg, cfg.color, cfg.border,
              "hover:opacity-90 disabled:opacity-50"
            )}
          >
            {isPending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <StatusIcon className="w-3 h-3" />
            )}
            {cfg.label}
            <ChevronDown className={cn("w-3 h-3 transition-transform", dropdownOpen && "rotate-180")} />
          </button>

          {dropdownOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-10"
                onClick={() => setDropdownOpen(false)}
              />
              {/* Menu */}
              <div className="absolute right-0 top-full mt-1 z-20 w-40 rounded-xl border border-[#1e1e2e] bg-[#0a0a12] shadow-xl overflow-hidden">
                {STATUS_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = opt.value === optimisticStatus;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => handleStatusChange(opt.value)}
                      className={cn(
                        "w-full flex items-center gap-2 px-3 py-2.5 text-xs font-medium transition-colors",
                        isActive
                          ? `${opt.color} ${opt.bg}`
                          : "text-slate-400 hover:text-white hover:bg-white/5"
                      )}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      {opt.label}
                      {isActive && (
                        <CheckCircle2 className="w-3 h-3 ml-auto text-current" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Delete button */}
        <button
          onClick={() => setShowDeleteConfirm(true)}
          disabled={isPending}
          className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-all disabled:opacity-50"
          title="Delete job"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-[#1e1e2e] bg-[#0d0d15] p-6 shadow-2xl">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 mx-auto mb-4">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <h3 className="text-white font-semibold text-center text-base mb-1">
              Delete Job Post?
            </h3>
            <p className="text-slate-400 text-sm text-center mb-6">
              <span className="text-white font-medium">&ldquo;{jobTitle}&rdquo;</span> will be
              permanently deleted along with all associated placement records.
              This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-slate-300 bg-white/5 hover:bg-white/10 border border-[#1e1e2e] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="flex-1 py-2.5 rounded-xl text-sm font-medium text-white bg-red-500/80 hover:bg-red-500 border border-red-500/30 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
