import { Metadata } from "next";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TopBar } from "@/components/layout/TopBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PlacementAssigner } from "@/components/corporate/PlacementAssigner";
import {
  ChevronLeft, MapPin, Award, Linkedin, Github,
  BookOpen, TrendingUp, CheckCircle, Mail, Star,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";

export const metadata: Metadata = { title: "Student Profile | Corporate" };

export default async function CorporateStudentProfilePage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch student profile (only students)
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, email, avatar_url, bio, skills, location, linkedin_url, github_url, created_at, role")
    .eq("id", studentId)
    .eq("role", "student")
    .single();

  if (!profile) notFound();

  // Fetch skill scores
  const { data: skillScores } = await supabase
    .from("skill_scores")
    .select("skill_name, score")
    .eq("student_id", studentId)
    .order("score", { ascending: false });

  // Fetch certifications with course info
  const { data: certifications } = await supabase
    .from("certifications")
    .select("id, issued_at, courses(id, title, level, tags)")
    .eq("student_id", studentId)
    .order("issued_at", { ascending: false });

  // Fetch enrollments
  const { data: enrollments } = await supabase
    .from("enrollments")
    .select("id, progress, enrolled_at, completed_at, courses(id, title, level)")
    .eq("student_id", studentId)
    .order("enrolled_at", { ascending: false });

  // Fetch active jobs for placement assignment
  const { data: activeJobs } = await supabase
    .from("jobs")
    .select("id, title, company, job_type, required_skills")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  // Fetch existing placements for this student
  const { data: placements } = await supabase
    .from("placements")
    .select("id, job_id, status, notes, jobs(title, company)")
    .eq("student_id", studentId)
    .order("assigned_at", { ascending: false });

  const scores = skillScores ?? [];
  const certs = certifications ?? [];
  const enrolled = enrollments ?? [];
  const avgScore = scores.length
    ? Math.round(scores.reduce((a, b) => a + b.score, 0) / scores.length)
    : 0;

  const SKILL_COLORS = [
    "from-[#6c63ff] to-[#8b5cf6]",
    "from-[#00d4ff] to-blue-400",
    "from-emerald-500 to-emerald-400",
    "from-blue-500 to-blue-400",
    "from-purple-500 to-purple-400",
    "from-yellow-500 to-orange-400",
  ];

  return (
    <div className="flex flex-col">
      <TopBar
        title="Student Profile"
        subtitle="Detailed view of candidate skills and progress"
        actions={
          <Link href="/corporate/talent">
            <Button variant="outline" size="sm">
              <ChevronLeft className="w-3.5 h-3.5" /> Back to Talent
            </Button>
          </Link>
        }
      />
      <div className="flex-1 p-6">
        <div className="max-w-5xl mx-auto grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* ── Left sidebar: profile card ── */}
          <div className="space-y-5">

            {/* Profile card */}
            <div className="glass-card p-6 text-center">
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-white font-bold text-2xl mx-auto mb-4 overflow-hidden"
                style={{ background: "linear-gradient(135deg, #6c63ff, #00d4ff)" }}>
                {profile.avatar_url
                  ? <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                  : getInitials(profile.full_name)
                }
              </div>
              <h1 className="text-white font-bold text-lg">{profile.full_name}</h1>
              {profile.location && (
                <p className="text-slate-400 text-sm flex items-center justify-center gap-1.5 mt-1">
                  <MapPin className="w-3.5 h-3.5" />{profile.location}
                </p>
              )}
              {profile.bio && (
                <p className="text-slate-400 text-xs leading-relaxed mt-3">{profile.bio}</p>
              )}

              {/* Contact / Social */}
              <div className="flex flex-col gap-2 mt-4">
                {profile.email && (
                  <a href={`mailto:${profile.email}`}
                    className="flex items-center justify-center gap-2 text-xs text-slate-300 hover:text-white transition-colors py-2 rounded-lg hover:bg-white/5">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />{profile.email}
                  </a>
                )}
                {profile.linkedin_url && (
                  <a href={profile.linkedin_url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 text-xs text-[#0077b5] hover:text-blue-300 transition-colors py-2 rounded-lg hover:bg-[#0077b5]/10">
                    <Linkedin className="w-3.5 h-3.5" />LinkedIn Profile
                  </a>
                )}
                {profile.github_url && (
                  <a href={profile.github_url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 text-xs text-slate-300 hover:text-white transition-colors py-2 rounded-lg hover:bg-white/5">
                    <Github className="w-3.5 h-3.5" />GitHub Profile
                  </a>
                )}
              </div>
            </div>

            {/* Quick stats */}
            <div className="glass-card p-5 grid grid-cols-2 gap-3">
              {[
                { label: "Courses",   value: enrolled.length,  icon: BookOpen, color: "text-[#6c63ff]" },
                { label: "Certs",     value: certs.length,     icon: Award,    color: "text-[#00d4ff]" },
                { label: "Avg Score", value: avgScore || "—",  icon: TrendingUp, color: "text-emerald-400" },
                { label: "Skills",    value: profile.skills?.length ?? 0, icon: Star, color: "text-yellow-400" },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="p-3 rounded-xl bg-white/[0.04] text-center">
                  <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
                  <p className="text-white font-bold text-lg">{value}</p>
                  <p className="text-slate-500 text-[10px]">{label}</p>
                </div>
              ))}
            </div>

            {/* Skill tags */}
            {profile.skills && profile.skills.length > 0 && (
              <div className="glass-card p-5">
                <h3 className="text-white font-semibold text-sm mb-3">Skills</h3>
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((skill: string) => (
                    <span key={skill} className="badge-skill text-xs">{skill}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Right: skills, certs, courses ── */}
          <div className="xl:col-span-2 space-y-5">

            {/* Skill scores */}
            {scores.length > 0 && (
              <div className="glass-card p-6">
                <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#6c63ff]" /> Skill Proficiency
                </h2>
                <div className="space-y-4">
                  {scores.map((s, i) => (
                    <div key={s.skill_name}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-slate-300 text-sm">{s.skill_name}</span>
                        <span className={cn("font-bold text-sm",
                          s.score >= 90 ? "text-emerald-400" : s.score >= 75 ? "text-blue-400" : "text-yellow-400"
                        )}>{s.score}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${SKILL_COLORS[i % SKILL_COLORS.length]}`}
                          style={{ width: `${s.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certifications */}
            <div className="glass-card p-6">
              <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                <Award className="w-4 h-4 text-[#00d4ff]" /> Certifications ({certs.length})
              </h2>
              {certs.length === 0 ? (
                <p className="text-slate-500 text-sm">No certifications yet.</p>
              ) : (
                <div className="space-y-3">
                  {certs.map((cert: any) => (
                    <div key={cert.id} className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                      <div className="p-2 rounded-lg bg-[#00d4ff]/10 shrink-0">
                        <Award className="w-4 h-4 text-[#00d4ff]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-white text-sm font-medium truncate">
                          {cert.courses?.title ?? "Course Certificate"}
                        </p>
                        <p className="text-slate-500 text-xs">
                          Issued {new Date(cert.issued_at).toLocaleDateString("en-US", {
                            year: "numeric", month: "long", day: "numeric"
                          })}
                        </p>
                      </div>
                      {cert.courses?.level && (
                        <Badge variant={cert.courses.level as any} className="text-[10px] shrink-0">
                          {cert.courses.level}
                        </Badge>
                      )}
                      <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Enrolled courses */}
            <div className="glass-card p-6">
              <h2 className="text-white font-semibold text-sm mb-4 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#6c63ff]" /> Enrolled Courses ({enrolled.length})
              </h2>
              {enrolled.length === 0 ? (
                <p className="text-slate-500 text-sm">Not enrolled in any courses yet.</p>
              ) : (
                <div className="space-y-3">
                  {enrolled.map((e: any) => {
                    const c = e.courses;
                    const prog = e.progress ?? 0;
                    return (
                      <div key={e.id} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <p className="text-white text-sm font-medium truncate">
                            {c?.title ?? "Course"}
                          </p>
                          {prog >= 100
                            ? <span className="text-emerald-400 text-xs font-medium flex items-center gap-1 shrink-0"><CheckCircle className="w-3 h-3" />Done</span>
                            : <span className="text-slate-400 text-xs shrink-0">{Math.round(prog)}%</span>
                          }
                        </div>
                        <Progress value={prog} className="h-1.5" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Placement Assignment */}
            <PlacementAssigner
              studentId={studentId}
              studentName={profile.full_name}
              availableJobs={(activeJobs ?? []) as any}
              existingPlacements={(placements ?? []) as any}
            />

          </div>
        </div>
      </div>
    </div>
  );
}
