"use client";

import React, { useState, useTransition } from "react";
import { cn, getInitials, timeAgo, formatFileSize } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import {
  CheckCircle, XCircle, Clock, FileText,
  ExternalLink, ChevronDown, ChevronUp,
  Star, Loader2,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────
export interface SubmissionRow {
  id: string;
  status: "pending" | "approved" | "rejected";
  score: number | null;
  feedback: string | null;
  submitted_at: string;
  file_name: string;
  file_size: number | null;
  file_path: string;
  profiles: { id: string; full_name: string; email: string; avatar_url: string | null } | null;
  lessons: {
    id: string;
    title: string;
    courses: { id: string; title: string } | null;
  } | null;
}

const STATUS_TABS = ["all", "pending", "approved", "rejected"] as const;
type StatusTab = (typeof STATUS_TABS)[number];

// ── Component ─────────────────────────────────────────────────────────
export function SubmissionReviewQueue({ initialData }: { initialData: SubmissionRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<StatusTab>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [localData, setLocalData] = useState<SubmissionRow[]>(initialData);

  const counts: Record<StatusTab, number> = {
    all:      localData.length,
    pending:  localData.filter((s) => s.status === "pending").length,
    approved: localData.filter((s) => s.status === "approved").length,
    rejected: localData.filter((s) => s.status === "rejected").length,
  };

  const filtered = localData.filter((s) => activeTab === "all" || s.status === activeTab);

  async function handleReview(id: string, decision: "approved" | "rejected") {
    setSubmitting(id);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const { error } = await supabase
      .from("submissions")
      .update({
        status: decision,
        score: scores[id] ? Number(scores[id]) : null,
        feedback: feedbacks[id] || null,
        reviewed_by: user?.id ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (error) {
      console.error("Review error:", error.message);
      setSubmitting(null);
      return;
    }

    // Optimistic update
    setLocalData((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: decision, score: scores[id] ? Number(scores[id]) : null, feedback: feedbacks[id] || null }
          : s
      )
    );
    setExpanded(null);
    setSubmitting(null);

    // Refresh server data in background
    startTransition(() => router.refresh());
  }

  return (
    <div className="space-y-5">
      {/* Tab bar */}
      <div className="glass-card p-1.5 flex gap-1 w-fit">
        {STATUS_TABS.map((tab) => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize",
              activeTab === tab
                ? "bg-gradient-to-r from-[#6c63ff]/20 to-[#6c63ff]/10 text-white border border-[#6c63ff]/20"
                : "text-slate-400 hover:text-white hover:bg-white/5"
            )}
          >
            {tab}
            <span className={cn("text-xs px-1.5 py-0.5 rounded-full font-bold",
              activeTab === tab ? "bg-[#6c63ff]/30 text-white" : "bg-white/5 text-slate-500"
            )}>{counts[tab]}</span>
          </button>
        ))}
      </div>

      {/* Queue */}
      {filtered.length === 0 ? (
        <div className="glass-card py-16 text-center">
          <CheckCircle className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">Queue is empty</p>
          <p className="text-slate-500 text-sm mt-1">All submissions have been reviewed</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((sub, i) => {
            const isOpen = expanded === sub.id;
            const isPendingSub = sub.status === "pending";
            const student = sub.profiles;
            const course = sub.lessons?.courses;
            const lesson = sub.lessons;

            return (
              <div key={sub.id}
                className={cn("glass-card overflow-hidden animate-fade-in", isPendingSub && "border-yellow-500/10")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {/* Row */}
                <div className="flex items-center gap-4 p-5 cursor-pointer hover:bg-white/[0.01] transition-colors"
                  onClick={() => setExpanded(isOpen ? null : sub.id)}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ background: "linear-gradient(135deg, #6c63ff, #8b5cf6)" }}>
                    {getInitials(student?.full_name ?? "?")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-white font-medium text-sm">{student?.full_name ?? "Unknown"}</p>
                      <span className="text-slate-500 text-xs hidden sm:block">·</span>
                      <p className="text-slate-400 text-xs">{lesson?.title ?? "Unknown lesson"}</p>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                      <span>{course?.title ?? "Unknown course"}</span>
                      <span>·</span>
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3" />{sub.file_name}
                        {sub.file_size && ` (${formatFileSize(sub.file_size)})`}
                      </span>
                      <span>·</span>
                      <span>{timeAgo(sub.submitted_at)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    {sub.score != null && (
                      <div className="text-center">
                        <p className={cn("font-bold text-lg", sub.score >= 75 ? "text-emerald-400" : "text-red-400")}>
                          {sub.score}
                        </p>
                        <p className="text-slate-600 text-[10px]">/100</p>
                      </div>
                    )}
                    <Badge variant={sub.status === "approved" ? "success" : sub.status === "rejected" ? "destructive" : "warning"}>
                      {sub.status === "pending"  ? <><Clock className="w-3 h-3" />Pending</>  :
                       sub.status === "approved" ? <><CheckCircle className="w-3 h-3" />Approved</> :
                                                   <><XCircle className="w-3 h-3" />Rejected</>}
                    </Badge>
                    {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                  </div>
                </div>

                {/* Expanded panel */}
                {isOpen && (
                  <div className="px-5 pb-5 border-t border-white/5 pt-4 space-y-4 animate-fade-in">
                    {/* File */}
                    <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-[#6c63ff]" />
                        <span className="text-slate-200 text-sm font-medium">{sub.file_name}</span>
                        {sub.file_size && <span className="text-slate-500 text-xs">{formatFileSize(sub.file_size)}</span>}
                      </div>
                      <Button variant="outline" size="sm" className="text-xs" asChild>
                        <a href={sub.file_path} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-3 h-3" /> Open
                        </a>
                      </Button>
                    </div>

                    {/* Existing feedback for reviewed */}
                    {sub.feedback && !isPendingSub && (
                      <div className={cn("p-4 rounded-xl",
                        sub.status === "approved" ? "bg-emerald-500/8 border border-emerald-500/15" : "bg-red-500/8 border border-red-500/15"
                      )}>
                        <p className="text-xs font-medium text-slate-400 mb-1.5">Feedback given:</p>
                        <p className="text-slate-300 text-sm">{sub.feedback}</p>
                      </div>
                    )}

                    {/* Review form */}
                    {isPendingSub && (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          <label className="text-xs text-slate-300 font-medium flex items-center gap-1.5">
                            <Star className="w-3.5 h-3.5 text-yellow-400" /> Score (0–100)
                          </label>
                          <Input type="number" min="0" max="100" placeholder="e.g. 85"
                            value={scores[sub.id] ?? ""}
                            onChange={(e) => setScores({ ...scores, [sub.id]: e.target.value })}
                            className="w-40"
                          />
                        </div>
                        <div className="space-y-2">
                          <label className="text-xs text-slate-300 font-medium">Feedback (optional)</label>
                          <Textarea placeholder="Leave constructive feedback for the student..."
                            value={feedbacks[sub.id] ?? ""}
                            onChange={(e) => setFeedbacks({ ...feedbacks, [sub.id]: e.target.value })}
                            rows={3}
                          />
                        </div>
                        <div className="flex items-center gap-3">
                          <Button variant="success" className="flex-1"
                            onClick={() => handleReview(sub.id, "approved")}
                            disabled={!!submitting}>
                            {submitting === sub.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                            Approve
                          </Button>
                          <Button variant="destructive" className="flex-1"
                            onClick={() => handleReview(sub.id, "rejected")}
                            disabled={!!submitting}>
                            {submitting === sub.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                            Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
