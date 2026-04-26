"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BookOpen, Clock, Users, PlayCircle, Search, X,
  Pencil, ClipboardList, ClipboardCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────

interface AdminCourse {
  id: string;
  title: string;
  slug: string;
  thumbnail_url: string | null;
  level: string;
  tags: string[];
  duration_hours: number;
  description: string | null;
  is_published: boolean;
  has_quiz: boolean;
  lesson_count: number;
  enrollment_count: number;
}

interface Props {
  courses: AdminCourse[];
}

// ── Search helper ──────────────────────────────────────────────

function matches(course: AdminCourse, q: string): boolean {
  if (!q) return true;
  const lower = q.toLowerCase();
  return (
    course.title.toLowerCase().includes(lower) ||
    (course.description ?? "").toLowerCase().includes(lower) ||
    course.level.toLowerCase().includes(lower) ||
    (course.tags ?? []).some((t) => t.toLowerCase().includes(lower)) ||
    (course.is_published ? "published" : "draft").includes(lower)
  );
}

// ── Highlight matching text ────────────────────────────────────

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

// ── Component ─────────────────────────────────────────────────

export function AdminCoursesSearch({ courses }: Props) {
  const [query, setQuery] = useState("");
  const q = query.trim();

  const filtered = useMemo(
    () => courses.filter((c) => matches(c, q)),
    [courses, q]
  );

  const isSearching = q.length > 0;

  return (
    <div className="space-y-4">

      {/* ── Search bar ── */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search courses by name, tag, level, or status…"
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

      {/* ── Results summary ── */}
      {isSearching && (
        <p className="text-slate-400 text-sm">
          {filtered.length === 0
            ? <>No courses found for <span className="text-white font-medium">&ldquo;{q}&rdquo;</span></>
            : <><span className="text-white font-medium">{filtered.length}</span> course{filtered.length !== 1 ? "s" : ""} match <span className="text-white font-medium">&ldquo;{q}&rdquo;</span></>
          }
        </p>
      )}

      {/* ── Empty search result ── */}
      {isSearching && filtered.length === 0 && (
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

      {/* ── Course grid ── */}
      {filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((course) => (
            <div
              key={course.id}
              className="glass-card overflow-hidden group hover:translate-y-[-2px] transition-all duration-200"
            >
              {/* Thumbnail */}
              <div className="aspect-video bg-[#6c63ff]/5 flex items-center justify-center relative overflow-hidden">
                {course.thumbnail_url ? (
                  <img
                    src={course.thumbnail_url}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                ) : (
                  <PlayCircle className="w-10 h-10 text-[#6c63ff]/20" />
                )}
                {/* Published/draft pill */}
                <div className="absolute top-2.5 left-2.5">
                  <Badge
                    variant={course.is_published ? "success" : "secondary"}
                    className="text-[10px] shadow-lg"
                  >
                    {course.is_published ? "Published" : "Draft"}
                  </Badge>
                </div>
                {/* Quiz pill */}
                {course.has_quiz && (
                  <div className="absolute top-2.5 right-2.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#6c63ff]/80 text-white shadow-lg backdrop-blur-sm">
                      <ClipboardCheck className="w-2.5 h-2.5" /> Quiz
                    </span>
                  </div>
                )}
              </div>

              {/* Card body */}
              <div className="p-4 space-y-3">
                {/* Title + level */}
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-white font-semibold text-sm leading-snug line-clamp-2">
                    <HighlightedText text={course.title} query={q} />
                  </h3>
                  <Badge variant={course.level as any} className="shrink-0 text-[10px]">
                    {course.level}
                  </Badge>
                </div>

                {/* Tags */}
                {course.tags?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {course.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px]",
                          isSearching && tag.toLowerCase().includes(q.toLowerCase())
                            ? "bg-[#6c63ff]/20 text-[#a78bfa] border border-[#6c63ff]/30"
                            : "bg-white/5 text-slate-400"
                        )}
                      >
                        {tag}
                      </span>
                    ))}
                    {course.tags.length > 3 && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] bg-white/5 text-slate-500">
                        +{course.tags.length - 3}
                      </span>
                    )}
                  </div>
                )}

                {/* Meta row */}
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {course.duration_hours}h
                  </span>
                  <span className="flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {course.lesson_count} lessons
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" />
                    {course.enrollment_count} enrolled
                  </span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                  <Link href={`/admin/courses/${course.id}/edit`} className="flex-1">
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full h-8 gap-1.5 text-xs"
                    >
                      <Pencil className="w-3 h-3" /> Edit Course
                    </Button>
                  </Link>
                  <Link href={`/admin/courses/${course.id}/quiz`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className={`h-8 gap-1.5 text-xs ${
                        course.has_quiz
                          ? "border-[#6c63ff]/40 text-[#a78bfa] hover:bg-[#6c63ff]/10"
                          : "text-slate-400"
                      }`}
                      title={course.has_quiz ? "Edit quiz" : "Add quiz"}
                    >
                      {course.has_quiz ? (
                        <ClipboardCheck className="w-3 h-3" />
                      ) : (
                        <ClipboardList className="w-3 h-3" />
                      )}
                      {course.has_quiz ? "Quiz ✓" : "Add Quiz"}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
