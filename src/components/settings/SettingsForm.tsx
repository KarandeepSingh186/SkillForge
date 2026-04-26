"use client";

import React, { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  User, Mail, MapPin, Linkedin, Github,
  Camera, Loader2, CheckCircle, X, Plus,
  Shield, Bell, Sparkles, Target,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";

interface NotificationPrefs {
  assignment_reviewed:  boolean;
  new_course_available: boolean;
  certificate_issued:   boolean;
  weekly_digest:        boolean;
  marketing_emails:     boolean;
}

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  assignment_reviewed:  true,
  new_course_available: true,
  certificate_issued:   true,
  weekly_digest:        false,
  marketing_emails:     false,
};

interface Profile {
  id: string;
  full_name?: string | null;
  email?: string | null;
  role?: string | null;
  bio?: string | null;
  skills?: string[] | null;
  learning_goals?: string[] | null;
  location?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  avatar_url?: string | null;
  notification_prefs?: NotificationPrefs | null;
}

interface Props {
  profile: Profile;
}

type ActiveTab = "profile" | "security" | "notifications";

const TABS = [
  { id: "profile"       as const, label: "Profile",       icon: User   },
  { id: "security"      as const, label: "Security",      icon: Shield },
  { id: "notifications" as const, label: "Notifications", icon: Bell   },
];

export function SettingsForm({ profile }: Props) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActiveTab>("profile");
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Profile fields
  const [fullName,    setFullName]    = useState(profile.full_name    ?? "");
  const [bio,         setBio]         = useState(profile.bio          ?? "");
  const [location,    setLocation]    = useState(profile.location     ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedin_url ?? "");
  const [githubUrl,   setGithubUrl]   = useState(profile.github_url   ?? "");
  const [skills,        setSkills]        = useState<string[]>(profile.skills ?? []);
  const [skillInput,    setSkillInput]    = useState("");
  const [learningGoals, setLearningGoals] = useState<string[]>(profile.learning_goals ?? []);
  const [goalInput,     setGoalInput]     = useState("");

  // Avatar
  const [avatarUrl,     setAvatarUrl]     = useState<string | null>(profile.avatar_url ?? null);
  const [avatarFile,    setAvatarFile]    = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile.avatar_url ?? null);
  const avatarRef = useRef<HTMLInputElement>(null);

  // Password change
  const [currentPw, setCurrentPw] = useState("");
  const [newPw,      setNewPw]      = useState("");
  const [confirmPw,  setConfirmPw]  = useState("");
  const [pwError,    setPwError]    = useState<string | null>(null);
  const [pwSaved,    setPwSaved]    = useState(false);

  // Notification preferences
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(
    profile.notification_prefs ?? DEFAULT_NOTIF_PREFS
  );
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifSaved,  setNotifSaved]  = useState(false);
  const [notifError,  setNotifError]  = useState<string | null>(null);

  function addSkill() {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.includes(trimmed) && skills.length < 12) {
      setSkills([...skills, trimmed]);
      setSkillInput("");
    }
  }

  function removeSkill(skill: string) {
    setSkills(skills.filter((s) => s !== skill));
  }

  function addGoal() {
    const trimmed = goalInput.trim();
    if (trimmed && !learningGoals.includes(trimmed) && learningGoals.length < 15) {
      setLearningGoals([...learningGoals, trimmed]);
      setGoalInput("");
    }
  }

  function removeGoal(goal: string) {
    setLearningGoals(learningGoals.filter((g) => g !== goal));
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);

    try {
      const supabase = createClient();
      let uploadedAvatarUrl = avatarUrl;

      // Upload new avatar if selected
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop();
        const path = `${profile.id}/avatar.${ext}`;
        const { error: uploadErr } = await supabase.storage
          .from("avatars")
          .upload(path, avatarFile, { upsert: true });
        if (uploadErr) throw new Error(uploadErr.message);

        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
        uploadedAvatarUrl = urlData.publicUrl;
      }

      const { error: updateErr } = await supabase
        .from("profiles")
        .update({
          full_name:      fullName    || null,
          bio:            bio         || null,
          location:       location    || null,
          linkedin_url:   linkedinUrl || null,
          github_url:     githubUrl   || null,
          skills,
          learning_goals: learningGoals,
          avatar_url:     uploadedAvatarUrl,
          updated_at:     new Date().toISOString(),
        })
        .eq("id", profile.id);

      if (updateErr) throw new Error(updateErr.message);

      setAvatarUrl(uploadedAvatarUrl);
      setAvatarFile(null);
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordSave(e: React.FormEvent) {
    e.preventDefault();
    setPwError(null);
    setPwSaved(false);

    if (newPw.length < 8) { setPwError("Password must be at least 8 characters"); return; }
    if (newPw !== confirmPw) { setPwError("Passwords do not match"); return; }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) throw new Error(error.message);
      setCurrentPw(""); setNewPw(""); setConfirmPw("");
      setPwSaved(true);
      setTimeout(() => setPwSaved(false), 3000);
    } catch (err: any) {
      setPwError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleNotifSave(e: React.FormEvent) {
    e.preventDefault();
    setNotifSaving(true);
    setNotifError(null);
    setNotifSaved(false);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ notification_prefs: notifPrefs, updated_at: new Date().toISOString() })
        .eq("id", profile.id);
      if (error) throw new Error(error.message);
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    } catch (err: any) {
      setNotifError(err.message);
    } finally {
      setNotifSaving(false);
    }
  }

  const initials = getInitials(fullName || profile.email || "?");
  const roleLabel = profile.role
    ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1)
    : "User";

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      {/* Profile header card */}
      <div className="glass-card p-6 flex items-center gap-5">
        {/* Avatar */}
        <div className="relative shrink-0">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#6c63ff]/40 to-[#8b5cf6]/40 flex items-center justify-center overflow-hidden border-2 border-[#6c63ff]/30">
            {avatarPreview ? (
              <img src={avatarPreview} alt={fullName} className="w-full h-full object-cover" />
            ) : (
              <span className="text-white font-bold text-xl">{initials}</span>
            )}
          </div>
          <button
            type="button"
            onClick={() => avatarRef.current?.click()}
            className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-[#6c63ff] hover:bg-[#5b52ee] transition-colors border-2 border-[#0f0f1a]"
          >
            <Camera className="w-3 h-3 text-white" />
          </button>
          <input
            ref={avatarRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />
        </div>

        <div className="min-w-0">
          <h2 className="text-white font-bold text-lg">{fullName || "Your Name"}</h2>
          <p className="text-slate-400 text-sm">{profile.email}</p>
          <Badge variant="secondary" className="mt-2 text-xs">{roleLabel}</Badge>
        </div>
      </div>

      {/* Tab navigation */}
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

      {/* ── Profile tab ── */}
      {activeTab === "profile" && (
        <form onSubmit={handleProfileSave} className="space-y-5 animate-fade-in">
          <div className="glass-card p-6 space-y-5">
            <h3 className="text-white font-semibold text-sm">Personal Information</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Full Name
                </label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email
                </label>
                <Input value={profile.email ?? ""} disabled className="opacity-50 cursor-not-allowed" />
                <p className="text-xs text-slate-500">Email cannot be changed here</p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium">Bio</label>
              <Textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="A short bio about yourself..."
                rows={3}
              />
              <p className="text-xs text-slate-500 text-right">{bio.length}/300</p>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" /> Location
              </label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. New York, USA" />
            </div>
          </div>

          {/* Skills */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="text-white font-semibold text-sm">Skills</h3>
            <div className="flex gap-2">
              <Input
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                placeholder="Add a skill (press Enter)"
                className="flex-1"
              />
              <Button type="button" variant="outline" size="sm" onClick={addSkill}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span key={skill} className="badge-skill flex items-center gap-1.5">
                    {skill}
                    <button type="button" onClick={() => removeSkill(skill)} className="opacity-60 hover:opacity-100">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Learning Aspirations */}
          <div className="glass-card p-6 space-y-4">
            <div>
              <h3 className="text-white font-semibold text-sm flex items-center gap-2">
                <Target className="w-3.5 h-3.5 text-[#6c63ff]" /> Learning Aspirations
              </h3>
              <p className="text-slate-500 text-xs mt-1">
                Topics and skills you want to learn — used to recommend relevant courses for you.
              </p>
            </div>
            <div className="flex gap-2">
              <Input
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addGoal())}
                placeholder="e.g. Machine Learning, React, Data Science…"
                className="flex-1"
              />
              <Button type="button" variant="outline" size="sm" onClick={addGoal}>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
            {learningGoals.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {learningGoals.map((goal) => (
                  <span
                    key={goal}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#6c63ff]/10 text-[#a78bfa] border border-[#6c63ff]/20"
                  >
                    <Sparkles className="w-2.5 h-2.5" />
                    {goal}
                    <button
                      type="button"
                      onClick={() => removeGoal(goal)}
                      className="opacity-60 hover:opacity-100 ml-0.5"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <div className="py-3 px-4 rounded-xl bg-white/[0.02] border border-dashed border-white/10 text-center">
                <p className="text-slate-500 text-xs">
                  Add skills you want to learn — we&apos;ll suggest matching courses on your Courses page.
                </p>
              </div>
            )}
          </div>

          {/* Social links */}
          <div className="glass-card p-6 space-y-4">
            <h3 className="text-white font-semibold text-sm">Social Links</h3>
            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                  <Linkedin className="w-3.5 h-3.5 text-[#0a66c2]" /> LinkedIn URL
                </label>
                <Input
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/yourprofile"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium flex items-center gap-1.5">
                  <Github className="w-3.5 h-3.5" /> GitHub URL
                </label>
                <Input
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/yourusername"
                />
              </div>
            </div>
          </div>

          {/* Save button */}
          {error && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{error}</div>
          )}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={loading} className="min-w-32">
              {loading ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
              ) : saved ? (
                <><CheckCircle className="w-4 h-4 text-emerald-400" /> Saved!</>
              ) : (
                "Save Changes"
              )}
            </Button>
            {saved && <p className="text-emerald-400 text-sm">Profile updated successfully</p>}
          </div>
        </form>
      )}

      {/* ── Security tab ── */}
      {activeTab === "security" && (
        <form onSubmit={handlePasswordSave} className="space-y-5 animate-fade-in">
          <div className="glass-card p-6 space-y-5">
            <h3 className="text-white font-semibold text-sm">Change Password</h3>

            <div className="space-y-3">
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium">New Password</label>
                <Input
                  type="password"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  placeholder="At least 8 characters"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-slate-300 font-medium">Confirm New Password</label>
                <Input
                  type="password"
                  value={confirmPw}
                  onChange={(e) => setConfirmPw(e.target.value)}
                  placeholder="Repeat new password"
                />
              </div>
            </div>

            {pwError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">{pwError}</div>
            )}

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={loading || !newPw || !confirmPw} className="min-w-36">
                {loading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Updating...</>
                ) : pwSaved ? (
                  <><CheckCircle className="w-4 h-4 text-emerald-400" /> Updated!</>
                ) : (
                  "Update Password"
                )}
              </Button>
              {pwSaved && <p className="text-emerald-400 text-sm">Password changed successfully</p>}
            </div>
          </div>

          {/* Danger zone */}
          <div className="glass-card p-6 border border-red-500/10 space-y-3">
            <h3 className="text-red-400 font-semibold text-sm">Danger Zone</h3>
            <p className="text-slate-400 text-sm">
              Permanently delete your account and all associated data. This action cannot be undone.
            </p>
            <Button type="button" variant="outline" size="sm" className="border-red-500/30 text-red-400 hover:bg-red-500/10">
              Delete Account
            </Button>
          </div>
        </form>
      )}

      {/* ── Notifications tab ── */}
      {activeTab === "notifications" && (
        <form onSubmit={handleNotifSave} className="glass-card p-6 space-y-1 animate-fade-in">
          <div className="mb-4">
            <h3 className="text-white font-semibold text-sm">Notification Preferences</h3>
            <p className="text-slate-400 text-sm mt-1">Choose how you receive updates from SkillForge.</p>
          </div>

          {(
            [
              { key: "assignment_reviewed"  as const, label: "Assignment reviewed",    desc: "When an instructor reviews your submission"       },
              { key: "new_course_available" as const, label: "New course available",   desc: "When a new course matching your skills is added"  },
              { key: "certificate_issued"   as const, label: "Certificate issued",     desc: "When you earn a course completion certificate"    },
              { key: "weekly_digest"        as const, label: "Weekly progress digest", desc: "A weekly summary of your learning activity"       },
              { key: "marketing_emails"     as const, label: "Marketing emails",       desc: "Product updates and feature announcements"        },
            ] as Array<{ key: keyof NotificationPrefs; label: string; desc: string }>
          ).map((pref) => (
            <div key={pref.key} className="flex items-center justify-between py-3.5 border-b border-white/[0.04] last:border-0">
              <div>
                <p className="text-white text-sm font-medium">{pref.label}</p>
                <p className="text-slate-500 text-xs mt-0.5">{pref.desc}</p>
              </div>
              <button
                type="button"
                onClick={() => setNotifPrefs((prev) => ({ ...prev, [pref.key]: !prev[pref.key] }))}
                className={cn(
                  "relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 ml-4",
                  notifPrefs[pref.key] ? "bg-[#6c63ff]" : "bg-[#2a2a3d]"
                )}
              >
                <span className={cn(
                  "absolute top-1 w-4 h-4 rounded-full bg-white transition-transform duration-200",
                  notifPrefs[pref.key] ? "translate-x-6" : "translate-x-1"
                )} />
              </button>
            </div>
          ))}

          {notifError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mt-2">
              {notifError}
            </div>
          )}

          <div className="flex items-center gap-3 pt-4">
            <Button type="submit" disabled={notifSaving} className="min-w-40">
              {notifSaving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Saving...</>
              ) : notifSaved ? (
                <><CheckCircle className="w-4 h-4 text-emerald-400" /> Saved!</>
              ) : (
                "Save Preferences"
              )}
            </Button>
            {notifSaved && <p className="text-emerald-400 text-sm">Preferences updated</p>}
          </div>
        </form>
      )}
    </div>
  );
}

