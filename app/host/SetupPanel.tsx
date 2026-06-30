"use client";

import { useState, useEffect, useRef } from "react";
import { Game, Question } from "@/lib/types";
import { QUESTION_SLOTS } from "@/lib/questions";

interface QuestionInput {
  position: number;
  segment: string;
  question_number: number | null;
  category: string;
  text: string;
  answer: string;
  choices: string[] | null;
  answer_description: string;
  image_path: string | null;
  answer_image_path: string | null;
}

function initQuestions(saved: Question[]): QuestionInput[] {
  const byPosition = new Map(saved.map((q) => [q.position, q]));
  return QUESTION_SLOTS.map((slot) => {
    const existing = byPosition.get(slot.position);
    return {
      position: slot.position,
      segment: slot.segment,
      question_number: slot.question_number,
      category: existing?.category ?? "",
      text: existing?.text ?? "",
      answer: existing?.answer ?? "",
      choices: existing?.choices ?? null,
      answer_description: existing?.answer_description ?? "",
      image_path: existing?.image_path ?? null,
      answer_image_path: existing?.answer_image_path ?? null,
    };
  });
}

function QuestionPreviewModal({
  question,
  onClose,
}: {
  question: QuestionInput;
  onClose: () => void;
}) {
  const [answerRevealed, setAnswerRevealed] = useState(false);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-8 py-4 border-b border-neutral-800 shrink-0">
        <div className="flex items-center gap-4">
          <span className="text-xs font-mono text-neutral-500 uppercase tracking-widest">
            Preview
          </span>
          {question.category && (
            <span className="text-sm text-yellow-400 font-semibold uppercase tracking-wide">
              {question.category}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {question.answer_image_path || question.answer ? (
            <button
              onClick={() => setAnswerRevealed((r) => !r)}
              className="rounded-lg border border-neutral-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 transition-colors"
            >
              {answerRevealed ? "Hide Answer" : "Reveal Answer"}
            </button>
          ) : null}
          <button
            onClick={onClose}
            className="text-neutral-400 hover:text-white transition-colors text-sm"
          >
            ✕ Close
          </button>
        </div>
      </div>

      {/* Question area */}
      <div className="flex-1 flex flex-col items-center justify-center px-16 py-12 gap-10 overflow-auto">
        {question.text ? (
          <p className="text-5xl font-semibold leading-snug text-center max-w-5xl text-white">
            {question.text}
          </p>
        ) : (
          <p className="text-3xl text-neutral-600">No question text yet</p>
        )}

        {question.image_path && (
          <div className="w-full max-w-3xl h-72 relative rounded-xl overflow-hidden shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/api/images/${question.image_path}`} aria-hidden alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-70" />
            <div className="absolute inset-0 bg-black/40" />
            <div className="relative z-10 w-full h-full flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/images/${question.image_path}`} alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
        )}

        {question.choices && question.choices.some((c) => c.trim()) && (
          <div className="w-full max-w-4xl grid grid-cols-2 gap-4">
            {question.choices.map((choice, i) => (
              <div
                key={i}
                className="flex items-center gap-4 rounded-xl border border-neutral-700 bg-neutral-900 px-6 py-4"
              >
                <span className="text-2xl font-bold text-yellow-400 shrink-0 w-8">
                  {String.fromCharCode(65 + i)}.
                </span>
                <span className="text-2xl font-medium text-white leading-snug">
                  {choice || <span className="text-neutral-600 italic">Empty</span>}
                </span>
              </div>
            ))}
          </div>
        )}

        {answerRevealed && (
          <>
            {question.answer && (
              <div className="w-full max-w-3xl border-t border-neutral-700 pt-8">
                <p className="text-xs font-mono text-neutral-500 uppercase tracking-widest mb-3 text-center">
                  Answer
                </p>
                <p className="text-3xl font-semibold text-center text-green-400">
                  {question.answer}
                </p>
              </div>
            )}
            {question.answer_image_path && (
              <div className="w-full max-w-3xl h-72 relative rounded-xl overflow-hidden shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/images/${question.answer_image_path}`} aria-hidden alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-70" />
                <div className="absolute inset-0 bg-black/40" />
                <div className="relative z-10 w-full h-full flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/images/${question.answer_image_path}`} alt="" className="max-h-full max-w-full object-contain" />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function ImageUploadSlot({
  label,
  imagePath,
  onUpload,
  onRemove,
}: {
  label: string;
  imagePath: string | null;
  onUpload: (file: File) => Promise<void>;
  onRemove: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setUploading(true);
    setError(null);
    try {
      await onUpload(file);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const accept = "image/jpeg,image/png,image/gif,image/webp";

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept={accept}
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0];
        if (f) handleFile(f);
      }}
    />
  );

  if (imagePath) {
    return (
      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-3">
          <div
            className={`h-20 w-32 shrink-0 flex items-center justify-center bg-neutral-100 dark:bg-neutral-700 rounded overflow-hidden transition-opacity ${uploading ? "opacity-40" : ""}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/images/${imagePath}`}
              alt=""
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-neutral-500">{label}</span>
            {uploading ? (
              <span className="text-xs text-neutral-400 flex items-center gap-1">
                <svg
                  className="w-3 h-3 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                  />
                </svg>
                Uploading…
              </span>
            ) : (
              <label className="cursor-pointer text-xs text-neutral-500 hover:text-black underline transition-colors">
                Replace{fileInput}
              </label>
            )}
            <button
              type="button"
              onClick={onRemove}
              disabled={uploading}
              className="text-xs text-red-500 hover:text-red-700 underline text-left transition-colors disabled:opacity-40"
            >
              Remove
            </button>
          </div>
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {uploading ? (
        <span className="text-xs text-neutral-400 inline-flex items-center gap-1.5">
          <svg
            className="w-3 h-3 animate-spin shrink-0"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          Uploading…{fileInput}
        </span>
      ) : (
        <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-600 transition-colors">
          <svg
            className="w-3.5 h-3.5 shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
          Add {label.toLowerCase()}
          {fileInput}
        </label>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  );
}

interface Props {
  game: Game;
  onExit: () => void;
  onGameStart: (game: Game) => void;
  onBackToGame?: () => void;
}

export default function SetupPanel({ game, onExit, onGameStart, onBackToGame }: Props) {
  const [gameName, setGameName] = useState(game.name);
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(game.name);
  const [previewQuestion, setPreviewQuestion] = useState<QuestionInput | null>(
    null,
  );
  const [timerRegular, setTimerRegular] = useState<string>(
    game.timer_regular != null ? String(game.timer_regular) : "",
  );
  const [timerExtended, setTimerExtended] = useState<string>(
    game.timer_extended != null ? String(game.timer_extended) : "",
  );
  const [questions, setQuestions] = useState<QuestionInput[]>(() =>
    initQuestions([]),
  );
  const [questionsDirty, setQuestionsDirty] = useState(false);
  const [questionsSaving, setQuestionsSaving] = useState(false);
  const [questionsSaved, setQuestionsSaved] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  async function saveName() {
    const trimmed = nameInput.trim();
    if (!trimmed || trimmed === gameName) {
      setNameInput(gameName);
      setEditingName(false);
      return;
    }
    await fetch(`/api/games/${game.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    setGameName(trimmed);
    setEditingName(false);
  }

  async function saveTimerField(
    field: "timer_regular" | "timer_extended",
    value: string,
  ) {
    const parsed = value.trim() === "" ? null : parseInt(value, 10);
    await fetch(`/api/games/${game.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: parsed }),
    });
  }

  function resizeAllTextareas() {
    setTimeout(() => {
      document
        .querySelectorAll<HTMLTextAreaElement>("textarea")
        .forEach((t) => {
          t.style.height = "auto";
          t.style.height = `${t.scrollHeight}px`;
        });
    }, 0);
  }

  useEffect(() => {
    fetch(`/api/games/${game.id}/questions`)
      .then((r) => r.json())
      .then((d) => {
        if (d.questions.length > 0) {
          setQuestions(initQuestions(d.questions));
          setQuestionsSaved(true);
          resizeAllTextareas();
        }
      });
  }, [game.id]);

  function updateQuestion(
    position: number,
    field: "category" | "text" | "answer" | "answer_description",
    value: string,
  ) {
    setQuestions((prev) =>
      prev.map((q) => (q.position === position ? { ...q, [field]: value } : q)),
    );
    setQuestionsDirty(true);
    setQuestionsSaved(false);
  }

  function toggleMultipleChoice(position: number, enabled: boolean) {
    setQuestions((prev) =>
      prev.map((q) =>
        q.position === position
          ? { ...q, choices: enabled ? ["", "", "", ""] : null }
          : q,
      ),
    );
    setQuestionsDirty(true);
    setQuestionsSaved(false);
  }

  function updateChoice(position: number, index: number, value: string) {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.position !== position || !q.choices) return q;
        const next = [...q.choices];
        next[index] = value;
        return { ...q, choices: next };
      }),
    );
    setQuestionsDirty(true);
    setQuestionsSaved(false);
  }

  async function saveQuestions() {
    setQuestionsSaving(true);
    try {
      const res = await fetch(`/api/games/${game.id}/questions`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions }),
      });
      if (res.ok) {
        setQuestionsDirty(false);
        setQuestionsSaved(true);
      }
    } finally {
      setQuestionsSaving(false);
    }
  }

  async function launchGame() {
    setStartError(null);

    const allFilled = questions.every(
      (q) => q.category.trim() && q.text.trim() && q.answer.trim(),
    );
    if (!allFilled) {
      setStartError(
        "All 20 questions must have a category, question text, and answer.",
      );
      return;
    }

    setStarting(true);
    try {
      if (questionsDirty) {
        const saveRes = await fetch(`/api/games/${game.id}/questions`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questions }),
        });
        if (!saveRes.ok) {
          const d = await saveRes.json();
          setStartError(d.error ?? "Failed to save questions");
          return;
        }
      }

      const res = await fetch(`/api/games/${game.id}/start`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setStartError(data.error ?? "Failed to launch game");
        return;
      }
      onGameStart({ ...game, status: "active" });
    } finally {
      setStarting(false);
    }
  }

  async function uploadImage(position: number, file: File) {
    // Ensure question rows exist before uploading
    if (questionsDirty || !questionsSaved) {
      await saveQuestions();
    }
    const formData = new FormData();
    formData.append("image", file);
    const res = await fetch(
      `/api/games/${game.id}/questions/${position}/image`,
      {
        method: "POST",
        body: formData,
      },
    );
    const data = await res.json().catch(() => {
      throw new Error(
        "Server error — please restart the dev server and try again",
      );
    });
    if (!res.ok) throw new Error(data.error ?? "Upload failed");
    setQuestions((prev) =>
      prev.map((q) =>
        q.position === position ? { ...q, image_path: data.image_path } : q,
      ),
    );
  }

  async function removeImage(position: number) {
    await fetch(`/api/games/${game.id}/questions/${position}/image`, {
      method: "DELETE",
    });
    setQuestions((prev) =>
      prev.map((q) =>
        q.position === position ? { ...q, image_path: null } : q,
      ),
    );
  }

  async function uploadAnswerImage(position: number, file: File) {
    if (questionsDirty || !questionsSaved) {
      await saveQuestions();
    }
    const formData = new FormData();
    formData.append("image", file);
    const res = await fetch(
      `/api/games/${game.id}/questions/${position}/answer-image`,
      {
        method: "POST",
        body: formData,
      },
    );
    const data = await res.json().catch(() => {
      throw new Error(
        "Server error — please restart the dev server and try again",
      );
    });
    if (!res.ok) throw new Error(data.error ?? "Upload failed");
    setQuestions((prev) =>
      prev.map((q) =>
        q.position === position
          ? { ...q, answer_image_path: data.answer_image_path }
          : q,
      ),
    );
  }

  async function removeAnswerImage(position: number) {
    await fetch(`/api/games/${game.id}/questions/${position}/answer-image`, {
      method: "DELETE",
    });
    setQuestions((prev) =>
      prev.map((q) =>
        q.position === position ? { ...q, answer_image_path: null } : q,
      ),
    );
  }

  const questionsFilledCount = questions.filter(
    (q) => q.category.trim() && q.text.trim() && q.answer.trim(),
  ).length;

  const sections = QUESTION_SLOTS.reduce<
    { sectionLabel: string; wagerHint: string; slots: typeof QUESTION_SLOTS }[]
  >((acc, slot) => {
    const last = acc[acc.length - 1];
    if (last && last.sectionLabel === slot.sectionLabel) {
      last.slots.push(slot);
    } else {
      acc.push({
        sectionLabel: slot.sectionLabel,
        wagerHint: slot.wagerHint,
        slots: [slot],
      });
    }
    return acc;
  }, []);

  return (
    <>
      {previewQuestion && (
        <QuestionPreviewModal
          question={previewQuestion}
          onClose={() => setPreviewQuestion(null)}
        />
      )}
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={onExit}
              className="text-sm text-neutral-500 hover:text-black transition-colors"
            >
              ← Home
            </button>
            <div>
              {editingName ? (
                <input
                  autoFocus
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveName();
                    if (e.key === "Escape") {
                      setNameInput(gameName);
                      setEditingName(false);
                    }
                  }}
                  className="text-xl font-bold border-b border-black bg-transparent focus:outline-none w-64"
                />
              ) : (
                <h1
                  className="text-xl font-bold cursor-pointer hover:text-neutral-600 transition-colors"
                  title="Click to rename"
                  onClick={() => {
                    setNameInput(gameName);
                    setEditingName(true);
                  }}
                >
                  {gameName}
                </h1>
              )}
              <p className="text-xs text-neutral-500 mt-0.5">
                {onBackToGame ? "Edit Questions" : "Setup"} · {questionsFilledCount}/20 complete
                {questionsDirty
                  ? " · unsaved"
                  : questionsSaved
                    ? " · saved"
                    : ""}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {startError && (
              <p className="text-sm text-red-600 max-w-xs text-right">
                {startError}
              </p>
            )}
            <button
              onClick={saveQuestions}
              disabled={!questionsDirty || questionsSaving}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-neutral-50 transition-colors"
            >
              {questionsSaving ? "Saving…" : "Save"}
            </button>
            {onBackToGame ? (
              <button
                onClick={async () => {
                  if (questionsDirty) await saveQuestions();
                  onBackToGame();
                }}
                disabled={questionsSaving}
                className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
              >
                {questionsSaving ? "Saving…" : "Back to Game"}
              </button>
            ) : (
              <button
                onClick={launchGame}
                disabled={starting || questionsFilledCount < 20}
                title={
                  questionsFilledCount < 20
                    ? "Complete all 20 questions before launching"
                    : undefined
                }
                className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
              >
                {starting ? "Launching…" : "Launch Game"}
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-2xl">
            <p className="text-sm text-neutral-500 mb-6">
              Enter a category, question, and answer for each of the 20
              questions. Teams are registered after the rules wizard when you
              launch. You can save and come back any time.
            </p>

            {/* Timer configuration */}
            <div className="mb-8 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-4">
              <h2 className="text-sm font-semibold mb-3">Timer Settings</h2>
              <div className="flex gap-6 flex-wrap">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-neutral-500">
                    Regular question timer (seconds)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={timerRegular}
                    onChange={(e) => setTimerRegular(e.target.value)}
                    onBlur={() => saveTimerField("timer_regular", timerRegular)}
                    placeholder="e.g. 60"
                    className="w-28 rounded border border-neutral-200 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-neutral-500">
                    Halftime &amp; Final timer (seconds)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={timerExtended}
                    onChange={(e) => setTimerExtended(e.target.value)}
                    onBlur={() =>
                      saveTimerField("timer_extended", timerExtended)
                    }
                    placeholder="e.g. 120"
                    className="w-28 rounded border border-neutral-200 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-700 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>
              </div>
              <p className="text-xs text-neutral-400 mt-2">
                Saved automatically when you leave each field.
              </p>
            </div>

            <div className="flex flex-col gap-10">
              {sections.map((section) => (
                <div key={section.sectionLabel}>
                  <div className="flex items-baseline gap-3 mb-4">
                    <h2 className="text-base font-semibold">
                      {section.sectionLabel}
                    </h2>
                    <span className="text-xs text-neutral-400">
                      {section.wagerHint}
                    </span>
                  </div>
                  <div className="flex flex-col gap-4">
                    {section.slots.map((slot) => {
                      const q = questions.find(
                        (q) => q.position === slot.position,
                      )!;
                      return (
                        <div
                          key={slot.position}
                          className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-4"
                        >
                          <div className="flex items-center justify-between mb-3">
                            {slot.question_number ? (
                              <p className="text-xs font-medium text-neutral-400">
                                Question {slot.question_number}
                              </p>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => setPreviewQuestion(q)}
                              className="text-xs text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
                            >
                              Preview
                            </button>
                          </div>
                          <div className="flex flex-col gap-2">
                            <input
                              type="text"
                              value={q.category}
                              onChange={(e) =>
                                updateQuestion(
                                  slot.position,
                                  "category",
                                  e.target.value,
                                )
                              }
                              placeholder="Category"
                              className="w-full rounded border border-neutral-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                            />
                            <textarea
                              value={q.text}
                              onChange={(e) =>
                                updateQuestion(
                                  slot.position,
                                  "text",
                                  e.target.value,
                                )
                              }
                              onInput={(e) => {
                                const t = e.currentTarget;
                                t.style.height = "auto";
                                t.style.height = `${t.scrollHeight}px`;
                              }}
                              placeholder="Question"
                              rows={4}
                              className="w-full rounded border border-neutral-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black resize-none overflow-y-scroll"
                            />
                            <ImageUploadSlot
                              label="Question image"
                              imagePath={q.image_path}
                              onUpload={(f) => uploadImage(slot.position, f)}
                              onRemove={() => removeImage(slot.position)}
                            />
                            {/* Multiple choice toggle */}
                            <label className="flex items-center gap-2 cursor-pointer select-none mt-1">
                              <input
                                type="checkbox"
                                checked={q.choices !== null}
                                onChange={(e) =>
                                  toggleMultipleChoice(slot.position, e.target.checked)
                                }
                                className="w-3.5 h-3.5 rounded accent-black"
                              />
                              <span className="text-xs text-neutral-500">Multiple choice</span>
                            </label>
                            {q.choices !== null && (
                              <div className="grid grid-cols-2 gap-2 mt-1">
                                {q.choices.map((choice, i) => (
                                  <div key={i} className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-neutral-400 w-4 shrink-0">
                                      {String.fromCharCode(65 + i)}.
                                    </span>
                                    <input
                                      type="text"
                                      value={choice}
                                      onChange={(e) =>
                                        updateChoice(slot.position, i, e.target.value)
                                      }
                                      placeholder={`Choice ${String.fromCharCode(65 + i)}`}
                                      className="flex-1 rounded border border-neutral-200 dark:border-neutral-600 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                                    />
                                  </div>
                                ))}
                              </div>
                            )}
                            <input
                              type="text"
                              value={q.answer}
                              onChange={(e) =>
                                updateQuestion(
                                  slot.position,
                                  "answer",
                                  e.target.value,
                                )
                              }
                              placeholder="Answer"
                              className="w-full rounded border border-neutral-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                            />
                            <ImageUploadSlot
                              label="Answer image"
                              imagePath={q.answer_image_path}
                              onUpload={(f) =>
                                uploadAnswerImage(slot.position, f)
                              }
                              onRemove={() => removeAnswerImage(slot.position)}
                            />
                            <textarea
                              value={q.answer_description}
                              onChange={(e) =>
                                updateQuestion(
                                  slot.position,
                                  "answer_description",
                                  e.target.value,
                                )
                              }
                              onInput={(e) => {
                                const t = e.currentTarget;
                                t.style.height = "auto";
                                t.style.height = `${t.scrollHeight}px`;
                              }}
                              placeholder="Host notes (shown only to host during gameplay)"
                              rows={2}
                              className="w-full rounded border border-neutral-200 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-700 px-3 py-1.5 text-xs text-neutral-500 focus:outline-none focus:ring-2 focus:ring-black resize-none overflow-hidden italic"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
