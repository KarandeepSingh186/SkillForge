"use client";

import React, { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { createClient } from "@/lib/supabase/client";
import { slugify, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AddLessonModal, type CreatedLesson } from "@/components/admin/AddLessonModal";
import {
  Upload, X, Plus, Video, FileText, Loader2, CheckCircle,
  Image as ImageIcon, BookOpen, Tag, Clock, Globe, EyeOff,
  Film, HelpCircle, GripVertical, Trash2, Save, ArrowRight,
  AlertCircle,
} from "lucide-react";

// ── Lesson type display config ─────────────────────────────────────────────

const LESSON_TYPE_CFG: Record<string, { icon: React.ElementType; color: string; label: string }> = {
  video:      { icon: Film,       color: "bg-[#6c63ff]/10 text-[#6c63ff]",    label: "Video"      },
  article:    { icon: FileText,   color: "bg-blue-500/10 text-blue-400",       label: "Article"    },
  assignment: { icon: Upload,     color: "bg-orange-500/10 text-orange-400",   label: "Assignment" },
  quiz:       { icon: HelpCircle, color: "bg-yellow-500/10 text-yellow-400",   label: "Quiz"       },
};

function formatDur(secs: number) {
  if (!secs) return "—";
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// ── Course creation helpers ─────────────────────────────────────────────────

async function createDraftCourse(opts: {
  title: string;
  description: string;
  level: string;
  durationHours: string;
  tags: string[];
  thumbnailFile: File | null;
}): Promise<{ courseId: string | null; error: string | null }> {
  const supabase = createClient();
  const slug = slugify(opts.title);

  let thumbnailUrl: string | null = null;
  if (opts.thumbnailFile) {
    const ext = opts.thumbnailFile.name.split(".").pop();
    const filePath = `courses/${Date.now()}.${ext}`;
    const { error: uploadErr } = await supabase.storage
      .from("course-thumbnails")
      .upload(filePath, opts.thumbnailFile, { upsert: false });
    if (uploadErr) return { courseId: null, error: `Thumbnail upload failed: ${uploadErr.message}` };
    const { data: urlData } = supabase.storage.from("course-thumbnails").getPublicUrl(filePath);
    thumbnailUrl = urlData.publicUrl;
  }

  const { data, error } = await supabase
    .from("courses")
    .insert({
      title:          opts.title.trim(),
      slug,
      description:    opts.description.trim() || null,
      level:          opts.level,
      duration_hours: parseFloat(opts.durationHours) || 0,
      tags:           opts.tags,
      is_published:   false,
      thumbnail_url:  thumbnailUrl,
    })
    .select("id")
    .single();

  if (error) return { courseId: null, error: error.message };
  return { courseId: data.id, error: null };
}

// ── Component ──────────────────────────────────────────────────────────────

type Tab = "details" | "curriculum" | "settings";

export function CourseCreatorForm() {
  const router = useRouter();

  // Phase tracking
  const [courseId, setCourseId]       = useState<string | null>(null);
  const [activeTab, setActiveTab]     = useState<Tab>("details");
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [saving, setSaving]           = useState(false);
  const [success, setSuccess]         = useState(false);
  const [error, setError]             = useState<string | null>(null);

  // Course fields
  const [title, setTitle]             = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel]             = useState<"beginner" | "intermediate" | "advanced">("beginner");
  const [durationHours, setDurationHours] = useState("");
  const [tagInput, setTagInput]       = useState("");
  const [tags, setTags]               = useState<string[]>([]);
  const [isPublished, setIsPublished] = useState(false);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [thumbnailFile, setThumbnailFile]       = useState<File | null>(null);

  // Curriculum (only populated after course is created)
  const [lessons, setLessons]         = useState<CreatedLesson[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);

  const slug = slugify(title);

  // ── Thumbnail dropzone ──────────────────────────────────────────────────

  const onThumbnailDrop = useCallback((files: File[]) => {
    const file = files[0];
    if (!file) return;
    setThumbnailFile(file);
    setThumbnailPreview(URL.createObjectURL(file));
  }, []);

  const { getRootProps: getThumbProps, getInputProps: getThumbInput, isDragActive: isThumbDrag } =
    useDropzone({
      onDrop: onThumbnailDrop,
      accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
      maxFiles: 1,
    });

  // ── Tag helpers ─────────────────────────────────────────────────────────

  function addTag() {
    const t = tagInput.trim();
    if (t && !tags.includes(t) && tags.length < 8) {
      setTags([...tags, t]);
      setTagInput("");
    }
  }

  // ── Save / create course ─────────────────────────────────────────────────

  async function ensureCourseCreated(): Promise<string | null> {
    if (courseId) return courseId;
    if (!title.trim()) {
      setError("Please enter a course title first.");
      setActiveTab("details");
      return null;
    }
    setCreatingCourse(true);
    setError(null);
    const { courseId: id, error: err } = await createDraftCourse({
      title, description, level, durationHours, tags, thumbnailFile,
    });
    setCreatingCourse(false);
    if (err) { setError(err); return null; }
    setCourseId(id!);
    return id;
  }

  // ── Tab navigation — auto-save when leaving Details ─────────────────────

  async function handleTabChange(tab: Tab) {
    if (tab === "curriculum" || tab === "settings") {
      const id = await ensureCourseCreated();
      if (!id) return;
    }
    setActiveTab(tab);
  }

  // ── Add Lesson button ────────────────────────────────────────────────────

  async function handleAddLesson() {
    const id = await ensureCourseCreated();
    if (!id) return;
    setActiveTab("curriculum");
    setShowAddModal(true);
  }

  // ── Remove lesson from local list (already deleted in DB by CourseEditor action) ──

  function handleLessonCreated(lesson: CreatedLesson) {
    setLessons((prev) => [...prev, lesson]);
    setShowAddModal(false);
  }

  // ── Final publish / finish ───────────────────────────────────────────────

  async function handleFinish() {
    if (!courseId) return;
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase
      .from("courses")
      .update({ is_published: isPublished, updated_at: new Date().toISOString() })
      .eq("id", courseId);
    setSaving(false);
    if (err) { setError(err.message); return; }
    setSuccess(true);
    setTimeout(() => router.push(`/admin/courses/${courseId}/edit`), 1200);
  }

  // ── Success screen ───────────────────────────────────────────────────────

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
        <div className="w-16 h-16 rounded-full bg-emerald-500/15 flex items-center justify-center mb-4">
          <CheckCircle className="w-8 h-8 text-emerald-400" />
        </div>
        <h2 className="text-white text-xl font-bold mb-2">
          {isPublished ? "Course Published!" : "Course Created!"}
        </h2>
        <p className="text-slate-400 text-sm">Opening course editor…</p>
      </div>
    );
  }

  const TABS: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: "details",    label: "Course Details",  icon: BookOpen  },
    { id: "curriculum", label: "Curriculum",       icon: FileText  },
    { id: "settings",   label: "Settings",         icon: Globe     },
  ];

  const lessonCount = lessons.filter(l => l.title).length;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

      {/* ── Left: main editor ── */}
      <div className="xl:col-span-2 space-y-6">

        {/* Tabs */}
        <div className="glass-card p-1 flex gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const locked = !courseId && tab.id !== "details";
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                disabled={creatingCourse}
                className={cn(
                  "flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-medium transition-all",
                  activeTab === tab.id
                    ? "bg-gradient-to-r from-[#6c63ff]/20 to-[#6c63ff]/10 text-white border border-[#6c63ff]/20"
                    : locked
                    ? "text-slate-600 cursor-not-allowed"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                )}
              >
                {creatingCourse && tab.id !== "details" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Icon className="w-3.5 h-3.5" />
                )}
                {tab.label}
                {tab.id === "curriculum" && lessonCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#6c63ff]/20 text-[#a78bfa] text-[10px] font-bold">
                    {lessonCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Global error */}
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {/* ── Tab: Details ── */}
        {activeTab === "details" && (
          <div className="glass-card p-6 space-y-5 animate-fade-in">
            <h2 className="text-white font-semibold">Course Details</h2>

            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Course Title *</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. React & Next.js Mastery"
                required
              />
              {title && (
                <p className="text-xs text-slate-500">
                  Slug: <span className="text-[#6c63ff] font-mono">{slug}</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write a compelling course overview..."
                rows={4}
              />
              <p className="text-xs text-slate-500 text-right">{description.length}/500</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium">Difficulty Level</label>
                <Select value={level} onValueChange={(v) => setLevel(v as typeof level)}>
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
                  type="number" min="0.5" step="0.5"
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  placeholder="e.g. 24.5"
                />
              </div>
            </div>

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
                  {tags.map((tag) => (
                    <span key={tag} className="badge-skill flex items-center gap-1.5">
                      {tag}
                      <button type="button" onClick={() => setTags(tags.filter(t => t !== tag))} className="opacity-60 hover:opacity-100">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* CTA to next step */}
            <div className="pt-2 border-t border-white/5">
              <Button
                type="button"
                className="w-full gap-2"
                disabled={!title.trim() || creatingCourse}
                onClick={() => handleTabChange("curriculum")}
              >
                {creatingCourse ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                ) : courseId ? (
                  <><ArrowRight className="w-4 h-4" /> Go to Curriculum</>
                ) : (
                  <><Save className="w-4 h-4" /> Save &amp; Continue to Curriculum</>
                )}
              </Button>
              {!courseId && title && (
                <p className="text-center text-slate-500 text-xs mt-2">
                  Course will be saved as a draft first
                </p>
              )}
            </div>
          </div>
        )}

        {/* ── Tab: Curriculum ── */}
        {activeTab === "curriculum" && (
          <div className="glass-card p-6 animate-fade-in space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-white font-semibold">Curriculum</h2>
                <p className="text-slate-400 text-xs mt-0.5">
                  {lessonCount} lesson{lessonCount !== 1 ? "s" : ""} added
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddLesson}
                disabled={creatingCourse}
                className="gap-1.5"
              >
                {creatingCourse ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Add Lesson
              </Button>
            </div>

            {/* Draft notice */}
            {courseId && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <p className="text-emerald-400 text-xs">
                  Course saved as draft. Lessons are saved immediately as you add them.
                </p>
              </div>
            )}

            {/* Lesson list */}
            {lessons.length === 0 ? (
              <div className="py-12 flex flex-col items-center justify-center text-center gap-4 rounded-xl border-2 border-dashed border-white/[0.06]">
                <div className="w-14 h-14 rounded-full bg-[#6c63ff]/10 flex items-center justify-center">
                  <Film className="w-6 h-6 text-[#6c63ff]/40" />
                </div>
                <div>
                  <p className="text-slate-300 text-sm font-medium">No lessons yet</p>
                  <p className="text-slate-500 text-xs mt-1">
                    Click &ldquo;Add Lesson&rdquo; to upload videos, write articles, or create assignments
                  </p>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleAddLesson} disabled={creatingCourse} className="gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add First Lesson
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {lessons.map((lesson, i) => {
                  const cfg = LESSON_TYPE_CFG[lesson.lesson_type] ?? LESSON_TYPE_CFG.video;
                  const Icon = cfg.icon;
                  return (
                    <div
                      key={lesson.id}
                      className="flex items-center gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] animate-fade-in"
                    >
                      <GripVertical className="w-4 h-4 text-slate-600 cursor-grab shrink-0" />
                      <span className="text-slate-500 text-xs font-mono w-6 shrink-0">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <div className={cn("p-1.5 rounded-lg shrink-0", cfg.color)}>
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">{lesson.title}</p>
                        <p className="text-slate-500 text-xs capitalize">{cfg.label}</p>
                      </div>
                      {lesson.duration_secs > 0 && (
                        <span className="text-slate-500 text-xs font-mono shrink-0">
                          {formatDur(lesson.duration_secs)}
                        </span>
                      )}
                    </div>
                  );
                })}

                {/* Add more */}
                <button
                  type="button"
                  onClick={handleAddLesson}
                  disabled={creatingCourse}
                  className="w-full py-2.5 rounded-xl border border-dashed border-white/[0.08] text-slate-500 hover:text-white hover:border-[#6c63ff]/30 text-sm font-medium transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Another Lesson
                </button>
              </div>
            )}

            {/* Go to settings */}
            <div className="pt-2 border-t border-white/5">
              <Button
                type="button"
                className="w-full gap-2"
                onClick={() => handleTabChange("settings")}
              >
                <ArrowRight className="w-4 h-4" /> Continue to Settings
              </Button>
            </div>
          </div>
        )}

        {/* ── Tab: Settings ── */}
        {activeTab === "settings" && (
          <div className="glass-card p-6 space-y-5 animate-fade-in">
            <h2 className="text-white font-semibold">Course Settings</h2>

            {/* Publish toggle */}
            <div className="flex items-center justify-between p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <div className="flex items-center gap-3">
                {isPublished
                  ? <Globe className="w-5 h-5 text-emerald-400" />
                  : <EyeOff className="w-5 h-5 text-slate-500" />}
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
                onClick={() => setIsPublished(!isPublished)}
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

            {/* Summary */}
            <div className="rounded-xl bg-white/[0.02] border border-white/[0.06] p-4 space-y-2 text-sm">
              {[
                { label: "Course title", value: title || "—" },
                { label: "Lessons", value: lessonCount },
                { label: "Level", value: level },
                { label: "Duration", value: durationHours ? `${durationHours}h` : "—" },
              ].map(({ label, value }) => (
                <div key={label} className="flex justify-between">
                  <span className="text-slate-400">{label}</span>
                  <span className="text-white font-medium capitalize">{value}</span>
                </div>
              ))}
            </div>

            {error && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />{error}
              </div>
            )}

            <Button
              type="button"
              className="w-full gap-2"
              size="lg"
              disabled={saving || !courseId}
              onClick={handleFinish}
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
              ) : isPublished ? (
                <><Globe className="w-4 h-4" /> Publish Course</>
              ) : (
                <><Save className="w-4 h-4" /> Save as Draft</>
              )}
            </Button>
            <p className="text-center text-slate-500 text-xs">
              You can always edit lessons and settings later from the course editor.
            </p>
          </div>
        )}
      </div>

      {/* ── Right: thumbnail + summary ── */}
      <div className="space-y-6">

        {/* Thumbnail */}
        <div className="glass-card p-6">
          <h3 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-slate-400" /> Course Thumbnail
          </h3>
          <div
            {...getThumbProps()}
            className={cn(
              "relative aspect-video rounded-xl border-2 border-dashed cursor-pointer",
              "flex flex-col items-center justify-center gap-3 transition-all",
              isThumbDrag
                ? "border-[#6c63ff] bg-[#6c63ff]/5"
                : "border-[#2a2a3d] hover:border-[#6c63ff]/50 hover:bg-white/[0.02]"
            )}
          >
            <input {...getThumbInput()} />
            {thumbnailPreview ? (
              <>
                <img src={thumbnailPreview} alt="Preview" className="absolute inset-0 w-full h-full object-cover rounded-xl" />
                <div className="absolute inset-0 bg-black/50 rounded-xl flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                  <span className="text-white text-xs font-medium flex items-center gap-2">
                    <Upload className="w-4 h-4" /> Replace
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-white/5">
                  <ImageIcon className="w-6 h-6 text-slate-500" />
                </div>
                <div className="text-center">
                  <p className="text-slate-300 text-xs font-medium">
                    {isThumbDrag ? "Drop it!" : "Drop or click to upload"}
                  </p>
                  <p className="text-slate-500 text-[10px] mt-0.5">JPG, PNG, WEBP — max 5MB</p>
                </div>
              </>
            )}
          </div>
          {thumbnailPreview && (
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
              <span className="text-white font-medium">{lessonCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Level</span>
              <Badge variant={level}>{level}</Badge>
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
              <Badge variant={courseId ? (isPublished ? "success" : "secondary") : "secondary"}>
                {courseId ? (isPublished ? "Published" : "Draft") : "Not saved"}
              </Badge>
            </div>
          </div>
        </div>

        {/* Quick add lesson CTA (right panel) */}
        {!courseId && title && (
          <div className="glass-card p-4 border border-[#6c63ff]/20">
            <p className="text-slate-300 text-xs font-medium mb-3 flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-[#6c63ff]" /> Want to add lessons now?
            </p>
            <Button
              type="button"
              size="sm"
              className="w-full gap-1.5"
              disabled={creatingCourse}
              onClick={handleAddLesson}
            >
              {creatingCourse
                ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
                : <><Plus className="w-3.5 h-3.5" /> Add First Lesson</>
              }
            </Button>
          </div>
        )}
      </div>

      {/* ── Add Lesson Modal ── */}
      {showAddModal && courseId && (
        <AddLessonModal
          courseId={courseId}
          nextOrderIndex={lessons.length + 1}
          onClose={() => setShowAddModal(false)}
          onCreated={handleLessonCreated}
        />
      )}
    </div>
  );
}
