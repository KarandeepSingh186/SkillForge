"use client";

import React, { useState, useMemo } from "react";
import { cn, getInitials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import Link from "next/link";
import {
  Search, MapPin, Award, Linkedin, Github,
  ExternalLink, Filter, X, Star, BookmarkPlus,
  TrendingUp, Users, CheckCircle, BookOpen,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────────────
export interface TalentProfile {
  id: string;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  skills: string[];
  location: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  certifications_count: number;
  enrollments_count: number;
  avg_score: number;
  skill_scores: { skill_name: string; score: number }[];
  completed_courses: { id: string; title: string }[];
}

interface Props {
  talent: TalentProfile[];
  allSkillTags: string[];
  allCourses: { id: string; title: string }[];
}

type ViewMode = "grid" | "table";

// ── Component ─────────────────────────────────────────────────────────
export function TalentDashboard({ talent, allSkillTags, allCourses }: Props) {
  const allLocations = useMemo(
    () => Array.from(new Set(talent.map((t) => t.location ?? "").filter(Boolean))).sort(),
    [talent]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [filterSkill, setFilterSkill] = useState("all");
  const [filterLocation, setFilterLocation] = useState("all");
  const [filterCourse, setFilterCourse] = useState("all");
  const [minScore, setMinScore] = useState("");
  const [minCerts, setMinCerts] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("grid");

  // Persist saved candidates in memory (localStorage not available in this environment)
  const [saved, setSaved] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    return talent.filter((t) => {
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!t.full_name.toLowerCase().includes(q) &&
            !t.skills.some((s) => s.toLowerCase().includes(q)) &&
            !t.bio?.toLowerCase().includes(q)) return false;
      }
      if (filterSkill !== "all" && !t.skills.includes(filterSkill)) return false;
      if (filterLocation !== "all" && t.location !== filterLocation) return false;
      if (filterCourse !== "all" && !t.completed_courses.some((c) => c.id === filterCourse)) return false;
      if (minScore && t.avg_score < Number(minScore)) return false;
      if (minCerts && t.certifications_count < Number(minCerts)) return false;
      return true;
    });
  }, [talent, searchQuery, filterSkill, filterLocation, filterCourse, minScore, minCerts]);

  const hasFilters = filterSkill !== "all" || filterLocation !== "all" || filterCourse !== "all" || !!minScore || !!minCerts || !!searchQuery;

  const avgPlatformScore = talent.length
    ? Math.round(talent.reduce((a, b) => a + b.avg_score, 0) / talent.length)
    : 0;
  const certifiedCount = talent.filter((t) => t.certifications_count >= 1).length;

  const selectedCourseName = filterCourse !== "all"
    ? allCourses.find((c) => c.id === filterCourse)?.title
    : null;

  function toggleSave(id: string) {
    setSaved((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }

  function clearFilters() {
    setFilterSkill("all"); setFilterLocation("all"); setFilterCourse("all");
    setMinScore(""); setMinCerts(""); setSearchQuery("");
  }

  return (
    <div className="space-y-5">
      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="glass-card p-4 flex items-center gap-3 border-t-2 border-t-[#6c63ff]">
          <div className="p-2 rounded-xl bg-[#6c63ff]/10"><Users className="w-5 h-5 text-[#6c63ff]" /></div>
          <div><p className="text-slate-400 text-xs">Total Talent</p><p className="text-white font-bold text-xl">{talent.length}</p></div>
        </div>
        <div className="glass-card p-4 flex items-center gap-3 border-t-2 border-t-[#00d4ff]">
          <div className="p-2 rounded-xl bg-[#00d4ff]/10"><Award className="w-5 h-5 text-[#00d4ff]" /></div>
          <div><p className="text-slate-400 text-xs">Certified</p><p className="text-white font-bold text-xl">{certifiedCount}</p></div>
        </div>
        <div className="glass-card p-4 flex items-center gap-3 border-t-2 border-t-emerald-500">
          <div className="p-2 rounded-xl bg-emerald-500/10"><TrendingUp className="w-5 h-5 text-emerald-400" /></div>
          <div><p className="text-slate-400 text-xs">Avg Score</p><p className="text-white font-bold text-xl">{avgPlatformScore || "—"}</p></div>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            <Input placeholder="Search name, skill, bio…" value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
          </div>

          {/* Skill filter */}
          <Select value={filterSkill} onValueChange={setFilterSkill}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All Skills" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Skills</SelectItem>
              {allSkillTags.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>

          {/* Completed course filter */}
          <Select value={filterCourse} onValueChange={setFilterCourse}>
            <SelectTrigger className="w-52">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <SelectValue placeholder="Completed Course" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any Course</SelectItem>
              {allCourses.map((c) => <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>)}
            </SelectContent>
          </Select>

          {/* Location filter */}
          <Select value={filterLocation} onValueChange={setFilterLocation}>
            <SelectTrigger className="w-44"><SelectValue placeholder="All Locations" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Locations</SelectItem>
              {allLocations.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
            </SelectContent>
          </Select>

          <Input type="number" placeholder="Min score" value={minScore}
            onChange={(e) => setMinScore(e.target.value)} className="w-28" min="0" max="100" />
          <Input type="number" placeholder="Min certs" value={minCerts}
            onChange={(e) => setMinCerts(e.target.value)} className="w-28" min="0" />

          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="text-slate-400">
              <X className="w-3.5 h-3.5" /> Clear
            </Button>
          )}

          {/* View toggle */}
          <div className="ml-auto flex gap-1 p-1 rounded-lg bg-white/[0.04] border border-white/[0.06]">
            {(["grid", "table"] as const).map((mode) => (
              <button key={mode} onClick={() => setViewMode(mode)}
                className={cn("px-3 py-1.5 rounded-md text-xs font-medium transition-all capitalize",
                  viewMode === mode ? "bg-[#6c63ff]/20 text-white" : "text-slate-500 hover:text-white"
                )}>{mode}</button>
            ))}
          </div>
        </div>

        {hasFilters && (
          <div className="flex flex-wrap gap-2 mt-3">
            <span className="text-slate-500 text-xs flex items-center gap-1"><Filter className="w-3 h-3" /> Active:</span>
            {filterSkill !== "all" && <span className="badge-skill cursor-pointer" onClick={() => setFilterSkill("all")}>{filterSkill} <X className="w-2.5 h-2.5 inline" /></span>}
            {filterCourse !== "all" && selectedCourseName && <span className="badge-skill cursor-pointer" onClick={() => setFilterCourse("all")}><BookOpen className="w-2.5 h-2.5 inline mr-0.5" />{selectedCourseName} <X className="w-2.5 h-2.5 inline" /></span>}
            {filterLocation !== "all" && <span className="badge-skill cursor-pointer" onClick={() => setFilterLocation("all")}>{filterLocation} <X className="w-2.5 h-2.5 inline" /></span>}
            {minScore && <span className="badge-skill cursor-pointer" onClick={() => setMinScore("")}>Score ≥ {minScore} <X className="w-2.5 h-2.5 inline" /></span>}
            {minCerts && <span className="badge-skill cursor-pointer" onClick={() => setMinCerts("")}>Certs ≥ {minCerts} <X className="w-2.5 h-2.5 inline" /></span>}
            <span className="text-slate-500 text-xs">{filtered.length} results</span>
          </div>
        )}
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="glass-card py-16 text-center">
          <Users className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <p className="text-slate-400 font-medium">
            {talent.length === 0 ? "No students on the platform yet." : "No candidates match your filters."}
          </p>
          {hasFilters && <Button variant="ghost" size="sm" className="mt-3" onClick={clearFilters}>Clear filters</Button>}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((t, i) => (
            <TalentCard key={t.id} talent={t} isSaved={saved.has(t.id)} onSave={() => toggleSave(t.id)} delay={i * 60} />
          ))}
        </div>
      ) : (
        <TalentTable talent={filtered} saved={saved} onSave={toggleSave} />
      )}
    </div>
  );
}

// ── Talent Card ───────────────────────────────────────────────────────
function TalentCard({ talent: t, isSaved, onSave, delay }: {
  talent: TalentProfile; isSaved: boolean; onSave: () => void; delay?: number;
}) {
  const topSkill = t.skill_scores[0];

  return (
    <div className="glass-card p-5 hover:translate-y-[-2px] transition-all duration-200 group animate-fade-in"
      style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0"
            style={{ background: "linear-gradient(135deg, #6c63ff, #00d4ff)" }}>
            {getInitials(t.full_name)}
          </div>
          <div>
            <p className="text-white font-semibold text-sm">{t.full_name}</p>
            <p className="text-slate-400 text-xs flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" />{t.location ?? "Location not set"}
            </p>
          </div>
        </div>
        <button onClick={onSave}
          className={cn("p-1.5 rounded-lg transition-all",
            isSaved ? "text-yellow-400 bg-yellow-400/10" : "text-slate-600 hover:text-yellow-400 hover:bg-yellow-400/10"
          )}>
          <Star className={cn("w-4 h-4", isSaved && "fill-yellow-400")} />
        </button>
      </div>

      {t.bio && <p className="text-slate-400 text-xs leading-relaxed mb-3 line-clamp-2">{t.bio}</p>}

      {/* Stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="p-2 rounded-xl bg-white/[0.04] text-center">
          <p className="text-white font-bold text-base">{t.avg_score || "—"}</p>
          <p className="text-slate-500 text-[10px]">Avg Score</p>
        </div>
        <div className="p-2 rounded-xl bg-white/[0.04] text-center">
          <p className="text-white font-bold text-base">{t.certifications_count}</p>
          <p className="text-slate-500 text-[10px]">Certs</p>
        </div>
        <div className="p-2 rounded-xl bg-white/[0.04] text-center">
          <p className="text-white font-bold text-base">{t.completed_courses.length}</p>
          <p className="text-slate-500 text-[10px]">Completed</p>
        </div>
      </div>

      {/* Top skill bar */}
      {topSkill && (
        <div className="mb-4">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-400">Top: <span className="text-white font-medium">{topSkill.skill_name}</span></span>
            <span className="text-white font-bold">{topSkill.score}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
            <div className="h-full rounded-full bg-gradient-to-r from-[#6c63ff] to-[#00d4ff]"
              style={{ width: `${topSkill.score}%` }} />
          </div>
        </div>
      )}

      {/* Completed courses */}
      {t.completed_courses.length > 0 && (
        <div className="mb-4">
          <p className="text-slate-500 text-[10px] mb-1.5 flex items-center gap-1">
            <BookOpen className="w-2.5 h-2.5" /> Completed Courses
          </p>
          <div className="flex flex-wrap gap-1">
            {t.completed_courses.slice(0, 2).map((c) => (
              <span key={c.id} className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] border border-emerald-500/20 flex items-center gap-1">
                <CheckCircle className="w-2.5 h-2.5" />{c.title}
              </span>
            ))}
            {t.completed_courses.length > 2 && (
              <span className="px-2 py-0.5 rounded-full bg-white/5 text-slate-500 text-[10px]">
                +{t.completed_courses.length - 2} more
              </span>
            )}
          </div>
        </div>
      )}

      {/* Skill tags */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {t.skills.slice(0, 3).map((s) => <span key={s} className="badge-skill text-[10px]">{s}</span>)}
        {t.skills.length > 3 && <span className="badge-skill text-[10px]">+{t.skills.length - 3}</span>}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <Button variant="default" size="sm" className="flex-1 h-8 text-xs" asChild>
          <Link href={`/corporate/talent/${t.id}`}>
            <ExternalLink className="w-3 h-3" /> View Profile
          </Link>
        </Button>
        {t.linkedin_url && (
          <Button variant="outline" size="icon-sm" className="text-[#0077b5] border-[#0077b5]/30 hover:bg-[#0077b5]/10" asChild>
            <a href={t.linkedin_url} target="_blank" rel="noopener noreferrer"><Linkedin className="w-3.5 h-3.5" /></a>
          </Button>
        )}
        {t.github_url && (
          <Button variant="outline" size="icon-sm" className="text-slate-300 border-white/20 hover:bg-white/5" asChild>
            <a href={t.github_url} target="_blank" rel="noopener noreferrer"><Github className="w-3.5 h-3.5" /></a>
          </Button>
        )}
      </div>
    </div>
  );
}

// ── Talent Table ──────────────────────────────────────────────────────
function TalentTable({ talent, saved, onSave }: {
  talent: TalentProfile[]; saved: Set<string>; onSave: (id: string) => void;
}) {
  return (
    <div className="glass-card overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/5">
            {["Candidate", "Location", "Skills", "Completed Courses", "Certs", "Avg Score", ""].map((h) => (
              <th key={h} className="px-4 py-3.5 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.04]">
          {talent.map((t, i) => (
            <tr key={t.id} className="group hover:bg-white/[0.02] transition-colors animate-fade-in" style={{ animationDelay: `${i * 40}ms` }}>
              <td className="px-4 py-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ background: "linear-gradient(135deg, #6c63ff, #8b5cf6)" }}>
                    {getInitials(t.full_name)}
                  </div>
                  <div>
                    <p className="text-white font-medium text-sm">{t.full_name}</p>
                    <p className="text-slate-500 text-xs truncate max-w-[140px]">{t.email}</p>
                  </div>
                </div>
              </td>
              <td className="px-4 py-4 text-slate-400 text-xs">
                <span className="flex items-center gap-1.5"><MapPin className="w-3 h-3" />{t.location ?? "—"}</span>
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-wrap gap-1">
                  {t.skills.slice(0, 2).map((s) => <span key={s} className="badge-skill text-[10px]">{s}</span>)}
                  {t.skills.length > 2 && <span className="badge-skill text-[10px]">+{t.skills.length - 2}</span>}
                </div>
              </td>
              <td className="px-4 py-4">
                <div className="flex flex-col gap-1">
                  {t.completed_courses.slice(0, 2).map((c) => (
                    <span key={c.id} className="flex items-center gap-1 text-emerald-400 text-[10px]">
                      <CheckCircle className="w-2.5 h-2.5 shrink-0" />
                      <span className="truncate max-w-[140px]">{c.title}</span>
                    </span>
                  ))}
                  {t.completed_courses.length === 0 && <span className="text-slate-600 text-xs">—</span>}
                  {t.completed_courses.length > 2 && (
                    <span className="text-slate-500 text-[10px]">+{t.completed_courses.length - 2} more</span>
                  )}
                </div>
              </td>
              <td className="px-4 py-4 text-center">
                <span className="flex items-center justify-center gap-1 text-[#00d4ff] font-bold text-sm">
                  <Award className="w-3.5 h-3.5" />{t.certifications_count}
                </span>
              </td>
              <td className="px-4 py-4 text-center">
                <span className={cn("font-bold text-sm",
                  t.avg_score >= 90 ? "text-emerald-400" : t.avg_score >= 75 ? "text-blue-400" : t.avg_score > 0 ? "text-yellow-400" : "text-slate-500"
                )}>{t.avg_score || "—"}</span>
              </td>
              <td className="px-4 py-4">
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                  <Button variant="default" size="sm" className="h-7 text-[10px] px-3" asChild>
                    <Link href={`/corporate/talent/${t.id}`}>View</Link>
                  </Button>
                  <button onClick={() => onSave(t.id)}
                    className={cn("p-1.5 rounded-lg transition-colors",
                      saved.has(t.id) ? "text-yellow-400" : "text-slate-500 hover:text-yellow-400"
                    )}>
                    <BookmarkPlus className="w-4 h-4" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
