"use client";

import React, { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import {
  updateCourseMeta,
  updateLesson,
  getVideoUploadUrl,
  deleteLesson,
} from "@/lib/actions/course";
import { createClient } from "@/lib/supabase/client";
import { AddLessonModal, type CreatedLesson } from "@/components/admin/AddLessonModal";
import { LessonMCQEditor } from "@/components/admin/LessonMCQEditor";
import { getLessonQuiz } from "@/lib/actions/lessonQuiz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { slugify, cn } from "@/lib/utils";
import {
  Upload,
  X,
  Plus,
  Video,
  FileText,
  Loader2,
  CheckCircle,
  Image as ImageIcon,
  Tag,
  Clock,
  Globe,
  EyeOff,
  ChevronDown,
  Trash2,
  GripVertical,
  Save,
  AlertCircle,
  Film,
  BookOpen,
  ClipboardList,
} from "lucide-react";

// ──────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────

interface LessonRow {
  id: string;
  title: string;
  lesson_type: "video" | "article" | "assignment" | "quiz";
  order_index: number;
  duration_secs: number;
  content: string | null;
  video_url: string | null;
  is_preview: boolean;
}

interface CourseEditorProps {
  courseId: string;
  initialCourse: {
    title: string;
    description: string | null;
    level: "beginner" | "intermediate" | "advanced";
    duration_hours: number;
    tags: string[];
    is_published: boolean;
    thumbnail_url: string | null;
  };
  initialLessons: LessonRow[];
}

type LessonType = "video" | "article" | "assignment" | "quiz";

// ──────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────

function parseDuration(str: string): number {
  if (!str) return 0;
  if (str.includes(":")) {
    const [min, sec] = str.split(":").map(Number);
    return (min || 0) * 60 + (sec || 0);
  }
  return parseInt(str, 10) || 0;
}

function formatDuration(secs: number): string {
  if (!secs) return "";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const LESSON_TYPE_CONFIG: Record<LessonType, { icon: React.ElementType; label: string; color: string }> = {
  video:      { icon: Video,    label: "Video",      color: "text-[#6c63ff] bg-[#6c63ff]/10" },
  article:    { icon: FileText, label: "Article",    color: "text-blue-400 bg-blue-500/10"   },
  assignment: { icon: Upload,   label: "Assignment", color: "text-orange-400 bg-orange-500/10" },
  quiz:       { icon: FileText, label: "Quiz",       color: "text-yellow-400 bg-yellow-500/10" },
};

// ──────────────────────────────────────────────────────────────
// Main Component
// ──────────────────────────────────────────────────────────────

export function CourseEditor({ courseId, initialCourse, initialLessons }: CourseEditorProps) {
  const router = useRouter();

  // ── Tab state ────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"details" | "curriculum" | "settings">("details");

  // ── Course metadata state ────────────────────────────────────
  const [title, setTitle]               = useState(initialCourse.title);
  const [description, setDescription]   = useState(initialCourse.description ?? "");
  const [level, setLevel]               = useState(initialCourse.level);
  const [durationHours, setDurationHours] = useState(String(initialCourse.duration_hours || ""));
  const [tags, setTags]                 = useState<string[]>(initialCourse.tags ?? []);
  const [tagInput, setTagInput]         = useState("");
  const [isPublished, setIsPublished]   = useState(initialCourse.is_published);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(initialCourse.thumbnail_url);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [metaSaving, setMetaSaving]     = useState(false);
  const [metaError, setMetaError]       = useState<string | null>(null);
  const [metaSaved, setMetaSaved]       = useState(false);

  // ── Lessons state ────────────────────────────────────────────
  const [lessons, setLessons] = useState<LessonRow[]>(
    [...initialLessons].sort((a, b) => a.order_index - b.order_index)
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Per-lesson local edit buffers (title, type, content, duration)
  const [lessonEdits, setLessonEdits] = useState<
    Record<string, Partial<LessonRow> & { durationStr?: string }>
  >({});
  // Per-lesson video file selection
  const [videoFiles, setVideoFiles] = useState<Record<string, File>>({});
  // Per-lesson video upload progress (0–100)
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});
  // Per-lesson saving / error state
  const [lessonSaving, setLessonSaving] = useState<Record<string, boolean>>({});
  const [lessonErrors, setLessonErrors] = useState<Record<string, string | null>>({});
  const [lessonSaved, setLessonSaved]   = useState<Record<string, boolean>>({});

  // Add-lesson modal
  const [showAddModal, setShowAddModal] = useState(false);

  // Delete confirmation
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // MCQ editor — which lesson has it open + cached quiz data
  const [mcqOpenId, setMcqOpenId] = useState<string | null>(null);
  const [lessonQuizzes, setLessonQuizzes] = useState<Record<string, any>>({});

  // ── Thumbnail dropzone ───────────────────────────────────────
  const onThumbnailDrop = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setThumbnailFile(f);
    setThumbnailPreview(URL.createObjectURL(f));
    setMetaSaved(false);
  }, []);

  const { getRootProps: getThumbnailRootProps, getInputProps: getThumbnailInputProps, isDragActive: isThumbnailDrag } =
    useDropzone({
      onDrop: onThumbnailDrop,
      accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
      maxFiles: 1,
      maxSize: 5 * 1024 * 1024,
    });

  // ── Tags ─────────────────────────────────────────────────────
  function addTag() {
    const t = tagInput.trim();
    if (t && !tags.includes(t) && tags.length < 10) {
      setTags([...tags, t]);
      setTagInput("");
      setMetaSaved(false);
    }
  }
  function removeTag(t: string) { setTags(tags.filter((x) => x !== t)); setMetaSaved(false); }

  // ── Save course metadata ──────────────────────────────────────
  async function saveMeta() {
    setMetaSaving(true);
    setMetaError(null);
    setMetaSaved(false);
    try {
      const supabase = createClient();
      let thumbnailUrl: string | undefined;

      if (thumbnailFile) {
        const ext = thumbnailFile.name.split(".").pop();
        const path = `courses/${courseId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("course-thumbnails")
          .upload(path, thumbnailFile, { upsert: true });
        if (upErr) throw new Error(`Thumbnail upload: ${upErr.message}`);
        const { data: urlData } = supabase.storage.from("course-thumbnails").getPublicUrl(path);
        thumbnailUrl = urlData.publicUrl;
        setThumbnailPreview(thumbnailUrl);
        setThumbnailFile(null);
      }

      const result = await updateCourseMeta(courseId, {
        title:          title.trim(),
        description:    description.trim() || undefined,
        level,
        duration_hours: parseFloat(durationHours) || 0,
        tags,
        is_published:   isPublished,
        ...(thumbnailUrl ? { thumbnail_url: thumbnailUrl } : {}),
      });

      if (!result.success) throw new Error(result.error);
      setMetaSaved(true);
      setTimeout(() => setMetaSaved(false), 3000);
    } catch (err: any) {
      setMetaError(err.message ?? "Failed to save.");
    } finally {
      setMetaSaving(false);
    }
  }

  // ── Lesson edit helpers ───────────────────────────────────────
  function getLessonEdit(lesson: LessonRow) {
    const edit = lessonEdits[lesson.id];
    return {
      title:       edit?.title       ?? lesson.title,
      lesson_type: (edit?.lesson_type ?? lesson.lesson_type) as LessonType,
      content:     edit?.content     ?? lesson.content ?? "",
      durationStr: edit?.durationStr ?? formatDuration(lesson.duration_secs),
      is_preview:  edit?.is_preview  ?? lesson.is_preview,
    };
  }

  function patchEdit(id: string, patch: Partial<LessonRow> & { durationStr?: string }) {
    setLessonEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
    setLessonSaved((prev) => ({ ...prev, [id]: false }));
  }

  // ── Video file drop for a lesson ──────────────────────────────
  function onVideoDrop(lessonId: string, file: File) {
    setVideoFiles((prev) => ({ ...prev, [lessonId]: file }));
    setLessonSaved((prev) => ({ ...prev, [lessonId]: false }));
  }

  function onVideoDurationDetected(lessonId: string, secs: number) {
    // Only overwrite duration if it's not already set
    const currentStr = lessonEdits[lessonId]?.durationStr;
    if (!currentStr) {
      patchEdit(lessonId, { durationStr: formatDuration(secs) });
    }
  }

  // ── Upload via signed URL (XHR for progress) ─────────────────
  function uploadViaSignedUrl(
    signedUrl: string,
    file: File,
    lessonId: string,
    accessToken?: string,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const pct = Math.min(95, Math.round((e.loaded / e.total) * 95));
          setUploadProgress((prev) => ({ ...prev, [lessonId]: pct }));
        }
      };

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadProgress((prev) => ({ ...prev, [lessonId]: 100 }));
          resolve();
        } else {
          let msg = `Upload failed (HTTP ${xhr.status})`;
          try { msg = JSON.parse(xhr.responseText)?.error ?? msg; } catch {}
          reject(new Error(msg));
        }
      };

      xhr.onerror = () => reject(new Error("Network error during video upload."));
      xhr.onabort = () => reject(new Error("Upload was cancelled."));

      xhr.open("PUT", signedUrl);
      // Send the user's JWT so Supabase storage RLS can resolve auth.uid()
      // (cross-origin XHR doesn't send cookies automatically)
      if (accessToken) {
        xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
      }
      xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
      xhr.send(file);
    });
  }

  // ── Save a lesson ─────────────────────────────────────────────
  async function saveLesson(lesson: LessonRow) {
    setLessonSaving((prev) => ({ ...prev, [lesson.id]: true }));
    setLessonErrors((prev) => ({ ...prev, [lesson.id]: null }));
    setLessonSaved((prev) => ({ ...prev, [lesson.id]: false }));

    try {
      const edit = getLessonEdit(lesson);
      let videoPath: string | undefined;

      const videoFile = videoFiles[lesson.id];
      if (videoFile) {
        // Get the user's JWT — needed so storage RLS can resolve auth.uid()
        // (cross-origin XHR doesn't send cookies automatically)
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        const accessToken = session?.access_token;

        // Step 1: Get a signed upload URL from the server (service role — bypasses all policies)
        setUploadProgress((prev) => ({ ...prev, [lesson.id]: 1 }));
        const urlResult = await getVideoUploadUrl(courseId, videoFile.name);
        if (!urlResult.success || !urlResult.signedUrl || !urlResult.path) {
          throw new Error(urlResult.error ?? "Could not get upload URL.");
        }

        // Step 2: Upload via XHR to the signed URL for real progress
        await uploadViaSignedUrl(urlResult.signedUrl, videoFile, lesson.id, accessToken);
        videoPath = urlResult.path;
      }

      const result = await updateLesson(lesson.id, courseId, {
        title:        edit.title.trim(),
        lesson_type:  edit.lesson_type,
        content:      edit.content || undefined,
        duration_secs: parseDuration(edit.durationStr),
        is_preview:   edit.is_preview,
        ...(videoPath ? { video_url: videoPath } : {}),
      });

      if (!result.success) throw new Error(result.error);

      // Commit changes to local state
      setLessons((prev) =>
        prev.map((l) =>
          l.id === lesson.id
            ? {
                ...l,
                title:        edit.title.trim(),
                lesson_type:  edit.lesson_type,
                content:      edit.content || null,
                duration_secs: parseDuration(edit.durationStr),
                is_preview:   edit.is_preview,
                ...(videoPath ? { video_url: videoPath } : {}),
              }
            : l
        )
      );
      // Clear buffers
      setLessonEdits((prev) => { const n = { ...prev }; delete n[lesson.id]; return n; });
      setVideoFiles((prev) => { const n = { ...prev }; delete n[lesson.id]; return n; });
      setUploadProgress((prev) => { const n = { ...prev }; delete n[lesson.id]; return n; });
      setLessonSaved((prev) => ({ ...prev, [lesson.id]: true }));
      setTimeout(() => setLessonSaved((prev) => ({ ...prev, [lesson.id]: false })), 3000);
    } catch (err: any) {
      setLessonErrors((prev) => ({ ...prev, [lesson.id]: err.message ?? "Save failed." }));
    } finally {
      setLessonSaving((prev) => ({ ...prev, [lesson.id]: false }));
    }
  }

  // ── Toggle MCQ editor for a lesson ───────────────────────────
  async function toggleMCQEditor(lessonId: string) {
    if (mcqOpenId === lessonId) {
      setMcqOpenId(null);
      return;
    }
    // Fetch existing quiz if not cached
    if (!lessonQuizzes[lessonId]) {
      const quiz = await getLessonQuiz(lessonId);
      setLessonQuizzes((prev) => ({ ...prev, [lessonId]: quiz ?? null }));
    }
    setMcqOpenId(lessonId);
  }

  // ── Delete a lesson ───────────────────────────────────────────
  async function handleDeleteLesson(lessonId: string) {
    const result = await deleteLesson(lessonId, courseId);
    if (result.success) {
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      if (expandedId === lessonId) setExpandedId(null);
      setDeletingId(null);
    }
  }

  // ── Callback when a lesson is created via the modal ──────────
  function handleLessonCreated(lesson: CreatedLesson) {
    setLessons((prev) => [...prev, lesson as LessonRow]);
    setExpandedId(lesson.id);
    setShowAddModal(false);
  }

  // ──────────────────────────────────────────────────────────────
  // Render
  // ──────────────────────────────────────────────────────────────

  const TABS = [
    { id: "details",    label: "Details",    icon: BookOpen },
    { id: "curriculum", label: "Curriculum", icon: Film     },
    { id: "settings",   label: "Settings",   icon: Globe    },
  ] as const;

  return (
    <>
    {/* Add Lesson Modal */}
    {showAddModal && (
      <AddLessonModal
        courseId={courseId}
        nextOrderIndex={lessons.length + 1}
        onClose={() => setShowAddModal(false)}
        onCreated={handleLessonCreated}
      />
    )}

    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

      {/* ── Left: editor tabs ── */}
      <div className="xl:col-span-2 space-y-5">

        {/* Tab bar */}
        <div className="glass-card p-1 flex gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all",
                  activeTab === tab.id
                    ? "bg-gradient-to-r from-[#6c63ff]/20 to-[#6c63ff]/10 text-white border border-[#6c63ff]/20"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* ── Tab: Details ──────────────────────────────────────── */}
        {activeTab === "details" && (
          <div className="glass-card p-6 space-y-5 animate-fade-in">
            <h2 className="text-white font-semibold">Course Details</h2>

            {/* Title */}
            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Course Title *</label>
              <Input
                value={title}
                onChange={(e) => { setTitle(e.target.value); setMetaSaved(false); }}
                placeholder="e.g. React & Next.js Mastery"
              />
              {title && (
                <p className="text-xs text-slate-500">
                  Slug: <span className="text-[#6c63ff] font-mono">{slugify(title)}</span>
                </p>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Description</label>
              <Textarea
                value={description}
                onChange={(e) => { setDescription(e.target.value); setMetaSaved(false); }}
                placeholder="Write a compelling course overview..."
                rows={4}
              />
            </div>

            {/* Level + Duration */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium">Difficulty Level</label>
                <Select value={level} onValueChange={(v) => { setLevel(v as typeof level); setMetaSaved(false); }}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">🟢 Beginner</SelectItem>
                    <SelectItem value="intermediate">🔵 Intermediate</SelectItem>
                    <SelectItem value="advanced">🟣 Advanced</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> Duration (hours)
                </label>
                <Input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={durationHours}
                  onChange={(e) => { setDurationHours(e.target.value); setMetaSaved(false); }}
                  placeholder="e.g. 24.5"
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" /> Skill Tags
              </label>
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                  placeholder="Add a skill tag (press Enter)"
                  className="flex-1"
                />
                <Button type="button" variant="outline" size="sm" onClick={addTag}>
                  <Plus className="w-3.5 h-3.5" />
                </Button>
              </div>
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {tags.map((t) => (
                    <span key={t} className="badge-skill flex items-center gap-1.5">
                      {t}
                      <button type="button" onClick={() => removeTag(t)} className="opacity-60 hover:opacity-100">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Save Details */}
            <div className="pt-2 flex items-center gap-3">
              <Button
                onClick={saveMeta}
                disabled={metaSaving || !title.trim()}
                className="gap-2"
              >
                {metaSaving
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</>
                  : metaSaved
                    ? <><CheckCircle className="w-4 h-4 text-emerald-400" />Saved!</>
                    : <><Save className="w-4 h-4" />Save Details</>
                }
              </Button>
              {metaError && (
                <p className="text-red-400 text-xs flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />{metaError}
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Tab: Curriculum ───────────────────────────────────── */}
        {activeTab === "curriculum" && (
          <div className="space-y-3 animate-fade-in">

            {/* Header */}
            <div className="glass-card p-4 flex items-center justify-between">
              <div>
                <h2 className="text-white font-semibold">Curriculum</h2>
                <p className="text-slate-400 text-xs mt-0.5">{lessons.length} lesson{lessons.length !== 1 ? "s" : ""}</p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setShowAddModal(true)}
                className="gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Add Lesson
              </Button>
            </div>

            {/* Lesson list */}
            {lessons.length === 0 ? (
              <div className="glass-card py-14 text-center">
                <Film className="w-10 h-10 text-slate-600 mx-auto mb-3" />
                <p className="text-slate-400 text-sm font-medium">No lessons yet</p>
                <p className="text-slate-500 text-xs mt-1 mb-5">Click "Add Lesson" to create your first lesson and upload a video</p>
                <Button size="sm" onClick={() => setShowAddModal(true)} className="gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add First Lesson
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {lessons.map((lesson, i) => {
                  const isExpanded = expandedId === lesson.id;
                  const edit = getLessonEdit(lesson);
                  const cfg  = LESSON_TYPE_CONFIG[lesson.lesson_type] ?? LESSON_TYPE_CONFIG.video;
                  const Icon = cfg.icon;
                  const isDeleting = deletingId === lesson.id;

                  return (
                    <div
                      key={lesson.id}
                      className={cn(
                        "glass-card overflow-hidden transition-all border",
                        isExpanded ? "border-[#6c63ff]/40" : "border-transparent"
                      )}
                    >
                      {/* Lesson header row */}
                      <div
                        className="flex items-center gap-3 p-3.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
                        onClick={() => setExpandedId(isExpanded ? null : lesson.id)}
                      >
                        <GripVertical className="w-4 h-4 text-slate-600 cursor-grab shrink-0" />
                        <span className="text-slate-500 text-xs font-mono w-6 shrink-0 text-center">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className={cn("p-1.5 rounded-lg shrink-0", cfg.color)}>
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        <span className="flex-1 text-white text-sm font-medium truncate">
                          {lesson.title}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {lesson.video_url && lesson.lesson_type === "video" && (
                            <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                              Video ✓
                            </span>
                          )}
                          {lesson.content && (
                            <span className="text-[10px] text-blue-400 bg-blue-500/10 border border-blue-500/20 px-1.5 py-0.5 rounded">
                              Content ✓
                            </span>
                          )}
                          {lessonQuizzes[lesson.id] && (
                            <span className="text-[10px] text-[#a78bfa] bg-[#6c63ff]/10 border border-[#6c63ff]/20 px-1.5 py-0.5 rounded">
                              Quiz ✓
                            </span>
                          )}
                          <ChevronDown
                            className={cn("w-4 h-4 text-slate-400 transition-transform", isExpanded && "rotate-180")}
                          />
                        </div>
                      </div>

                      {/* Expanded editor */}
                      {isExpanded && (
                        <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] space-y-4 animate-fade-in">

                          {/* Title + type + duration */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-1 space-y-1.5">
                              <label className="text-xs text-slate-400 font-medium">Title</label>
                              <Input
                                value={edit.title}
                                onChange={(e) => patchEdit(lesson.id, { title: e.target.value })}
                                placeholder="Lesson title"
                                className="h-8 text-xs"
                              />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs text-slate-400 font-medium">Type</label>
                              <Select
                                value={edit.lesson_type}
                                onValueChange={(v) => patchEdit(lesson.id, { lesson_type: v as LessonType })}
                              >
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="video">Video</SelectItem>
                                  <SelectItem value="article">Article</SelectItem>
                                  <SelectItem value="assignment">Assignment</SelectItem>
                                  <SelectItem value="quiz">Quiz</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs text-slate-400 font-medium">Duration (MM:SS)</label>
                              <Input
                                value={edit.durationStr}
                                onChange={(e) => patchEdit(lesson.id, { durationStr: e.target.value })}
                                placeholder="00:00"
                                className="h-8 text-xs font-mono text-center"
                              />
                            </div>
                          </div>

                          {/* Preview toggle */}
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => patchEdit(lesson.id, { is_preview: !edit.is_preview })}
                              className={cn(
                                "relative w-8 h-4 rounded-full transition-colors duration-200 shrink-0",
                                edit.is_preview ? "bg-[#6c63ff]" : "bg-white/10"
                              )}
                            >
                              <span className={cn(
                                "absolute top-0.5 w-3 h-3 rounded-full bg-white shadow transition-transform duration-200",
                                edit.is_preview ? "left-4.5" : "left-0.5",
                              )} style={{ transform: edit.is_preview ? "translateX(18px)" : "translateX(2px)" }} />
                            </button>
                            <span className="text-xs text-slate-400">
                              Free preview — students can watch without enrolling
                            </span>
                          </div>

                          {/* ── Video upload ─────────────────────────────── */}
                          {edit.lesson_type === "video" && (
                            <VideoUploadZone
                              existingVideoUrl={lesson.video_url}
                              videoFile={videoFiles[lesson.id] ?? null}
                              uploadProgress={uploadProgress[lesson.id]}
                              onFileDrop={(f) => onVideoDrop(lesson.id, f)}
                              onClearFile={() => {
                                setVideoFiles((prev) => { const n = { ...prev }; delete n[lesson.id]; return n; });
                                setUploadProgress((prev) => { const n = { ...prev }; delete n[lesson.id]; return n; });
                              }}
                              onDurationDetected={(secs) => onVideoDurationDetected(lesson.id, secs)}
                            />
                          )}

                          {/* ── Article / Assignment / Quiz content ───────── */}
                          {(edit.lesson_type === "article" ||
                            edit.lesson_type === "assignment" ||
                            edit.lesson_type === "quiz") && (
                            <div className="space-y-1.5">
                              <label className="text-xs text-slate-400 font-medium">
                                {edit.lesson_type === "article"
                                  ? "Article Content (Markdown supported)"
                                  : edit.lesson_type === "assignment"
                                    ? "Assignment Instructions"
                                    : "Quiz Description / Instructions"}
                              </label>
                              <Textarea
                                value={edit.content}
                                onChange={(e) => patchEdit(lesson.id, { content: e.target.value })}
                                placeholder={
                                  edit.lesson_type === "article"
                                    ? "Write your article content here…\n\nSupports **bold**, _italic_, and `code` formatting."
                                    : edit.lesson_type === "assignment"
                                      ? "Describe the assignment task, expected deliverables, and submission format…"
                                      : "Describe the quiz questions or instructions…"
                                }
                                rows={8}
                                className="text-sm font-mono resize-y"
                              />
                              <p className="text-xs text-slate-600">
                                {edit.content?.length ?? 0} characters
                              </p>
                            </div>
                          )}

                          {/* Lesson Notes (for video lessons) */}
                          {edit.lesson_type === "video" && (
                            <div className="space-y-1.5">
                              <label className="text-xs text-slate-400 font-medium">Lesson Notes (optional)</label>
                              <Textarea
                                value={edit.content}
                                onChange={(e) => patchEdit(lesson.id, { content: e.target.value })}
                                placeholder="Add supplementary notes, links, or resources for this video lesson…"
                                rows={4}
                                className="text-sm resize-y"
                              />
                            </div>
                          )}

                          {/* ── MCQ Quiz Editor (for assignment/quiz lesson types) ── */}
                          {(edit.lesson_type === "assignment" || edit.lesson_type === "quiz") && (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                                  <ClipboardList className="w-3.5 h-3.5 text-[#6c63ff]" />
                                  MCQ Questions
                                  {lessonQuizzes[lesson.id] && (
                                    <span className="text-emerald-400 ml-1">
                                      ✓ {lessonQuizzes[lesson.id].questions?.length ?? 0} questions saved
                                    </span>
                                  )}
                                </span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs gap-1.5 border-[#6c63ff]/30 text-[#a78bfa] hover:bg-[#6c63ff]/10"
                                  onClick={() => toggleMCQEditor(lesson.id)}
                                >
                                  <ClipboardList className="w-3 h-3" />
                                  {mcqOpenId === lesson.id
                                    ? "Close Editor"
                                    : lessonQuizzes[lesson.id]
                                      ? "Edit Questions"
                                      : "Add Questions"}
                                </Button>
                              </div>
                              {mcqOpenId === lesson.id && (
                                <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                                  <LessonMCQEditor
                                    lessonId={lesson.id}
                                    courseId={courseId}
                                    lessonTitle={lesson.title}
                                    existingQuiz={lessonQuizzes[lesson.id]}
                                    onSaved={() => {
                                      // Refresh quiz data after save
                                      getLessonQuiz(lesson.id).then((quiz) => {
                                        setLessonQuizzes((prev) => ({ ...prev, [lesson.id]: quiz ?? null }));
                                      });
                                    }}
                                  />
                                </div>
                              )}
                            </div>
                          )}

                          {/* Save / Delete row */}
                          <div className="flex items-center gap-3 pt-1">
                            <Button
                              size="sm"
                              onClick={() => saveLesson(lesson)}
                              disabled={lessonSaving[lesson.id]}
                              className="gap-1.5"
                            >
                              {lessonSaving[lesson.id]
                                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</>
                                : lessonSaved[lesson.id]
                                  ? <><CheckCircle className="w-3.5 h-3.5 text-emerald-400" />Saved!</>
                                  : <><Save className="w-3.5 h-3.5" />Save Lesson</>
                              }
                            </Button>

                            {lessonErrors[lesson.id] && (
                              <p className="text-red-400 text-xs flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" />{lessonErrors[lesson.id]}
                              </p>
                            )}

                            <div className="ml-auto">
                              {isDeleting ? (
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-red-400">Delete this lesson?</span>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="text-red-400 border-red-500/30 hover:bg-red-500/10 h-7 text-xs"
                                    onClick={() => handleDeleteLesson(lesson.id)}
                                  >
                                    Yes, delete
                                  </Button>
                                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setDeletingId(null)}>
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-slate-500 hover:text-red-400 hover:bg-red-500/10 h-7 text-xs gap-1"
                                  onClick={() => setDeletingId(lesson.id)}
                                >
                                  <Trash2 className="w-3 h-3" /> Delete
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── Tab: Settings ─────────────────────────────────────── */}
        {activeTab === "settings" && (
          <div className="glass-card p-6 space-y-5 animate-fade-in">
            <h2 className="text-white font-semibold">Course Settings</h2>

            {/* Publish toggle */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div className="flex items-center gap-3">
                {isPublished
                  ? <Globe className="w-5 h-5 text-emerald-400" />
                  : <EyeOff className="w-5 h-5 text-slate-500" />
                }
                <div>
                  <p className="text-white text-sm font-medium">
                    {isPublished ? "Published" : "Draft"}
                  </p>
                  <p className="text-slate-400 text-xs">
                    {isPublished
                      ? "Students can enroll and view this course"
                      : "Only admins can see this course"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setIsPublished(!isPublished); setMetaSaved(false); }}
                className={cn(
                  "relative w-11 h-6 rounded-full transition-colors duration-200",
                  isPublished ? "bg-emerald-500" : "bg-[#2a2a3d]"
                )}
              >
                <span className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white transition-transform duration-200",
                  isPublished ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>

            <Button onClick={saveMeta} disabled={metaSaving} className="gap-2">
              {metaSaving
                ? <><Loader2 className="w-4 h-4 animate-spin" />Saving…</>
                : isPublished
                  ? <><Globe className="w-4 h-4" />Publish Course</>
                  : <><EyeOff className="w-4 h-4" />Save as Draft</>
              }
            </Button>
            {metaError && <p className="text-red-400 text-xs">{metaError}</p>}
            {metaSaved && <p className="text-emerald-400 text-xs">Settings saved!</p>}
          </div>
        )}
      </div>

      {/* ── Right: thumbnail + summary ── */}
      <div className="space-y-5">

        {/* Thumbnail */}
        <div className="glass-card p-5">
          <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-400" /> Course Thumbnail
          </h3>

          <div
            {...getThumbnailRootProps()}
            className={cn(
              "relative aspect-video rounded-xl border-2 border-dashed cursor-pointer",
              "flex flex-col items-center justify-center gap-2 transition-all",
              isThumbnailDrag
                ? "border-[#6c63ff] bg-[#6c63ff]/5"
                : "border-[#2a2a3d] hover:border-[#6c63ff]/50 hover:bg-white/[0.02]"
            )}
          >
            <input {...getThumbnailInputProps()} />
            {thumbnailPreview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={thumbnailPreview}
                  alt="Thumbnail"
                  className="absolute inset-0 w-full h-full object-cover rounded-xl"
                />
                <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <span className="text-white text-xs font-medium flex items-center gap-1.5">
                    <Upload className="w-4 h-4" /> Replace
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="p-2.5 rounded-xl bg-white/5">
                  <ImageIcon className="w-5 h-5 text-slate-500" />
                </div>
                <p className="text-slate-400 text-xs font-medium">
                  {isThumbnailDrag ? "Drop it!" : "Drop or click to upload"}
                </p>
                <p className="text-slate-600 text-[10px]">JPG, PNG, WEBP — max 5MB</p>
              </>
            )}
          </div>

          {thumbnailFile && (
            <p className="text-xs text-amber-400 mt-2 text-center">
              ⚠ Unsaved — click "Save Details" to upload
            </p>
          )}
          {thumbnailPreview && !thumbnailFile && (
            <button
              type="button"
              onClick={() => { setThumbnailPreview(null); setThumbnailFile(null); }}
              className="mt-2 w-full text-xs text-slate-500 hover:text-red-400 transition-colors flex items-center justify-center gap-1"
            >
              <X className="w-3 h-3" /> Remove thumbnail
            </button>
          )}
        </div>

        {/* Summary card */}
        <div className="glass-card p-5 space-y-3">
          <h3 className="text-white font-semibold text-sm">Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-400">Lessons</span>
              <span className="text-white font-medium">{lessons.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Level</span>
              <Badge variant={level as any}>{level}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Duration</span>
              <span className="text-white font-medium">{durationHours || "—"}h</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Tags</span>
              <span className="text-white font-medium">{tags.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Status</span>
              <Badge variant={isPublished ? "success" : "secondary"}>
                {isPublished ? "Published" : "Draft"}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">With Video</span>
              <span className="text-white font-medium">
                {lessons.filter((l) => l.video_url && l.lesson_type === "video").length}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
  );
}

// ──────────────────────────────────────────────────────────────
// VideoUploadZone sub-component
// ──────────────────────────────────────────────────────────────

function VideoUploadZone({
  existingVideoUrl,
  videoFile,
  uploadProgress,
  onFileDrop,
  onClearFile,
  onDurationDetected,
}: {
  existingVideoUrl: string | null;
  videoFile: File | null;
  uploadProgress?: number;
  onFileDrop: (f: File) => void;
  onClearFile: () => void;
  onDurationDetected?: (secs: number) => void;
}) {
  // Object URL for preview / duration detection — created when file is selected
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const onDrop = useCallback(
    (files: File[]) => {
      const f = files[0];
      if (!f) return;

      // Revoke any previous object URL to avoid memory leaks
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(f);
      setPreviewUrl(url);

      // Read duration via a hidden video element
      if (onDurationDetected) {
        const vid = document.createElement("video");
        vid.preload = "metadata";
        vid.onloadedmetadata = () => {
          if (isFinite(vid.duration) && vid.duration > 0) {
            onDurationDetected(Math.round(vid.duration));
          }
          URL.revokeObjectURL(vid.src);
        };
        vid.src = url;
      }

      onFileDrop(f);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onFileDrop, onDurationDetected]
  );

  // Clean up the preview object URL when the file is cleared
  function handleClear() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    onClearFile();
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "video/*": [".mp4", ".webm", ".mov", ".avi", ".mkv"] },
    maxFiles: 1,
    maxSize: 2 * 1024 * 1024 * 1024, // 2 GB
  });

  const hasExisting = !!existingVideoUrl;
  const isUploading = uploadProgress !== undefined && uploadProgress > 0 && uploadProgress < 100;

  return (
    <div className="space-y-2">
      <label className="text-xs text-slate-400 font-medium">
        Lesson Video {hasExisting ? "(replace existing)" : ""}
      </label>

      {/* ── Existing video indicator (no new file chosen) ── */}
      {hasExisting && !videoFile && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-xs text-emerald-400">
          <CheckCircle className="w-3.5 h-3.5 shrink-0" />
          <span className="flex-1 truncate font-mono">
            {existingVideoUrl!.split("/").pop()}
          </span>
          <span className="text-emerald-600 shrink-0">Stored in Supabase</span>
        </div>
      )}

      {/* ── New file selected: preview + info bar ── */}
      {videoFile && (
        <div className="space-y-2">
          {/* Video preview */}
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

          {/* File info bar */}
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#6c63ff]/5 border border-[#6c63ff]/20 text-xs text-[#a78bfa]">
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span className="flex-1 truncate">{videoFile.name}</span>
            <span className="text-slate-500 shrink-0">
              {(videoFile.size / 1024 / 1024).toFixed(1)} MB
            </span>
            {!isUploading && (
              <button onClick={handleClear} className="hover:text-red-400 shrink-0 ml-1">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Upload progress bar ── */}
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

      {/* ── Dropzone (shown when no file selected, or to replace) ── */}
      {!videoFile && (
        <div
          {...getRootProps()}
          className={cn(
            "rounded-xl border-2 border-dashed cursor-pointer px-4 py-7",
            "flex flex-col items-center gap-2 transition-all",
            isDragActive
              ? "border-[#6c63ff] bg-[#6c63ff]/5 scale-[1.01]"
              : "border-[#2a2a3d] hover:border-[#6c63ff]/40 hover:bg-white/[0.02]"
          )}
        >
          <input {...getInputProps()} />
          <div className="p-3 rounded-xl bg-white/5">
            <Video className="w-6 h-6 text-slate-400" />
          </div>
          <div className="text-center">
            <p className="text-slate-300 text-xs font-medium">
              {isDragActive ? "Drop the video!" : hasExisting ? "Drop a new video to replace" : "Drop video here, or click to browse"}
            </p>
            <p className="text-slate-600 text-[10px] mt-1">
              MP4, WebM, MOV, MKV — max 2 GB · Duration will be auto-filled
            </p>
          </div>
        </div>
      )}

      {/* Replace button when file is already selected */}
      {videoFile && !isUploading && (
        <div
          {...getRootProps()}
          className="rounded-lg border border-dashed border-white/10 cursor-pointer px-3 py-2 flex items-center justify-center gap-2 hover:border-[#6c63ff]/40 hover:bg-white/[0.02] transition-all"
        >
          <input {...getInputProps()} />
          <Upload className="w-3 h-3 text-slate-500" />
          <span className="text-slate-500 text-[11px]">Choose a different video</span>
        </div>
      )}
    </div>
  );
}
