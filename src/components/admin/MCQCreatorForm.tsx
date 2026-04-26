"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { createOrReplaceQuiz, QuizQuestionInput } from "@/lib/actions/quiz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Loader2,
  CheckCircle2,
  Circle,
  Plus,
  ClipboardList,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const TOTAL_QUESTIONS = 10;
const TOTAL_OPTIONS = 4;

function emptyQuestion(): QuizQuestionInput {
  return {
    question: "",
    options: Array.from({ length: TOTAL_OPTIONS }, () => ({
      text: "",
      is_correct: false,
    })),
  };
}

interface MCQCreatorFormProps {
  courseId: string;
  courseTitle: string;
  existingQuiz?: {
    title: string;
    description: string | null;
    pass_score: number;
    quiz_questions: Array<{
      id: string;
      question: string;
      options: Array<{ text: string; is_correct: boolean }>;
      order_index: number;
    }>;
  } | null;
}

export function MCQCreatorForm({
  courseId,
  courseTitle,
  existingQuiz,
}: MCQCreatorFormProps) {
  const router = useRouter();

  // Initialise from existing quiz, or blank slate
  const [title, setTitle] = useState(
    existingQuiz?.title ?? `${courseTitle} — Assessment`
  );
  const [description, setDescription] = useState(
    existingQuiz?.description ?? ""
  );
  const [passScore, setPassScore] = useState(existingQuiz?.pass_score ?? 70);
  const [questions, setQuestions] = useState<QuizQuestionInput[]>(() => {
    if (existingQuiz?.quiz_questions?.length === TOTAL_QUESTIONS) {
      return existingQuiz.quiz_questions.map((q) => ({
        question: q.question,
        options: q.options,
      }));
    }
    return Array.from({ length: TOTAL_QUESTIONS }, emptyQuestion);
  });

  const [expandedIdx, setExpandedIdx] = useState<number>(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // ── Question helpers ──────────────────────────────────────────────────────

  function updateQuestion(qIdx: number, text: string) {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[qIdx] = { ...copy[qIdx], question: text };
      return copy;
    });
  }

  function updateOption(qIdx: number, oIdx: number, text: string) {
    setQuestions((prev) => {
      const copy = [...prev];
      const opts = [...copy[qIdx].options];
      opts[oIdx] = { ...opts[oIdx], text };
      copy[qIdx] = { ...copy[qIdx], options: opts };
      return copy;
    });
  }

  function setCorrectOption(qIdx: number, oIdx: number) {
    setQuestions((prev) => {
      const copy = [...prev];
      const opts = copy[qIdx].options.map((o, i) => ({
        ...o,
        is_correct: i === oIdx,
      }));
      copy[qIdx] = { ...copy[qIdx], options: opts };
      return copy;
    });
  }

  // ── Validation ────────────────────────────────────────────────────────────

  function validate(): string | null {
    if (!title.trim()) return "Quiz title is required.";
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim())
        return `Question ${i + 1} is missing the question text.`;
      for (let j = 0; j < q.options.length; j++) {
        if (!q.options[j].text.trim())
          return `Question ${i + 1}, Option ${j + 1} is empty.`;
      }
      if (!q.options.some((o) => o.is_correct))
        return `Question ${i + 1} has no correct answer selected.`;
    }
    return null;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);

    const result = await createOrReplaceQuiz({
      courseId,
      title: title.trim(),
      description: description.trim() || undefined,
      passScore,
      questions,
    });

    if (!result.success) {
      setError(result.error ?? "Failed to save quiz.");
      setLoading(false);
      return;
    }

    setSuccess(true);
    setTimeout(() => {
      router.push(`/admin/courses`);
    }, 1200);
  }

  // ── Completion indicator ──────────────────────────────────────────────────

  function isQuestionComplete(q: QuizQuestionInput) {
    return (
      q.question.trim().length > 0 &&
      q.options.every((o) => o.text.trim().length > 0) &&
      q.options.some((o) => o.is_correct)
    );
  }

  const completedCount = questions.filter(isQuestionComplete).length;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      {/* Success banner */}
      {success && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="text-sm font-medium">Quiz saved successfully! Redirecting…</span>
        </div>
      )}

      {/* Quiz metadata */}
      <div className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-5 space-y-4">
        <h3 className="text-white font-semibold text-sm flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#6c63ff]" />
          Quiz Settings
        </h3>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400">Quiz Title *</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. React & Next.js Mastery — Final Assessment"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400">
            Description (shown to students)
          </label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief instructions about the quiz…"
            rows={2}
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-400 flex items-center justify-between">
            Passing Score
            <span className="text-[#6c63ff] font-bold text-sm">{passScore}%</span>
          </label>
          <input
            type="range"
            min={50}
            max={100}
            step={5}
            value={passScore}
            onChange={(e) => setPassScore(Number(e.target.value))}
            className="w-full accent-[#6c63ff]"
          />
          <p className="text-xs text-slate-500">
            Students must score ≥ {passScore}% to pass and unlock course completion.
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="rounded-xl border border-[#1e1e2e] bg-[#0d0d15] p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-white">Questions</span>
          <span className="text-xs text-slate-400">
            {completedCount}/{TOTAL_QUESTIONS} complete
          </span>
        </div>
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
          <div
            className="h-full rounded-full bg-[#6c63ff] transition-all duration-300"
            style={{ width: `${(completedCount / TOTAL_QUESTIONS) * 100}%` }}
          />
        </div>
        {/* Question dots */}
        <div className="flex gap-1.5 mt-3 flex-wrap">
          {questions.map((q, i) => {
            const done = isQuestionComplete(q);
            return (
              <button
                key={i}
                type="button"
                onClick={() => setExpandedIdx(expandedIdx === i ? -1 : i)}
                className={cn(
                  "w-7 h-7 rounded-lg text-xs font-bold border transition-all",
                  done
                    ? "bg-[#6c63ff]/20 text-[#a78bfa] border-[#6c63ff]/30"
                    : expandedIdx === i
                    ? "bg-white/10 text-white border-white/20"
                    : "bg-white/[0.03] text-slate-500 border-white/5 hover:border-white/20"
                )}
              >
                {done ? "✓" : i + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question accordion */}
      <div className="space-y-3">
        {questions.map((q, qIdx) => {
          const isOpen = expandedIdx === qIdx;
          const done = isQuestionComplete(q);

          return (
            <div
              key={qIdx}
              className={cn(
                "rounded-xl border transition-all",
                isOpen
                  ? "border-[#6c63ff]/40 bg-[#0d0d15]"
                  : "border-[#1e1e2e] bg-[#0a0a12]"
              )}
            >
              {/* Header row */}
              <button
                type="button"
                onClick={() => setExpandedIdx(isOpen ? -1 : qIdx)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left"
              >
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#6c63ff] shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                )}
                <span className="text-sm font-medium text-white flex-1 truncate">
                  {q.question.trim() || `Question ${qIdx + 1}`}
                </span>
                {isOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>

              {/* Expanded content */}
              {isOpen && (
                <div className="px-4 pb-4 space-y-4 border-t border-[#1e1e2e] pt-4">
                  {/* Question text */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-slate-400">
                      Question Text *
                    </label>
                    <Textarea
                      value={q.question}
                      onChange={(e) => updateQuestion(qIdx, e.target.value)}
                      placeholder="Type the question here…"
                      rows={2}
                    />
                  </div>

                  {/* Options */}
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-slate-400">
                      Options — click the circle to mark the correct answer
                    </label>
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        {/* Correct answer toggle */}
                        <button
                          type="button"
                          onClick={() => setCorrectOption(qIdx, oIdx)}
                          className={cn(
                            "shrink-0 w-7 h-7 rounded-full border flex items-center justify-center transition-all",
                            opt.is_correct
                              ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-400"
                              : "bg-white/[0.03] border-white/10 text-slate-600 hover:border-white/30"
                          )}
                          title={
                            opt.is_correct
                              ? "Correct answer"
                              : "Mark as correct"
                          }
                        >
                          {opt.is_correct ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <span className="text-[11px] font-bold">
                              {String.fromCharCode(65 + oIdx)}
                            </span>
                          )}
                        </button>

                        {/* Option text */}
                        <Input
                          value={opt.text}
                          onChange={(e) =>
                            updateOption(qIdx, oIdx, e.target.value)
                          }
                          placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                          className={cn(
                            "flex-1 transition-all",
                            opt.is_correct && "border-emerald-500/30 bg-emerald-500/5"
                          )}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Next question shortcut */}
                  {qIdx < TOTAL_QUESTIONS - 1 && (
                    <button
                      type="button"
                      onClick={() => setExpandedIdx(qIdx + 1)}
                      className="text-xs text-[#6c63ff] hover:text-[#a78bfa] transition-colors"
                    >
                      Next question →
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <Button
          type="submit"
          disabled={loading || success}
          className="flex items-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Saving Quiz…
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              {existingQuiz ? "Replace Quiz" : "Save Quiz"}
            </>
          )}
        </Button>
        <button
          type="button"
          onClick={() => router.push("/admin/courses")}
          className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 bg-white/[0.03] border border-[#2a2a3d] hover:text-white hover:border-[#6c63ff]/30 transition-all"
        >
          Cancel
        </button>
        {existingQuiz && (
          <span className="text-xs text-amber-400 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5" />
            Saving will replace the existing quiz and reset all student attempts.
          </span>
        )}
      </div>
    </form>
  );
}
