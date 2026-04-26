"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TopBar } from "@/components/layout/TopBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { Bookmark, MapPin, Award, Trash2, ExternalLink, Users } from "lucide-react";
import { cn, getInitials } from "@/lib/utils";

interface SavedCandidate {
  id: string;
  full_name: string;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  skills: string[];
  location: string | null;
  linkedin_url: string | null;
  certifications_count: number;
  avg_score: number;
}

export default function SavedCandidatesPage() {
  const [saved, setSaved] = useState<SavedCandidate[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Load saved candidate IDs from localStorage
    const savedIds: string[] = JSON.parse(localStorage.getItem("sf_saved_candidates") ?? "[]");

    if (savedIds.length === 0) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    supabase
      .from("profiles")
      .select(`
        id, full_name, email, avatar_url, bio, skills, location, linkedin_url,
        certifications:certifications(id),
        skill_scores(score)
      `)
      .in("id", savedIds)
      .then(({ data, error }) => {
        if (error) { console.error(error); setLoading(false); return; }
        const shaped = (data ?? []).map((p: any) => ({
          id: p.id,
          full_name: p.full_name,
          email: p.email,
          avatar_url: p.avatar_url,
          bio: p.bio,
          skills: p.skills ?? [],
          location: p.location,
          linkedin_url: p.linkedin_url,
          certifications_count: p.certifications?.length ?? 0,
          avg_score: p.skill_scores?.length
            ? Math.round(p.skill_scores.reduce((a: number, s: any) => a + s.score, 0) / p.skill_scores.length)
            : 0,
        }));
        setSaved(shaped);
        setLoading(false);
      });
  }, []);

  function removeCandidate(id: string) {
    const existing: string[] = JSON.parse(localStorage.getItem("sf_saved_candidates") ?? "[]");
    localStorage.setItem("sf_saved_candidates", JSON.stringify(existing.filter((i) => i !== id)));
    setSaved((prev) => prev.filter((c) => c.id !== id));
  }

  return (
    <div className="flex flex-col">
      <TopBar
        title="Saved Candidates"
        subtitle="Your shortlisted talent for review"
        actions={
          saved.length > 0 ? (
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Users className="w-4 h-4" />
              <span>{saved.length} candidate{saved.length !== 1 ? "s" : ""} saved</span>
            </div>
          ) : undefined
        }
      />
      <div className="flex-1 p-6">
        {loading ? (
          <div className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="glass-card p-5 animate-pulse">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-white/5" />
                  <div className="space-y-2 flex-1">
                    <div className="h-4 w-40 bg-white/5 rounded" />
                    <div className="h-3 w-24 bg-white/5 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : saved.length === 0 ? (
          <div className="glass-card py-20 text-center animate-fade-in">
            <div className="w-16 h-16 rounded-full bg-[#6c63ff]/10 flex items-center justify-center mx-auto mb-4">
              <Bookmark className="w-8 h-8 text-[#6c63ff]/30" />
            </div>
            <p className="text-slate-300 font-medium">No saved candidates</p>
            <p className="text-slate-500 text-sm mt-1 mb-6">
              Use the bookmark icon on the Talent Dashboard to save candidates
            </p>
            <Button variant="outline" asChild>
              <Link href="/corporate">Browse Talent</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {saved.map((candidate) => {
              const initials = getInitials(candidate.full_name ?? "");
              return (
                <div
                  key={candidate.id}
                  className="glass-card p-5 flex flex-col gap-4 hover:translate-y-[-2px] transition-all duration-200 group"
                >
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#6c63ff]/40 to-[#8b5cf6]/40 flex items-center justify-center overflow-hidden shrink-0">
                        {candidate.avatar_url ? (
                          <img src={candidate.avatar_url} alt={candidate.full_name} className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-white font-bold text-sm">{initials}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-white font-semibold text-sm truncate">{candidate.full_name}</p>
                        {candidate.location && (
                          <p className="text-slate-400 text-xs flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3" />{candidate.location}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => removeCandidate(candidate.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100"
                      title="Remove from saved"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Bio */}
                  {candidate.bio && (
                    <p className="text-slate-400 text-xs leading-relaxed line-clamp-2">{candidate.bio}</p>
                  )}

                  {/* Skills */}
                  {candidate.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {candidate.skills.slice(0, 4).map((skill) => (
                        <span key={skill} className="badge-skill text-[10px]">{skill}</span>
                      ))}
                      {candidate.skills.length > 4 && (
                        <span className="text-xs text-slate-500">+{candidate.skills.length - 4}</span>
                      )}
                    </div>
                  )}

                  {/* Stats */}
                  <div className="flex items-center gap-4 text-xs text-slate-400 border-t border-white/5 pt-3">
                    <span className="flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-[#6c63ff]" />
                      {candidate.certifications_count} certs
                    </span>
                    {candidate.avg_score > 0 && (
                      <span className={cn(
                        "font-medium",
                        candidate.avg_score >= 75 ? "text-emerald-400" : "text-yellow-400"
                      )}>
                        {candidate.avg_score}% avg
                      </span>
                    )}
                    <div className="ml-auto flex gap-1.5">
                      {candidate.linkedin_url && (
                        <a
                          href={candidate.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-[#0a66c2]/15 transition-colors"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
