"use client";

import React, { useState, useMemo } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, EyeOff, Loader2, GraduationCap, Briefcase } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

const ROLES: { value: UserRole; label: string; desc: string; icon: React.ElementType }[] = [
  {
    value: "student",
    label: "Student",
    desc: "Browse courses, submit assignments, earn certificates",
    icon: GraduationCap,
  },
  {
    value: "corporate",
    label: "Corporate",
    desc: "Search and hire certified talent from the pool",
    icon: Briefcase,
  },
];

export function SignupForm() {
  const supabase = useMemo(() => createClient(), []);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<UserRole>("student");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);

    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          role,                    // stored in raw_user_meta_data, picked up by DB trigger
        },
        // Remove emailRedirectTo to skip email confirmation in dev
        // emailRedirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/auth/callback`,
      },
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    // If email confirmation is disabled in Supabase (recommended for dev),
    // the session is created immediately and we can redirect.
    // Hard redirect — forces a full-page reload so the server picks up the
    // new session cookie and correctly routes the user by their role.
    if (data.session) {
      window.location.href = "/";
      return;
    }

    // Email confirmation is ON — show success message
    setSuccess(true);
    setLoading(false);
  }

  if (success) {
    return (
      <div className="text-center space-y-3 py-4">
        <div className="w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto">
          <span className="text-2xl">✉️</span>
        </div>
        <h3 className="text-white font-semibold text-lg">Check your email</h3>
        <p className="text-slate-400 text-sm">
          We sent a confirmation link to{" "}
          <span className="text-white font-medium">{email}</span>. Click it to activate your account.
        </p>
        <p className="text-slate-500 text-xs">
          Didn't get it? Check your spam folder or{" "}
          <button
            type="button"
            onClick={() => setSuccess(false)}
            className="text-[#6c63ff] hover:underline"
          >
            try again
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Role selector */}
      <div className="space-y-2">
        <label className="text-sm text-slate-300 font-medium">I am a…</label>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((r) => {
            const Icon = r.icon;
            const active = role === r.value;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => setRole(r.value)}
                className={cn(
                  "flex flex-col items-start gap-1.5 p-3 rounded-xl border text-left transition-all",
                  active
                    ? "border-[#6c63ff]/60 bg-[#6c63ff]/12 text-white"
                    : "border-[#2a2a3d] bg-white/[0.02] text-slate-400 hover:border-[#6c63ff]/30 hover:text-white"
                )}
              >
                <div className={cn(
                  "p-1.5 rounded-lg",
                  active ? "bg-[#6c63ff]/20 text-[#6c63ff]" : "bg-white/5"
                )}>
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold">{r.label}</p>
                  <p className="text-[10px] text-slate-500 leading-snug mt-0.5">{r.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full name */}
      <div className="space-y-2">
        <label className="text-sm text-slate-300 font-medium">Full Name</label>
        <Input
          type="text"
          placeholder="Karandeep Singh"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          autoComplete="name"
        />
      </div>

      {/* Email */}
      <div className="space-y-2">
        <label className="text-sm text-slate-300 font-medium">Email</label>
        <Input
          type="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </div>

      {/* Password */}
      <div className="space-y-2">
        <label className="text-sm text-slate-300 font-medium">Password</label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoComplete="new-password"
            className="pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
        {/* Strength indicator */}
        {password.length > 0 && (
          <div className="flex gap-1 mt-1.5">
            {[1, 2, 3, 4].map((lvl) => {
              const strength = getPasswordStrength(password);
              return (
                <div
                  key={lvl}
                  className={cn(
                    "h-1 flex-1 rounded-full transition-colors",
                    strength >= lvl
                      ? lvl <= 1 ? "bg-red-500"
                        : lvl <= 2 ? "bg-yellow-500"
                        : lvl <= 3 ? "bg-blue-500"
                        : "bg-emerald-500"
                      : "bg-white/10"
                  )}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Confirm password */}
      <div className="space-y-2">
        <label className="text-sm text-slate-300 font-medium">Confirm Password</label>
        <Input
          type={showPassword ? "text" : "password"}
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          autoComplete="new-password"
          className={cn(
            confirmPassword.length > 0 && confirmPassword !== password
              ? "border-red-500/50 focus:border-red-500/70"
              : ""
          )}
        />
        {confirmPassword.length > 0 && confirmPassword !== password && (
          <p className="text-red-400 text-xs">Passwords don't match</p>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Terms note */}
      <p className="text-xs text-slate-500">
        By creating an account you agree to our{" "}
        <a href="#" className="text-[#6c63ff] hover:underline">Terms of Service</a>{" "}
        and{" "}
        <a href="#" className="text-[#6c63ff] hover:underline">Privacy Policy</a>.
      </p>

      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? (
          <><Loader2 className="w-4 h-4 animate-spin" />Creating account...</>
        ) : (
          "Create Account"
        )}
      </Button>
    </form>
  );
}

function getPasswordStrength(password: string): number {
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  return score;
}
