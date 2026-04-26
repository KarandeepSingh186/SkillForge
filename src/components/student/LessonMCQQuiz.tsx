"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitLessonQuizAttempt } from "@/lib/actions/lessonQuiz";
import { cn } from "@/lib/utils";
import {
  CheckCircle,
  XCircle,
  Trophy,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  BookOpen,
  Award,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// ── Types ─────────────────────────────────────────────────────

interface QuizOption {
  text: string;
  is_correct: boolean;
}

interface QuizQuestion {
  id: string;
  question_text: string;
  options: QuizOption[];
  explanation?: string;
  order_index: number;
}

interface LessonQuiz {
  id: string;
  title: string;
  description?: string;
  pass_score: number;
  questions: QuizQuestion[];
}

interface PastAttempt {
  score: number;
  passed: boolean;
  attempted_at: string;
}

interface LessonMCQQuizProps {
  quiz: LessonQuiz;
  lessonId: string;
  courseId: string;
  pastAttempts: PastAttempt[];
  nextLessonId?: string | null;
  isLastLesson?: boolean;
}

const OPTION_LETTERS = ["A", "B", "C", "D", "E"];

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export function LessonMCQQuiz({
  quiz,
  lessonId,
  courseId,
  pastAttempts,
  nextLessonId,
  isLastLesson,
}: LessonMCQQuizProps) {
  const router = useRouter();
  const bestAttempt = pastAttempts[0] ?? null;
  const alreadyPassed = bestAttempt?.passed ?? false;

  // "intro"  — show quiz info + start button
  // "quiz"   — question-by-question answering
  // "result" — show score + per-question review (only when we have this session's answers)
  const [phase, setPhase] = useState<"intro" | "quiz" | "result">(
    alreadyPassed ? "intro" : "intro"
  );

  const [currentQ, setCurrentQ] = useState(0);

  // answers from the CURRENT session only — used for per-question review
  const [sessionAnswers, setSessionAnswers] = useState<Record<string, number>>({});

  // result from the current session (not from pastAttempts, to avoid stale state on back/forward)
  const [sessionResult, setSessionResult] = useState<{ score: number; passed: boolean } | null>(null);

  const [submitting, startSubmit] = useTransition();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const questions = quiz.questions;
  const totalQ = questions.length;
  const answeredCount = Object.keys(sessionAnswers).length;
  const allAnswered = answeredCount === totalQ;

  // ── Helpers ───────────────────────────────────────────────────

  function selectAnswer(qId: string, optionIdx: number) {
    setSessionAnswers((prev) => ({ ...prev, [qId]: optionIdx }));
  }

  function goToQuestion(idx: number) {
    setCurrentQ(Math.max(0, Math.min(totalQ - 1, idx)));
  }

  // ── Submit ────────────────────────────────────────────────────

  function handleSubmit() {
    setSubmitError(null);
    startSubmit(async () => {
      const res = await submitLessonQuizAttempt(
        quiz.id,
        lessonId,
        courseId,
        sessionAnswers
      );
      if (!res.success) {
        setSubmitError(res.error ?? "Failed to submit quiz.");
        return;
      }
      setSessionResult({ score: res.score!, passed: res.passed! });
      setPhase("result");
      // Refresh server component data so progress bar / sidebar update immediately
      router.refresh();
    });
  }

  function handleRetake() {
    setSessionAnswers({});
    setSessionResult(null);
    setSubmitError(null);
    setCurrentQ(0);
    setPhase("quiz");
  }

  function handleContinue() {
    if (isLastLesson) {
      router.push(`/student/courses/${courseId}/certificate`);
    } else if (nextLessonId) {
      router.push(`/student/courses/${courseId}/lessons/${nextLessonId}`);
    } else {
      router.push(`/student/courses/${courseId}`);
    }
  }

  // ─────────────────────────────────────────────────────────────
  // INTRO / SUMMARY screen
  // ─────────────────────────────────────────────────────────────

  if (phase === "intro") {
    return (
      <div className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6c63ff]/10 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5 text-[#6c63ff]" />
          </div>
          <div>
            <h2 className="text-white font-semibold text-base">{quiz.title}</h2>
            <p className="text-slate-400 text-xs mt-0.5">
              {totalQ} question{totalQ !== 1 ? "s" : ""} · Pass at {quiz.pass_score}%
            </p>
          </div>
        </div>

        {quiz.description && (
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <p className="text-slate-300 text-sm leading-relaxed">{quiz.description}</p>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Questions", value: totalQ },
            { label: "Pass score", value: `${quiz.pass_score}%` },
            { label: "Best score", value: bestAttempt ? `${bestAttempt.score}%` : "—" },
          ].map(({ label, value }) => (
            <div key={label} className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-center">
              <p className="text-white font-bold text-lg">{value}</p>
              <p className="text-slate-500 text-xs">{label}</p>
            </div>
          ))}
        </div>

        {/* Past attempts summary */}
        {pastAttempts.length > 0 && (
          <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06]">
            <p className="text-slate-400 text-xs font-medium mb-2">Your attempts</p>
            <div className="space-y-1.5">
              {pastAttempts.slice(0, 4).map((a, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {new Date(a.attempted_at).toLocaleDateString(undefined, {
                      month: "short", day: "numeric",
                      hour: "2-digit", minute: "2-digit",
                    })}
                  </span>
                  <span className={cn("font-semibold", a.passed ? "text-emerald-400" : "text-amber-400")}>
                    {a.score}% {a.passed ? "✓ Passed" : "✗ Failed"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Passed banner */}
        {alreadyPassed && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
            <Trophy className="w-4 h-4 text-emerald-400 shrink-0" />
            <p className="text-emerald-400 text-xs font-medium">You've already passed this quiz!</p>
          </div>
        )}

        <div className="space-y-2.5">
          {alreadyPassed && (
            <Button
              className="w-full gap-2 py-5 text-sm font-semibold"
              style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
              onClick={handleContinue}
            >
              <CheckCircle className="w-4 h-4" />
              {isLastLesson ? "Get Your Certificate" : "Continue to Next Lesson"}
              <ArrowRight className="w-4 h-4 ml-auto" />
            </Button>
          )}
          <Button
            variant={alreadyPassed ? "outline" : "default"}
            className={alreadyPassed ? "w-full gap-1.5 text-xs text-slate-400" : "w-full"}
            style={!alreadyPassed ? { background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" } : {}}
            onClick={() => { setSessionAnswers({}); setCurrentQ(0); setPhase("quiz"); }}
          >
            {alreadyPassed
              ? <><RotateCcw className="w-3.5 h-3.5" /> Retake Quiz</>
              : "Start Quiz"
            }
          </Button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // RESULT screen  (only shown right after submitting this session)
  // ─────────────────────────────────────────────────────────────

  if (phase === "result" && sessionResult) {
    const passed = sessionResult.passed;
    const score = sessionResult.score;

    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference - (score / 100) * circumference;

    return (
      <div className="glass-card p-6 space-y-6">
        {/* Score ring */}
        <div className="flex flex-col items-center gap-4 pt-2">
          <div className="relative w-28 h-28">
            <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90">
              <circle cx="50" cy="50" r={radius} fill="none"
                stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
              <circle cx="50" cy="50" r={radius} fill="none"
                stroke={passed ? "#10b981" : "#f59e0b"}
                strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                strokeLinecap="round"
                style={{ transition: "stroke-dashoffset 1s ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-white text-2xl font-bold">{score}%</span>
              <span className={cn("text-xs font-medium", passed ? "text-emerald-400" : "text-amber-400")}>
                {passed ? "Passed" : "Failed"}
              </span>
            </div>
          </div>

          <div className="text-center">
            {passed ? (
              <>
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Trophy className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-white font-bold text-lg">Congratulations!</h2>
                </div>
                <p className="text-slate-400 text-sm">
                  You passed with {score}%. This lesson is now marked as complete.
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-2 mb-1">
                  <XCircle className="w-5 h-5 text-amber-400" />
                  <h2 className="text-white font-bold text-lg">Not quite!</h2>
                </div>
                <p className="text-slate-400 text-sm">
                  You scored {score}%. You need {quiz.pass_score}% to pass. Try again!
                </p>
              </>
            )}
          </div>
        </div>

        {/* Per-question review — uses THIS session's answers, not stale state */}
        <div className="space-y-3">
          <h3 className="text-white text-sm font-semibold">Review Your Answers</h3>
          {questions.map((q, i) => {
            const selectedIdx = sessionAnswers[q.id];
            const selectedCorrect =
              selectedIdx !== undefined && q.options[selectedIdx]?.is_correct;
            const correctIdx = q.options.findIndex((o) => o.is_correct);

            return (
              <div
                key={q.id}
                className={cn(
                  "p-4 rounded-xl border",
                  selectedCorrect
                    ? "bg-emerald-500/5 border-emerald-500/20"
                    : "bg-red-500/5 border-red-500/20"
                )}
              >
                <div className="flex items-start gap-2 mb-3">
                  {selectedCorrect
                    ? <CheckCircle className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                    : <XCircle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />}
                  <p className="text-white text-sm font-medium">
                    <span className="text-slate-500 mr-1.5">Q{i + 1}.</span>
                    {q.question_text}
                  </p>
                </div>

                <div className="space-y-1.5 ml-6">
                  {q.options.map((opt, oIdx) => {
                    const isSelected = selectedIdx === oIdx;
                    const isCorrect = opt.is_correct;
                    return (
                      <div
                        key={oIdx}
                        className={cn(
                          "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs",
                          isCorrect
                            ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                            : isSelected
                              ? "bg-red-500/10 text-red-300 border border-red-500/20"
                              : "text-slate-500"
                        )}
                      >
                        <span className={cn(
                          "w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold shrink-0",
                          isCorrect ? "bg-emerald-500/30 text-emerald-300" : "bg-white/5 text-slate-600"
                        )}>
                          {OPTION_LETTERS[oIdx]}
                        </span>
                        {opt.text}
                        {isCorrect && (
                          <span className="ml-auto text-emerald-400 text-[10px] font-medium">
                            ✓ Correct
                          </span>
                        )}
                        {isSelected && !isCorrect && (
                          <span className="ml-auto text-red-400 text-[10px] font-medium">
                            Your answer
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <div className="mt-3 ml-6 p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.06]">
                    <p className="text-slate-400 text-xs leading-relaxed">
                      <span className="text-slate-300 font-medium">Explanation: </span>
                      {q.explanation}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="space-y-3">
          {passed ? (
            <>
              {/* Primary CTA — mark complete and navigate */}
              <Button
                className="w-full gap-2 py-5 text-sm font-semibold"
                style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
                onClick={handleContinue}
              >
                <CheckCircle className="w-4 h-4" />
                {isLastLesson ? "Mark Complete & Get Certificate" : "Mark Complete & Next Lesson"}
                <ArrowRight className="w-4 h-4 ml-auto" />
              </Button>
              <Button
                variant="outline"
                className="w-full gap-1.5 text-xs text-slate-400"
                onClick={handleRetake}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retake Quiz
              </Button>
            </>
          ) : (
            <div className="flex gap-3">
              <Button
                className="flex-1 gap-1.5"
                style={{ background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" }}
                onClick={handleRetake}
              >
                <RotateCcw className="w-3.5 h-3.5" /> Try Again
              </Button>
              <Button variant="outline" className="gap-1.5" onClick={() => setPhase("intro")}>
                View Info
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────
  // QUIZ screen
  // ─────────────────────────────────────────────────────────────

  const currentQuestion = questions[currentQ];
  const selectedIdx = currentQuestion ? sessionAnswers[currentQuestion.id] : undefined;
  const isLast = currentQ === totalQ - 1;

  return (
    <div className="glass-card overflow-hidden">
      {/* Top progress bar */}
      <div className="h-1 bg-white/5">
        <div
          className="h-full bg-gradient-to-r from-[#6c63ff] to-[#8b5cf6] transition-all duration-300"
          style={{ width: `${((currentQ + 1) / totalQ) * 100}%` }}
        />
      </div>

      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-slate-400 text-xs">{quiz.title}</p>
            <p className="text-white text-sm font-semibold mt-0.5">
              Question {currentQ + 1} of {totalQ}
            </p>
          </div>
          <div className="text-right">
            <p className="text-slate-400 text-xs">{answeredCount}/{totalQ} answered</p>
            <p className="text-slate-500 text-xs mt-0.5">Pass at {quiz.pass_score}%</p>
          </div>
        </div>

        {/* Dot navigation */}
        <div className="flex gap-1.5 flex-wrap">
          {questions.map((q, i) => (
            <button
              key={i}
              onClick={() => goToQuestion(i)}
              title={`Question ${i + 1}`}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === currentQ
                  ? "bg-[#6c63ff] w-6"
                  : sessionAnswers[q.id] !== undefined
                    ? "bg-[#6c63ff]/40 w-4"
                    : "bg-white/10 w-4"
              )}
            />
          ))}
        </div>

        {/* Question card */}
        {currentQuestion && (
          <div className="space-y-5">
            <div className="p-4 rounded-xl bg-white/[0.03] border border-white/[0.06]">
              <p className="text-[10px] text-slate-500 mb-2 font-medium uppercase tracking-wide">
                Question {currentQ + 1}
              </p>
              <p className="text-white text-sm leading-relaxed font-medium">
                {currentQuestion.question_text}
              </p>
            </div>

            {/* Answer options */}
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, oIdx) => {
                const isSelected = selectedIdx === oIdx;
                return (
                  <button
                    key={oIdx}
                    type="button"
                    onClick={() => selectAnswer(currentQuestion.id, oIdx)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border text-left transition-all",
                      isSelected
                        ? "bg-[#6c63ff]/15 border-[#6c63ff]/60 text-white"
                        : "bg-white/[0.02] border-white/[0.08] text-slate-300 hover:bg-white/[0.05] hover:border-white/20"
                    )}
                  >
                    <span className={cn(
                      "w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 transition-all",
                      isSelected
                        ? "border-[#6c63ff] bg-[#6c63ff]/20 text-[#a78bfa]"
                        : "border-white/20 text-slate-500"
                    )}>
                      {OPTION_LETTERS[oIdx] ?? oIdx + 1}
                    </span>
                    <span className="text-sm leading-snug">{opt.text}</span>
                    {isSelected && (
                      <CheckCircle className="w-4 h-4 text-[#6c63ff] ml-auto shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Navigation row */}
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={currentQ === 0}
            onClick={() => goToQuestion(currentQ - 1)}
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </Button>

          <div className="flex-1" />

          {!isLast ? (
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => goToQuestion(currentQ + 1)}
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={!allAnswered || submitting}
              onClick={handleSubmit}
              className="gap-1.5 min-w-28"
              style={allAnswered ? { background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)" } : {}}
            >
              {submitting ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Grading…</>
              ) : !allAnswered ? (
                `${answeredCount}/${totalQ} answered`
              ) : (
                "Submit Quiz"
              )}
            </Button>
          )}
        </div>

        {/* Error */}
        {submitError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/5 border border-red-500/20">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <p className="text-red-400 text-xs">{submitError}</p>
          </div>
        )}

        {isLast && !allAnswered && (
          <p className="text-center text-slate-500 text-xs">
            {totalQ - answeredCount} question{totalQ - answeredCount !== 1 ? "s" : ""} still unanswered — use the dots above to navigate.
          </p>
        )}
      </div>
    </div>
  );
}
