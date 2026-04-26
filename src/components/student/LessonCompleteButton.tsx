"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import { markLessonComplete } from "@/lib/actions/student";
import { Button } from "@/components/ui/button";
import { CheckCircle, Loader2, Award, X, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  lessonId: string;
  courseId: string;
  isComplete: boolean;
}

export function LessonCompleteButton({ lessonId, courseId, isComplete }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [done, setDone] = useState(isComplete);
  const [error, setError] = useState<string | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [certifiedCourse, setCertifiedCourse] = useState<string | null>(null);

  function handleComplete() {
    if (done) return;
    setError(null);

    startTransition(async () => {
      const result = await markLessonComplete(lessonId, courseId);
      if (result.success) {
        setDone(true);
        if (result.certified && result.courseTitle) {
          setCertifiedCourse(result.courseTitle);
          setShowCelebration(true);
        }
        router.refresh();
      } else {
        setError(result.error ?? "Failed to mark complete");
      }
    });
  }

  function dismissCelebration() {
    setShowCelebration(false);
    setCertifiedCourse(null);
  }

  // Auto-dismiss after 8 seconds
  useEffect(() => {
    if (!showCelebration) return;
    const t = setTimeout(dismissCelebration, 8000);
    return () => clearTimeout(t);
  }, [showCelebration]);

  return (
    <>
      {/* ── Certificate celebration overlay ── */}
      {showCelebration && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in">
          <div className="relative max-w-sm w-full glass-card p-8 text-center border border-yellow-500/30 shadow-[0_0_60px_rgba(250,204,21,0.15)]">
            {/* Dismiss */}
            <button
              onClick={dismissCelebration}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Icon */}
            <div className="relative mx-auto w-20 h-20 mb-5">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-yellow-400/20 to-amber-600/20 border border-yellow-500/30 flex items-center justify-center">
                <Award className="w-10 h-10 text-yellow-400" />
              </div>
              {/* Sparkle decorations */}
              <Sparkles className="absolute -top-1 -right-1 w-5 h-5 text-yellow-300 animate-pulse" />
              <Sparkles className="absolute -bottom-1 -left-1 w-4 h-4 text-amber-400 animate-pulse" style={{ animationDelay: "300ms" }} />
            </div>

            {/* Text */}
            <h2 className="text-2xl font-bold text-white mb-1">
              🎉 Certificate Earned!
            </h2>
            <p className="text-slate-400 text-sm mb-2">You&apos;ve successfully completed</p>
            <p className="text-yellow-300 font-semibold text-base mb-5 leading-snug">
              {certifiedCourse}
            </p>

            <p className="text-slate-500 text-xs mb-6">
              Your certificate has been issued and is now available in your certificates section.
            </p>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1 border-white/10 text-slate-300"
                onClick={dismissCelebration}
              >
                Continue
              </Button>
              <Button
                className="flex-1 bg-gradient-to-r from-yellow-500 to-amber-500 text-black font-semibold hover:from-yellow-400 hover:to-amber-400"
                onClick={() => {
                  dismissCelebration();
                  router.push("/student/certificates");
                }}
              >
                <Award className="w-3.5 h-3.5 mr-1.5" /> View Certificate
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Button ── */}
      <div className="space-y-2">
        <Button
          onClick={handleComplete}
          disabled={done || isPending}
          className={cn(
            "w-full gap-2 transition-all",
            done &&
              "bg-emerald-500/20 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 cursor-default"
          )}
          variant={done ? "outline" : "default"}
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving…
            </>
          ) : done ? (
            <>
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              Completed!
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Mark as Complete
            </>
          )}
        </Button>
        {error && (
          <p className="text-red-400 text-xs text-center">{error}</p>
        )}
      </div>
    </>
  );
}
