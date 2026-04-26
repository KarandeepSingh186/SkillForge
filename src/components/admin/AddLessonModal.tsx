"use client";

import React, { useState, useCallback, useMemo } from "react";
import { useDropzone } from "react-dropzone";
import { createClient } from "@/lib/supabase/client";
import { getVideoUploadUrl, addLesson } from "@/lib/actions/course";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  X, Video, FileText, Upload, HelpCircle,
  Film, CheckCircle, Loader2, AlertCircle, FolderOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────

type LessonType = "video" | "article" | "assignment" | "quiz";

export interface CreatedLesson {
  id: string;
  title: string;
  lesson_type: LessonType;
  order_index: number;
  duration_secs: number;
  content: string | null;
  video_url: string | null;
  is_preview: boolean;
}

interface Props {
  courseId: string;
  nextOrderIndex: number;
  onClose: () => void;
  onCreated: (lesson: CreatedLesson) => void;
}

// ── Helpers ────────────────────────────────────────────────────────────

function formatDuration(secs: number): string {
  if (!secs) return "";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function readVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const vid = document.createElement("video");
    vid.preload = "metadata";
    vid.onloadedmetadata = () => {
      URL.revokeObjectURL(vid.src);
      resolve(isFinite(vid.duration) && vid.duration > 0 ? Math.round(vid.duration) : 0);
    };
    vid.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
    vid.src = url;
  });
}

function uploadFileToSignedUrl(
  signedUrl: string,
  file: File,
  onProgress: (pct: number) => void,
  accessToken?: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        onProgress(Math.min(95, Math.round((e.loaded / e.total) * 95)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        let msg = `Upload failed (HTTP ${xhr.status})`;
        try { msg = JSON.parse(xhr.responseText)?.error ?? msg; } catch {}
        reject(new Error(msg));
      }
    };

    xhr.onerror = () => reject(new Error("Network error — check your connection and try again."));
    xhr.onabort = () => reject(new Error("Upload was cancelled."));

    xhr.open("PUT", signedUrl);
    // Send the user's JWT so Supabase storage RLS can resolve auth.uid()
    // (cross-origin XHR doesn't send cookies, so we must set the header explicitly)
    if (accessToken) {
      xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    }
    xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
    xhr.send(file);
  });
}

const TYPE_OPTIONS: { value: LessonType; label: string; icon: React.ElementType; desc: string }[] = [
  { value: "video",      icon: Video,      label: "Video",      desc: "Upload an MP4 video" },
  { value: "article",    icon: FileText,   label: "Article",    desc: "Written content" },
  { value: "assignment", icon: Upload,     label: "Assignment", desc: "Task with submission" },
  { value: "quiz",       icon: HelpCircle, label: "Quiz",       desc: "Questions & answers" },
];

// ── Component ──────────────────────────────────────────────────────────

export function AddLessonModal({ courseId, nextOrderIndex, onClose, onCreated }: Props) {
  const supabase = useMemo(() => createClient(), []);

  const [title, setTitle]               = useState("");
  const [lessonType, setLessonType]     = useState<LessonType>("video");
  const [videoFile, setVideoFile]       = useState<File | null>(null);
  const [previewUrl, setPreviewUrl]     = useState<string | null>(null);
  const [durationSecs, setDurationSecs] = useState<number>(0);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError]               = useState<string | null>(null);
  const [phase, setPhase]               = useState<"idle" | "uploading" | "creating" | "done">("idle");

  // ── Video file selection ─────────────────────────────────────
  const onDrop = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;

    // Revoke any previous preview URL
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    setVideoFile(f);
    setError(null);

    // Detect duration asynchronously
    const secs = await readVideoDuration(f);
    setDurationSecs(secs);
  }, [previewUrl]);

  const { getRootProps, getInputProps, isDragActive, open: openFilePicker } = useDropzone({
    onDrop,
    accept: { "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv"] },
    maxFiles: 1,
    maxSize: 2 * 1024 * 1024 * 1024, // 2 GB
    noClick: true,   // We use a manual button so the whole zone doesn't act as a button
    noKeyboard: true,
  });

  function clearVideo() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setVideoFile(null);
    setDurationSecs(0);
    setUploadProgress(0);
  }

  // ── Submit ───────────────────────────────────────────────────
  async function handleCreate() {
    if (!title.trim()) { setError("Lesson title is required."); return; }
    if (lessonType === "video" && !videoFile) {
      setError("Please select a video file to upload.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let videoPath: string | undefined;

      // ── Phase 1: upload video (if applicable) ──
      if (lessonType === "video" && videoFile) {
        setPhase("uploading");

        // Get the user's JWT — needed so storage RLS can resolve auth.uid()
        // (cross-origin XHR doesn't send cookies automatically)
        const { data: { session } } = await supabase.auth.getSession();
        const accessToken = session?.access_token;

        // Get a signed upload URL from the server (service-role, bypasses all policies)
        const urlResult = await getVideoUploadUrl(courseId, videoFile.name);
        if (!urlResult.success || !urlResult.signedUrl || !urlResult.path) {
          throw new Error(urlResult.error ?? "Could not get upload URL from server.");
        }

        await uploadFileToSignedUrl(urlResult.signedUrl, videoFile, setUploadProgress, accessToken);
        videoPath = urlResult.path;
      }

      // ── Phase 2: create lesson record ──
      setPhase("creating");
      const result = await addLesson(courseId, {
        title:        title.trim(),
        lesson_type:  lessonType,
        order_index:  nextOrderIndex,
        duration_secs: durationSecs,
        ...(videoPath ? { video_url: videoPath } : {}),
      });

      if (!result.success || !result.lessonId) {
        throw new Error(result.error ?? "Failed to create lesson.");
      }

      setPhase("done");

      // Notify parent
      onCreated({
        id:           result.lessonId,
        title:        title.trim(),
        lesson_type:  lessonType,
        order_index:  nextOrderIndex,
        duration_secs: durationSecs,
        video_url:    videoPath ?? null,
        content:      null,
        is_preview:   false,
      });

    } catch (err: any) {
      setError(err.message ?? "Something went wrong. Please try again.");
      setPhase("idle");
      setUploadProgress(0);
    } finally {
      setIsSubmitting(false);
    }
  }

  const canCreate = title.trim().length > 0 && (lessonType !== "video" || !!videoFile);
  const isUploading = phase === "uploading";
  const isCreating  = phase === "creating";

  // ── Render ───────────────────────────────────────────────────
  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
        onClick={!isSubmitting ? onClose : undefined}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-lg glass-card border border-white/10 shadow-2xl animate-fade-in">

          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-white/[0.06]">
            <div>
              <h2 className="text-white font-semibold text-base">Add New Lesson</h2>
              <p className="text-slate-500 text-xs mt-0.5">Lesson #{nextOrderIndex}</p>
            </div>
            {!isSubmitting && (
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Body */}
          <div className="p-5 space-y-5">

            {/* Title */}
            <div className="space-y-1.5">
              <label className="text-sm text-slate-300 font-medium">
                Lesson Title <span className="text-red-400">*</span>
              </label>
              <Input
                value={title}
                onChange={(e) => { setTitle(e.target.value); setError(null); }}
                placeholder="e.g. Introduction to React Hooks"
                disabled={isSubmitting}
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && !isSubmitting && canCreate && handleCreate()}
              />
            </div>

            {/* Type selector */}
            <div className="space-y-1.5">
              <label className="text-sm text-slate-300 font-medium">Lesson Type</label>
              <div className="grid grid-cols-4 gap-2">
                {TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isActive = lessonType === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => { setLessonType(opt.value); clearVideo(); setError(null); }}
                      className={cn(
                        "flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border text-xs font-medium transition-all",
                        isActive
                          ? "bg-[#6c63ff]/15 border-[#6c63ff]/50 text-white"
                          : "bg-white/[0.03] border-white/[0.06] text-slate-400 hover:border-white/20 hover:text-white"
                      )}
                    >
                      <Icon className={cn("w-4 h-4", isActive && "text-[#6c63ff]")} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ── Video upload zone ── */}
            {lessonType === "video" && (
              <div className="space-y-3">
                <label className="text-sm text-slate-300 font-medium flex items-center justify-between">
                  <span>Video File <span className="text-red-400">*</span></span>
                  {durationSecs > 0 && (
                    <span className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" /> {formatDuration(durationSecs)}
                    </span>
                  )}
                </label>

                {/* File selected state */}
                {videoFile ? (
                  <div className="space-y-3">
                    {/* Preview */}
                    {previewUrl && (
                      <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-white/[0.06]">
                        <video
                          src={previewUrl}
                          controls
                          controlsList="nodownload nofullscreen"
                          className="w-full h-full"
                          preload="metadata"
                        />
                      </div>
                    )}

                    {/* File info + clear button */}
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-[#6c63ff]/5 border border-[#6c63ff]/20">
                      <Film className="w-4 h-4 text-[#a78bfa] shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-xs font-medium truncate">{videoFile.name}</p>
                        <p className="text-slate-500 text-[10px]">
                          {(videoFile.size / 1024 / 1024).toFixed(1)} MB
                          {durationSecs > 0 && ` · ${formatDuration(durationSecs)}`}
                        </p>
                      </div>
                      {!isSubmitting && (
                        <button
                          onClick={clearVideo}
                          className="p-1 text-slate-500 hover:text-red-400 transition-colors shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Progress bar */}
                    {isUploading && (
                      <div className="space-y-1.5">
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#6c63ff] to-[#00d4ff] transition-all duration-300"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                        <p className="text-xs text-slate-400 flex items-center gap-1.5">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          Uploading to Supabase… {uploadProgress}%
                        </p>
                      </div>
                    )}

                    {/* Replace button */}
                    {!isSubmitting && (
                      <div
                        {...getRootProps()}
                        className="rounded-lg border border-dashed border-white/10 cursor-pointer px-3 py-2 flex items-center justify-center gap-2 hover:border-[#6c63ff]/40 hover:bg-white/[0.02] transition-all"
                      >
                        <input {...getInputProps()} />
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); openFilePicker(); }}
                          className="flex items-center gap-1.5 text-slate-500 text-[11px] hover:text-white transition-colors"
                        >
                          <FolderOpen className="w-3 h-3" /> Choose a different video
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Drop zone — no file selected yet */
                  <div
                    {...getRootProps()}
                    className={cn(
                      "relative rounded-xl border-2 border-dashed transition-all",
                      isDragActive
                        ? "border-[#6c63ff] bg-[#6c63ff]/5 scale-[1.01]"
                        : "border-white/10 hover:border-[#6c63ff]/40 bg-white/[0.02]"
                    )}
                  >
                    <input {...getInputProps()} />
                    <div className="flex flex-col items-center justify-center gap-3 py-10 px-6 text-center">
                      <div className="w-14 h-14 rounded-full bg-[#6c63ff]/10 flex items-center justify-center">
                        <Video className="w-7 h-7 text-[#6c63ff]/60" />
                      </div>
                      <div>
                        <p className="text-slate-300 text-sm font-medium">
                          {isDragActive ? "Drop it here!" : "Drag your video here"}
                        </p>
                        <p className="text-slate-500 text-xs mt-1">
                          MP4, WebM, MOV, MKV — max 2 GB
                        </p>
                        <p className="text-slate-600 text-[10px] mt-0.5">
                          Duration will be detected automatically
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); openFilePicker(); }}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6c63ff]/15 border border-[#6c63ff]/30 text-white text-xs font-medium hover:bg-[#6c63ff]/25 transition-colors"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        Choose Video File
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/5 border border-red-500/20 text-red-400 text-xs">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 p-5 pt-0">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-slate-400"
            >
              Cancel
            </Button>

            <Button
              size="sm"
              onClick={handleCreate}
              disabled={!canCreate || isSubmitting}
              className="gap-2 min-w-[140px]"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Uploading… {uploadProgress}%
                </>
              ) : isCreating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Creating…
                </>
              ) : phase === "done" ? (
                <>
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                  Created!
                </>
              ) : (
                <>
                  <Film className="w-3.5 h-3.5" />
                  {lessonType === "video" ? "Upload & Create" : "Create Lesson"}
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
