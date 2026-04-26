"use client";

import React, { useState } from "react";
import {
  createOrReplaceLessonQuiz,
  type LessonQuizQuestion,
} from "@/lib/actions/lessonQuiz";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  Plus,
  Trash2,
  CheckCircle,
  ClipboardList,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Save,
  RefreshCw,
} from "lucide-react";

// ── Types ─────────────────────────────────────────────────────

interface OptionDraft {
  text: string;
  is_correct: boolean;
}

interface QuestionDraft {
  question_text: string;
  options: OptionDraft[];
  explanation: string;
}

interface ExistingQuiz {
  id: string;
  title: string;
  description?: string;
  pass_score: number;
  questions: Array<{
    id: string;
    question_text: string;
    options: OptionDraft[];
    explanation?: string;
    order_index: number;
  }>;
}

interface LessonMCQEditorProps {
  lessonId: string;
  courseId: string;
  lessonTitle: string;
  existingQuiz?: ExistingQuiz | null;
  onSaved?: () => void;
}

// ── Defaults ──────────────────────────────────────────────────

function blankQuestion(): QuestionDraft {
  return {
    question_text: "",
    options: [
      { text: "", is_correct: true },
      { text: "", is_correct: false },
      { text: "", is_correct: false },
      { text: "", is_correct: false },
    ],
    explanation: "",
  };
}

function fromExisting(q: ExistingQuiz["questions"][0]): QuestionDraft {
  return {
    question_text: q.question_text,
    options: q.options.map((o) => ({ text: o.text, is_correct: o.is_correct })),
    explanation: q.explanation ?? "",
  };
}

// ─────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────

export function LessonMCQEditor({
  lessonId,
  courseId,
  lessonTitle,
  existingQuiz,
  onSaved,
}: LessonMCQEditorProps) {
  const [quizTitle, setQuizTitle] = useState(existingQuiz?.title ?? `${lessonTitle} — Quiz`);
  const [description, setDescription] = useState(existingQuiz?.description ?? "");
  const [passScore, setPassScore] = useState(existingQuiz?.pass_score ?? 80);
  const [questions, setQuestions] = useState<QuestionDraft[]>(
    existingQuiz?.questions?.length
      ? existingQuiz.questions.map(fromExisting)
      : [blankQuestion()]
  );
  const [expandedIdx, setExpandedIdx] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // ── Question helpers ────────────────────────────────────────

  function addQuestion() {
    setQuestions((prev) => [...prev, blankQuestion()]);
    setExpandedIdx(questions.length);
  }

  function removeQuestion(idx: number) {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
    setExpandedIdx(Math.max(0, expandedIdx - 1));
  }

  function patchQuestion(idx: number, patch: Partial<QuestionDraft>) {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, ...patch } : q))
    );
  }

  function patchOption(qIdx: number, oIdx: number, text: string) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: q.options.map((o, j) =>
                j === oIdx ? { ...o, text } : o
              ),
            }
          : q
      )
    );
  }

  function setCorrect(qIdx: number, oIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: q.options.map((o, j) => ({
                ...o,
                is_correct: j === oIdx,
              })),
            }
          : q
      )
    );
  }

  function addOption(qIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? { ...q, options: [...q.options, { text: "", is_correct: false }] }
          : q
      )
    );
  }

  function removeOption(qIdx: number, oIdx: number) {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: q.options.filter((_, j) => j !== oIdx).map((o, j) =>
                q.options[oIdx]?.is_correct && j === 0 ? { ...o, is_correct: true } : o
              ),
            }
          : q
      )
    );
  }

  // ── Validation ──────────────────────────────────────────────

  function validate(): string | null {
    if (!quizTitle.trim()) return "Quiz title is required.";
    if (questions.length === 0) return "At least 1 question is required.";
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question_text.trim()) return `Question ${i + 1}: question text is required.`;
      if (q.options.length < 2) return `Question ${i + 1}: at least 2 options are required.`;
      for (let j = 0; j < q.options.length; j++) {
        if (!q.options[j].text.trim()) return `Question ${i + 1}, Option ${j + 1}: option text is required.`;
      }
      const correctCount = q.options.filter((o) => o.is_correct).length;
      if (correctCount !== 1) return `Question ${i + 1}: exactly one correct answer must be selected.`;
    }
    return null;
  }

  // ── Save ────────────────────────────────────────────────────

  async function handleSave() {
    const validationError = validate();
    if (validationError) { setError(validationError); return; }

    setSaving(true);
    setError(null);
    setSaved(false);

    const mapped: LessonQuizQuestion[] = questions.map((q, i) => ({
      question_text: q.question_text.trim(),
      options: q.options.map((o) => ({ text: o.text.trim(), is_correct: o.is_correct })),
      explanation: q.explanation.trim() || undefined,
      order_index: i,
    }));

    const result = await createOrReplaceLessonQuiz({
      lessonId,
      courseId,
      title: quizTitle.trim(),
      description: description.trim() || undefined,
      passScore,
      questions: mapped,
    });

    setSaving(false);

    if (!result.success) {
      setError(result.error ?? "Failed to save quiz.");
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
      onSaved?.();
    }
  }

  // ── Progress dots ────────────────────────────────────────────

  function isQuestionComplete(q: QuestionDraft) {
    return (
      q.question_text.trim().length > 0 &&
      q.options.every((o) => o.text.trim().length > 0) &&
      q.options.filter((o) => o.is_correct).length === 1
    );
  }

  const optionLetters = ["A", "B", "C", "D", "E"];

  // ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 rounded-xl bg-[#6c63ff]/5 border border-[#6c63ff]/20">
        <ClipboardList className="w-5 h-5 text-[#6c63ff] shrink-0" />
        <div className="flex-1">
          <p className="text-white text-sm font-semibold">MCQ Quiz Editor</p>
          <p className="text-slate-400 text-xs mt-0.5">
            {existingQuiz ? "Saving will replace the existing quiz and all student attempts." : "Create a multiple-choice quiz for this lesson."}
          </p>
        </div>
        {existingQuiz && (
          <span className="text-[10px] bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2 py-0.5 rounded-full">
            Editing existing quiz
          </span>
        )}
      </div>

      {/* Quiz meta */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400 font-medium">Quiz Title</label>
          <Input
            value={quizTitle}
            onChange={(e) => setQuizTitle(e.target.value)}
            placeholder="e.g., Module 3 Assessment"
            className="h-8 text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-slate-400 font-medium">Pass Score (%)</label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={50}
              max={100}
              step={5}
              value={passScore}
              onChange={(e) => setPassScore(Number(e.target.value))}
              className="flex-1 h-1.5 accent-[#6c63ff]"
            />
            <span className="text-white text-sm font-bold w-10 text-right">{passScore}%</span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-slate-400 font-medium">Description (optional)</label>
        <Textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Instructions or context shown before the quiz starts…"
          rows={2}
          className="text-xs resize-none"
        />
      </div>

      {/* Progress tracker */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-xs text-slate-500 mr-1">Questions:</span>
        {questions.map((q, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setExpandedIdx(i)}
            className={cn(
              "w-6 h-6 rounded-full text-[10px] font-bold transition-all",
              expandedIdx === i
                ? "bg-[#6c63ff] text-white"
                : isQuestionComplete(q)
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                  : "bg-white/5 text-slate-500 border border-white/10"
            )}
          >
            {i + 1}
          </button>
        ))}
        <button
          type="button"
          onClick={addQuestion}
          className="w-6 h-6 rounded-full bg-white/5 text-slate-400 border border-white/10 flex items-center justify-center hover:bg-[#6c63ff]/10 hover:text-[#6c63ff] hover:border-[#6c63ff]/30 transition-all"
        >
          <Plus className="w-3 h-3" />
        </button>
      </div>

      {/* Questions */}
      <div className="space-y-3">
        {questions.map((q, qIdx) => {
          const isOpen = expandedIdx === qIdx;
          const isComplete = isQuestionComplete(q);

          return (
            <div
              key={qIdx}
              className={cn(
                "glass-card overflow-hidden border transition-all",
                isOpen ? "border-[#6c63ff]/40" : isComplete ? "border-emerald-500/20" : "border-white/[0.05]"
              )}
            >
              {/* Question header */}
              <div
                className="flex items-center gap-3 p-3.5 cursor-pointer hover:bg-white/[0.02] transition-colors"
                onClick={() => setExpandedIdx(isOpen ? -1 : qIdx)}
              >
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0",
                  isComplete ? "bg-emerald-500/15 text-emerald-400" : "bg-white/5 text-slate-500"
                )}>
                  {isComplete ? <CheckCircle className="w-3.5 h-3.5" /> : qIdx + 1}
                </div>
                <span className="flex-1 text-white text-sm truncate">
                  {q.question_text.trim() || <span className="text-slate-500 italic">Question {qIdx + 1}</span>}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeQuestion(qIdx); }}
                      className="p-1 text-slate-600 hover:text-red-400 transition-colors rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {isOpen
                    ? <ChevronUp className="w-4 h-4 text-slate-400" />
                    : <ChevronDown className="w-4 h-4 text-slate-400" />
                  }
                </div>
              </div>

              {/* Question body */}
              {isOpen && (
                <div className="px-4 pb-4 pt-2 border-t border-white/[0.06] space-y-4">
                  {/* Question text */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-medium">Question Text</label>
                    <Textarea
                      value={q.question_text}
                      onChange={(e) => patchQuestion(qIdx, { question_text: e.target.value })}
                      placeholder="Write your question here…"
                      rows={2}
                      className="text-sm resize-none"
                      autoFocus
                    />
                  </div>

                  {/* Options */}
                  <div className="space-y-2">
                    <label className="text-xs text-slate-400 font-medium">
                      Answer Options — click the circle to mark the correct answer
                    </label>
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2.5">
                        {/* Correct radio */}
                        <button
                          type="button"
                          onClick={() => setCorrect(qIdx, oIdx)}
                          className={cn(
                            "w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all",
                            opt.is_correct
                              ? "border-emerald-500 bg-emerald-500/20"
                              : "border-white/20 hover:border-white/40"
                          )}
                        >
                          {opt.is_correct && (
                            <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                          )}
                        </button>

                        {/* Letter badge */}
                        <span className={cn(
                          "w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold shrink-0",
                          opt.is_correct ? "bg-emerald-500/20 text-emerald-400" : "bg-white/5 text-slate-500"
                        )}>
                          {optionLetters[oIdx] ?? String(oIdx + 1)}
                        </span>

                        {/* Text input */}
                        <Input
                          value={opt.text}
                          onChange={(e) => patchOption(qIdx, oIdx, e.target.value)}
                          placeholder={`Option ${optionLetters[oIdx] ?? oIdx + 1}`}
                          className="flex-1 h-8 text-xs"
                        />

                        {/* Remove option */}
                        {q.options.length > 2 && (
                          <button
                            type="button"
                            onClick={() => removeOption(qIdx, oIdx)}
                            className="p-1 text-slate-600 hover:text-red-400 transition-colors rounded shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}

                    {/* Add option */}
                    {q.options.length < 5 && (
                      <button
                        type="button"
                        onClick={() => addOption(qIdx)}
                        className="text-xs text-slate-500 hover:text-[#6c63ff] flex items-center gap-1.5 transition-colors ml-8"
                      >
                        <Plus className="w-3 h-3" /> Add option
                      </button>
                    )}
                  </div>

                  {/* Explanation */}
                  <div className="space-y-1.5">
                    <label className="text-xs text-slate-400 font-medium">
                      Explanation (shown after answering — optional)
                    </label>
                    <Textarea
                      value={q.explanation}
                      onChange={(e) => patchQuestion(qIdx, { explanation: e.target.value })}
                      placeholder="Explain why the correct answer is correct…"
                      rows={2}
                      className="text-xs resize-none"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add question button */}
      <button
        type="button"
        onClick={addQuestion}
        className="w-full py-3 rounded-xl border border-dashed border-white/10 text-slate-500 hover:border-[#6c63ff]/40 hover:text-[#6c63ff] flex items-center justify-center gap-2 text-xs transition-all"
      >
        <Plus className="w-3.5 h-3.5" /> Add Question
      </button>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/5 border border-red-500/20">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <p className="text-red-400 text-xs">{error}</p>
        </div>
      )}

      {/* Save */}
      <div className="flex items-center gap-3">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="gap-1.5"
        >
          {saving ? (
            <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</>
          ) : saved ? (
            <><CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> Saved!</>
          ) : existingQuiz ? (
            <><RefreshCw className="w-3.5 h-3.5" /> Replace Quiz</>
          ) : (
            <><Save className="w-3.5 h-3.5" /> Save Quiz</>
          )}
        </Button>
        <span className="text-xs text-slate-500">
          {questions.length} question{questions.length !== 1 ? "s" : ""} · Pass at {passScore}%
        </span>
      </div>
    </div>
  );
}
