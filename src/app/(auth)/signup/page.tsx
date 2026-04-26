import { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/components/auth/SignupForm";
import { Zap } from "lucide-react";

export const metadata: Metadata = { title: "Create Account | SkillForge" };

export default function SignupPage() {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{
        background:
          "radial-gradient(ellipse 80% 60% at 50% -10%, rgba(108,99,255,0.12) 0%, transparent 60%), #0a0a0f",
      }}
    >
      <div className="w-full max-w-md animate-fade-in">
        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-4"
            style={{
              background: "linear-gradient(135deg, #6c63ff 0%, #00d4ff 100%)",
            }}
          >
            <Zap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">
            Skill<span className="text-[#6c63ff]">Forge</span>
          </h1>
          <p className="text-slate-400 mt-2 text-sm">Learn. Build. Get Hired.</p>
        </div>

        {/* Form card */}
        <div className="glass-card p-8">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white">Create your account</h2>
            <p className="text-slate-400 text-sm mt-1">
              Join thousands of learners and companies
            </p>
          </div>

          <SignupForm />

          <p className="text-center text-sm text-slate-400 mt-6">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-[#6c63ff] hover:text-[#8b5cf6] font-medium transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
