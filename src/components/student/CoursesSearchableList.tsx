"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EnrollButton } from "@/components/student/EnrollButton";
import {
  PlayCircle, Clock, BookOpen, CheckCircle, Plus,
  Sparkles, Target, Search, X,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ─────────────────────────────────────────────────────

interface EnrolledCourse {
  id: string;           // enrollment id
  progress: number;
  courses: {
    id: string;
    title: string;
    thumbnail_url: string | null;
    level: string;
    tags: string[];
    duration_hours: number;
    description: string | null;
    lessons: { id: string }[];
  } | null;
}

interface Course {
  id: string;
  title: string;
  thumbnail_url: string | null;
  level: string;
  tags: string[];
  duration_hours: number;
  description: string | null;
  _score?: number;
  _matchingTags?: string[];
}

interface Props {
  enrollments: EnrolledCourse[];
  recommended: Course[];
  available: Course[];
  learningGoals: string[];
  userId: string;
}

// ── Search helper ─────────────────────────────────────────────

function matches(course: { title: string; description?: string | null; level: string; tags: string[] }, q: string): boolean {
  if (!q) return true;
  const lower = q.toLowerCase();
  return (
    course.title.toLowerCase().includes(lower) ||
    (course.description ?? "").toLowerCase().includes(lower) ||
    course.level.toLowerCase().includes(lower) ||
    course.tags.some((t) => t.toLowerCase().includes(lower))
  );
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export function CoursesSearchableList({ enrollments, recommended, available, learningGoals, userId }: Props) {
  const [query, setQuery] = useState("");
  const q = query.trim();

  // Filtered sets
  const filteredEnrolled = useMemo(
    () => enrollments.filter((e) => e.courses && matches(
      { title: e.courses.title, description: e.courses.description, level: e.courses.level, tags: e.courses.tags ?? [] },
      q
    )),
    [enrollments, q]
  );

  const filteredRecommended = useMemo(
    () => recommended.filter((c) => matches({ title: c.title, description: c.description, level: c.level, tags: c.tags ?? [] }, q)),
    [recommended, q]
  );

  const filteredAvailable = useMemo(
    () => available.filter((c) => matches({ title: c.title, description: c.description, level: c.level, tags: c.tags ?? [] }, q)),
    [available, q]
  );

  const totalResults = filteredEnrolled.length + filteredRecommended.length + filteredAvailable.length;
  const isSearching = q.length > 0;

  return (
    <div className="space-y-10">

      {/* ── Search bar ── */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search courses by name, topic, or level…"
          className={cn(
            "w-full pl-10 pr-10 py-3 rounded-xl text-sm text-white placeholder:text-slate-500",
            "bg-white/[0.04] border border-white/[0.08] outline-none",
            "focus:border-[#6c63ff]/50 focus:bg-white/[0.06] transition-all duration-200"
          )}
        />
        {q && (
          <button
            onClick={() => setQuery("")}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Search results summary ── */}
      {isSearching && (
        <p className="text-slate-400 text-sm -mt-6">
          {totalResults === 0
            ? <>No courses found for <span className="text-white font-medium">&ldquo;{q}&rdquo;</span></>
            : <><span className="text-white font-medium">{totalResults}</span> course{totalResults !== 1 ? "s" : ""} match <span className="text-white font-medium">&ldquo;{q}&rdquo;</span></>
          }
        </p>
      )}

      {/* ── Zero results across all sections ── */}
      {isSearching && totalResults === 0 && (
        <div className="glass-card py-16 text-center">
          <Search className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-300 font-medium">No courses found</p>
          <p className="text-slate-500 text-sm mt-1">Try a different keyword or clear the search</p>
          <button
            onClick={() => setQuery("")}
            className="mt-4 text-xs text-[#6c63ff] hover:text-[#8b5cf6] transition-colors"
          >
            Clear search
          </button>
        </div>
      )}

      {/* ── Enrolled Courses ── */}
      {filteredEnrolled.length > 0 && (
        <section>
          <h2 className="text-white font-semibold text-base mb-4 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#6c63ff]" /> Enrolled Courses
            <span className="text-slate-500 text-sm font-normal">({filteredEnrolled.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredEnrolled.map((e) => {
              const c = e.courses!;
              const progress = e.progress ?? 0;
              const lessonCount = c.lessons?.length ?? 0;
              const done = progress >= 100;
              return (
                <div key={e.id} className="glass-card overflow-hidden group hover:translate-y-[-2px] transition-all duration-200">
                  <div className="aspect-video bg-[#6c63ff]/10 flex items-center justify-center relative">
                    {c.thumbnail_url
                      ? <img src={c.thumbnail_url} alt={c.title} className="w-full h-full object-cover" />
                      : <PlayCircle className="w-10 h-10 text-[#6c63ff]/40" />
                    }
                    {done && (
                      <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                        <CheckCircle className="w-10 h-10 text-emerald-400" />
                      </div>
                    )}
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="text-white font-medium text-sm leading-snug">
                        <HighlightedText text={c.title} query={q} />
                      </h3>
                      <Badge variant={c.level as any} className="shrink-0 text-[10px]">{c.level}</Badge>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 mb-3">
                      <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{c.duration_hours}h</span>
                      <span>{lessonCount} lessons</span>
                    </div>
                    <Progress value={progress} className="h-1.5 mb-2" />
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">{Math.round(progress)}% complete</span>
                      <Link
                        href={`/student/courses/${c.id}`}
                        className="text-xs text-[#6c63ff] hover:text-[#8b5cf6] font-medium transition-colors"
                      >
                        {done ? "Review →" : "Continue →"}
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Enrolled empty state (only when not searching) ── */}
      {!isSearching && enrollments.length === 0 && (
        <section>
          <h2 className="text-white font-semibold text-base mb-4 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#6c63ff]" /> Enrolled Courses
            <span className="text-slate-500 text-sm font-normal">(0)</span>
          </h2>
          <div className="glass-card p-10 text-center">
            <p className="text-slate-400">You haven&apos;t enrolled in any courses yet.</p>
          </div>
        </section>
      )}

      {/* ── Recommended Courses ── */}
      {filteredRecommended.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#a78bfa]" /> Recommended for You
              <span className="text-slate-500 text-sm font-normal">({filteredRecommended.length})</span>
            </h2>
            <Link
              href="/settings"
              className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-[#a78bfa] transition-colors"
            >
              <Target className="w-3 h-3" /> Edit aspirations
            </Link>
          </div>

          {/* Aspirations pills — only show when not filtering */}
          {!isSearching && learningGoals.length > 0 && (
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              <span className="text-slate-500 text-xs">Based on:</span>
              {learningGoals.slice(0, 6).map((g) => (
                <span key={g} className="px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-[#6c63ff]/10 text-[#a78bfa] border border-[#6c63ff]/20">
                  {g}
                </span>
              ))}
              {learningGoals.length > 6 && (
                <span className="text-slate-600 text-xs">+{learningGoals.length - 6} more</span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredRecommended.map((c) => (
              <div key={c.id} className="glass-card overflow-hidden group hover:translate-y-[-2px] transition-all duration-200 ring-1 ring-[#6c63ff]/15">
                <div className="aspect-video bg-[#6c63ff]/5 flex items-center justify-center relative">
                  {c.thumbnail_url
                    ? <img src={c.thumbnail_url} alt={c.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" />
                    : <BookOpen className="w-10 h-10 text-[#6c63ff]/20" />
                  }
                  <div className="absolute top-2 right-2">
                    <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#6c63ff] text-white shadow">
                      <Sparkles className="w-2.5 h-2.5" />
                      {c._score} match{(c._score ?? 0) !== 1 ? "es" : ""}
                    </span>
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h3 className="text-white font-medium text-sm leading-snug">
                      <HighlightedText text={c.title} query={q} />
                    </h3>
                    <Badge variant={c.level as any} className="shrink-0 text-[10px]">{c.level}</Badge>
                  </div>
                  {(c._matchingTags ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {(c._matchingTags ?? []).map((tag) => (
                        <span key={tag} className="px-1.5 py-0.5 rounded text-[10px] bg-[#6c63ff]/10 text-[#a78bfa] border border-[#6c63ff]/15">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                  {c.description && (
                    <p className="text-slate-400 text-xs mb-3 line-clamp-2">{c.description}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <EnrollButton courseId={c.id} userId={userId} />
                    <span className="text-slate-500 text-xs shrink-0">{c.duration_hours}h</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── No aspirations nudge ── */}
      {!isSearching && learningGoals.length === 0 && available.length > 0 && (
        <div className="glass-card p-5 flex items-center gap-4 border border-[#6c63ff]/15">
          <div className="w-10 h-10 rounded-xl bg-[#6c63ff]/10 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5 text-[#6c63ff]" />
          </div>
          <div className="flex-1">
            <p className="text-white text-sm font-semibold">Get personalised recommendations</p>
            <p className="text-slate-400 text-xs mt-0.5">
              Add your learning aspirations in Settings and we&apos;ll suggest the right courses for you.
            </p>
          </div>
          <Link
            href="/settings"
            className="shrink-0 px-4 py-2 rounded-lg bg-[#6c63ff]/10 border border-[#6c63ff]/20 text-[#a78bfa] text-xs font-medium hover:bg-[#6c63ff]/20 transition-colors"
          >
            Set Aspirations →
          </Link>
        </div>
      )}

      {/* ── Available Courses ── */}
      {filteredAvailable.length > 0 && (
        <section>
          <h2 className="text-white font-semibold text-base mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#00d4ff]" /> Available Courses
            <span className="text-slate-500 text-sm font-normal">({filteredAvailable.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAvailable.map((c) => (
              <div key={c.id} className="glass-card overflow-hidden group hover:translate-y-[-2px] transition-all duration-200">
                <div className="aspect-video bg-[#6c63ff]/5 flex items-center justify-center">
                  {c.thumbnail_url
                    ? <img src={c.thumbnail_url} alt={c.title} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity" />
                    : <BookOpen className="w-10 h-10 text-[#6c63ff]/20" />
                  }
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="text-white font-medium text-sm">
                      <HighlightedText text={c.title} query={q} />
                    </h3>
                    <Badge variant={c.level as any} className="shrink-0 text-[10px]">{c.level}</Badge>
                  </div>
                  {c.description && (
                    <p className="text-slate-400 text-xs mb-3 line-clamp-2">{c.description}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <EnrollButton courseId={c.id} userId={userId} />
                    <span className="text-slate-500 text-xs shrink-0">{c.duration_hours}h</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}

// ── Highlight matching text ───────────────────────────────────

function HighlightedText({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>;

  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return <>{text}</>;

  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[#6c63ff]/30 text-white rounded px-0.5 not-italic">
        {text.slice(idx, idx + query.length)}
      </mark>
      {text.slice(idx + query.length)}
    </>
  );
}
