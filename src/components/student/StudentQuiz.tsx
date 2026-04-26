"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { submitQuizAttempt } from "@/lib/actions/quiz";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  Trophy,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────────────────────

interface QuizOption {
  text: string;
  is_correct: boolean;
}

interface QuizQuestion {
  id: string;
  question: string;
  options: QuizOption[];
  order_index: number;
}

interface QuizData {
  id: string;
  title: string;
  description: string | null;
  pass_score: number;
  quiz_questions: QuizQuestion[];
}

interface BestAttempt {
  id: string;
  score: number;
  passed: boolean;
  attempted_at: string;
}

interface StudentQuizProps {
  quiz: QuizData;
  courseId: string;
  bestAttempt: BestAttempt | null;
}

// ── Component ──────────────────────────────────────────────────────────────

export function StudentQuiz({ quiz, courseId, bestAttempt }: StudentQuizProps) {
  const router = useRouter();
  const questions = quiz.quiz_questions;

  // Map questionId → selected option index
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentQ, setCurrentQ] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    passed: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  const hasAlreadyPassed = bestAttempt?.passed === true;

  // ── Handlers ──────────────────────────────────────────────────────────────

  function selectAnswer(questionId: string, optionIdx: number) {
    setAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
  }

  function handleNext() {
    if (currentQ < questions.length - 1) setCurrentQ((p) => p + 1);
  }
  function handlePrev() {
    if (currentQ > 0) setCurrentQ((p) => p - 1);
  }

  async function handleSubmit() {
    // Check all answered
    const unanswered = questions.filter((q) => answers[q.id] === undefined);
    if (unanswered.length > 0) {
      setError(
        `Please answer all questions. ${unanswered.length} question${
          unanswered.length > 1 ? "s" : ""
        } unanswered.`
      );
      // Jump to first unanswered
      const firstIdx = questions.findIndex((q) => answers[q.id] === undefined);
      setCurrentQ(firstIdx);
      return;
    }

    setError(null);
    setSubmitting(true);

    const res = await submitQuizAttempt(quiz.id, answers);

    if (!res.success) {
      setError(res.error ?? "Failed to submit. Please try again.");
      setSubmitting(false);
      return;
    }

    setResult({ score: res.score!, passed: res.passed! });
    setSubmitting(false);
  }

  function handleRetry() {
    setAnswers({});
    setCurrentQ(0);
    setResult(null);
    setError(null);
    setRetrying(false);
  }

  // ── Result screen ─────────────────────────────────────────────────────────

  if (result) {
    const passed = result.passed;
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center space-y-6">
        <div
          className={cn(
            "w-24 h-24 rounded-full flex items-center justify-center border-4",
            passed
              ? "bg-emerald-500/10 border-emerald-500/30"
              : "bg-red-500/10 border-red-500/30"
          )}
        >
          {passed ? (
            <Trophy className="w-10 h-10 text-emerald-400" />
          ) : (
            <XCircle className="w-10 h-10 text-red-400" />
          )}
        </div>

        <div>
          <h2 className="text-2xl font-bold text-white">
            {passed ? "You Passed! 🎉" : "Not Quite There"}
          </h2>
          <p className="text-slate-400 mt-1">
            {passed
              ? "Great work! The course is now marked as completed."
              : `You need ${quiz.pass_score}% to pass. Keep studying and try again!`}
          </p>
        </div>

        {/* Score ring */}
        <div className="relative w-32 h-32">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke="rgba(255,255,255,0.05)"
              strokeWidth="10"
            />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke={passed ? "#10b981" : "#ef4444"}
              strokeWidth="10"
              strokeDasharray={`${2 * Math.PI * 54}`}
              strokeDashoffset={`${2 * Math.PI * 54 * (1 - result.score / 100)}`}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span
              className={cn(
                "text-3xl font-bold",
                passed ? "text-emerald-400" : "text-red-400"
              )}
            >
              {result.score}%
            </span>
            <span className="text-slate-500 text-xs">Your Score</span>
          </div>
        </div>

        <p className="text-slate-400 text-sm">
          Passing score:{" "}
          <span className="text-white font-medium">{quiz.pass_score}%</span>
        </p>

        <div className="flex gap-3">
          {!passed && (
            <button
              onClick={handleRetry}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-slate-300 bg-white/5 border border-[#1e1e2e] hover:border-[#6c63ff]/30 hover:text-white transition-all"
            >
              <RotateCcw className="w-4 h-4" />
              Try Again
            </button>
          )}
          <button
            onClick={() => router.push(`/student/courses/${courseId}`)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium text-white transition-all"
            style={{
              background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)",
            }}
          >
            {passed ? "Back to Course" : "Keep Studying"}
          </button>
        </div>
      </div>
    );
  }

  // ── Already passed banner ─────────────────────────────────────────────────

  const q = questions[currentQ];
  const answeredCount = questions.filter(
    (qq) => answers[qq.id] !== undefined
  ).length;

  // ── Quiz UI ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Already-passed notice */}
      {hasAlreadyPassed && !retrying && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-emerald-400 font-medium text-sm">
              You already passed this quiz!
            </p>
            <p className="text-slate-400 text-xs mt-0.5">
              Your best score: <span className="text-white font-medium">{bestAttempt?.score}%</span>.
              You can still retake it if you want.
            </p>
          </div>
          <button
            onClick={() => setRetrying(true)}
            className="text-xs text-slate-400 hover:text-white transition-colors shrink-0"
          >
            Retake
          </button>
        </div>
      )}

      {/* Description */}
      {quiz.description && (
        <p className="text-slate-400 text-sm leading-relaxed">{quiz.description}</p>
      )}

      {/* Progress strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Question {currentQ + 1} of {questions.length}
          </span>
          <span>
            {answeredCount}/{questions.length} answered
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#6c63ff] transition-all"
            style={{ width: `${((currentQ + 1) / questions.length) * 100}%` }}
          />
        </div>
        {/* Dot nav */}
        <div className="flex gap-1.5 flex-wrap">
          {questions.map((qq, i) => {
            const answered = answers[qq.id] !== undefined;
            return (
              <button
                key={i}
                onClick={() => setCurrentQ(i)}
                className={cn(
                  "w-6 h-6 rounded-md text-[10px] font-bold border transition-all",
                  i === currentQ
                    ? "bg-[#6c63ff] text-white border-[#6c63ff]"
                    : answered
                    ? "bg-[#6c63ff]/20 text-[#a78bfa] border-[#6c63ff]/30"
                    : "bg-white/[0.03] text-slate-600 border-white/5 hover:border-white/20"
                )}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question card */}
      {q && (
        <div className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-6 space-y-5">
          <p className="text-white font-medium text-base leading-relaxed">
            <span className="text-[#6c63ff] font-bold mr-2">Q{currentQ + 1}.</span>
            {q.question}
          </p>

          <div className="space-y-2.5">
            {q.options.map((opt, oIdx) => {
              const selected = answers[q.id] === oIdx;
              return (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => selectAnswer(q.id, oIdx)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm text-left border transition-all",
                    selected
                      ? "bg-[#6c63ff]/15 border-[#6c63ff]/40 text-white"
                      : "bg-white/[0.02] border-[#1e1e2e] text-slate-300 hover:border-[#6c63ff]/20 hover:bg-white/[0.04]"
                  )}
                >
                  <span
                    className={cn(
                      "w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold shrink-0 transition-all",
                      selected
                        ? "bg-[#6c63ff] border-[#6c63ff] text-white"
                        : "border-white/20 text-slate-500"
                    )}
                  >
                    {String.fromCharCode(65 + oIdx)}
                  </span>
                  {opt.text}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={handlePrev}
          disabled={currentQ === 0}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-slate-400 bg-white/[0.03] border border-[#1e1e2e] hover:text-white hover:border-[#6c63ff]/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>

        {currentQ < questions.length - 1 ? (
          <button
            onClick={handleNext}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-white transition-all"
            style={{
              background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)",
            }}
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium text-white transition-all disabled:opacity-60"
            style={{
              background: "linear-gradient(135deg, #6c63ff 0%, #8b5cf6 100%)",
            }}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Submitting…
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Submit Quiz
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
