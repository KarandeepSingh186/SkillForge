"use client";

import React, { useState, useCallback } from "react";
import { cn, timeAgo } from "@/lib/utils";
import { Dropzone } from "@/components/shared/Dropzone";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import {
  Clock, CheckCircle, XCircle,
  ChevronDown, ChevronUp, MessageSquare, Star,
} from "lucide-react";

export interface AssignmentRow {
  id: string;
  status: "pending" | "submitted" | "approved" | "rejected";
  score: number | null;
  feedback: string | null;
  submitted_at: string;
  file_name: string;
  lessons: {
    id: string;
    title: string;
    courses: { id: string; title: string } | null;
  } | null;
}

const STATUS_CONFIG = {
  pending:   { label: "Pending",   icon: Clock,       variant: "warning"     as const, color: "text-yellow-400"  },
  submitted: { label: "In Review", icon: Clock,       variant: "secondary"   as const, color: "text-slate-400"   },
  approved:  { label: "Approved",  icon: CheckCircle, variant: "success"     as const, color: "text-emerald-400" },
  rejected:  { label: "Rejected",  icon: XCircle,     variant: "destructive" as const, color: "text-red-400"     },
};

interface Props {
  submissions: AssignmentRow[];
  userId: string;
}

export function AssignmentList({ submissions: initialData, userId }: Props) {
  const router = useRouter();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<AssignmentRow[]>(initialData);

  const handleUpload = useCallback(
    async (lessonId: string, files: File[]) => {
      const file = files[0];
      if (!file) return;
      const supabase = createClient();

      // Upload to Supabase Storage
      const filePath = `submissions/${userId}/${lessonId}/${Date.now()}_${file.name}`;
      const { error: uploadError } = await supabase.storage
        .from("submissions")
        .upload(filePath, file, { upsert: false });

      if (uploadError) throw new Error(uploadError.message);

      // Insert submission record
      const { data: newSub, error: dbError } = await supabase
        .from("submissions")
        .upsert({
          student_id: userId,
          lesson_id: lessonId,
          file_path: filePath,
          file_name: file.name,
          file_size: file.size,
          file_type: file.type,
          status: "pending",
        })
        .select()
        .single();

      if (dbError) throw new Error(dbError.message);

      // Optimistic update
      setSubmissions((prev) =>
        prev.map((s) =>
          s.lessons?.id === lessonId
            ? { ...s, status: "pending", submitted_at: new Date().toISOString(), file_name: file.name }
            : s
        )
      );

      router.refresh();
    },
    [userId, router]
  );

  if (submissions.length === 0) {
    return (
      <div className="glass-card py-16 text-center">
        <Clock className="w-12 h-12 text-slate-600 mx-auto mb-3" />
        <p className="text-slate-400 font-medium">No assignments yet</p>
        <p className="text-slate-500 text-sm mt-1">Enroll in a course to start submitting work</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {submissions.map((a) => {
        const cfg = STATUS_CONFIG[a.status];
        const Icon = cfg.icon;
        const isOpen = expanded === a.id;
        const courseName = a.lessons?.courses?.title ?? "Unknown Course";
        const lessonTitle = a.lessons?.title ?? "Unknown Lesson";
        const lessonId = a.lessons?.id ?? "";

        return (
          <div key={a.id} className="glass-card overflow-hidden transition-all duration-200">
            {/* Header */}
            <div className="flex items-center gap-4 p-5 cursor-pointer"
              onClick={() => setExpanded(isOpen ? null : a.id)}>
              <div className={cn("p-2.5 rounded-xl shrink-0", {
                "bg-yellow-500/10": a.status === "pending" || a.status === "submitted",
                "bg-emerald-500/10": a.status === "approved",
                "bg-red-500/10": a.status === "rejected",
              })}>
                <Icon className={cn("w-4 h-4", cfg.color)} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium text-sm">{lessonTitle}</p>
                <p className="text-slate-400 text-xs mt-0.5">{courseName}</p>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                  <span>Submitted: {timeAgo(a.submitted_at)}</span>
                  <span>·</span>
                  <span>{a.file_name}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {a.score != null && (
                  <div className="text-center">
                    <p className={cn("font-bold text-lg", a.score >= 75 ? "text-emerald-400" : "text-red-400")}>{a.score}</p>
                    <p className="text-slate-500 text-[10px]">/ 100</p>
                  </div>
                )}
                <Badge variant={cfg.variant}>
                  <Icon className="w-3 h-3" />{cfg.label}
                </Badge>
                {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </div>
            </div>

            {/* Expanded */}
            {isOpen && (
              <div className="px-5 pb-5 border-t border-white/5 pt-4 space-y-4 animate-fade-in">
                {a.feedback && (
                  <div className={cn("p-4 rounded-xl flex gap-3",
                    a.status === "approved"
                      ? "bg-emerald-500/8 border border-emerald-500/15"
                      : "bg-red-500/8 border border-red-500/15"
                  )}>
                    <MessageSquare className={cn("w-4 h-4 mt-0.5 shrink-0",
                      a.status === "approved" ? "text-emerald-400" : "text-red-400"
                    )} />
                    <div>
                      <p className={cn("text-xs font-medium mb-1",
                        a.status === "approved" ? "text-emerald-300" : "text-red-300"
                      )}>Instructor Feedback</p>
                      <p className="text-slate-300 text-sm leading-relaxed">{a.feedback}</p>
                    </div>
                  </div>
                )}

                {a.status === "approved" && a.score != null && (
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star key={s} className={cn("w-4 h-4",
                          (a.score! / 20) >= s ? "text-yellow-400 fill-yellow-400" : "text-slate-600"
                        )} />
                      ))}
                    </div>
                    <span className="text-slate-400 text-xs">{a.score}/100</span>
                  </div>
                )}

                {(a.status === "rejected") && lessonId && (
                  <div>
                    <p className="text-slate-300 text-sm font-medium mb-3">Resubmit your work</p>
                    <Dropzone
                      onUpload={(files) => handleUpload(lessonId, files)}
                      label="Drop your revised assignment here"
                      description="PDF or ZIP file — max 50MB"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
