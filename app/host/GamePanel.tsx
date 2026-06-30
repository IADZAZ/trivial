"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Game } from "@/lib/types";
import { getValidWagers, finalWagerCap } from "@/lib/scoring";

// ─── API response types ────────────────────────────────────────────────────────

interface TeamWithScore {
  id: number;
  name: string;
  players?: string | null;
  score: number;
}

interface ActiveQuestion {
  id: number;
  segment: string;
  category: string;
  text: string;
  answer: string;
  answer_description: string;
  question_number: number | null;
  image_path: string | null;
  answer_image_path: string | null;
}

interface RoundQuestion {
  id: number;
  position: number;
  question_number: number;
  category: string;
  status: "past" | "current" | "upcoming";
}

interface GameState {
  game: Game;
  teams: TeamWithScore[];
  activeQuestion: ActiveQuestion | null;
  roundQuestions: RoundQuestion[] | null;
  scoredTeams: number[];
  wizardSteps: 4;
  usedWagersPerTeam: Record<number, number[]> | null;
  tiebreaker: { question: string | null; tiedTeamIds: number[] } | null;
}

// ─── Per-team entry state ──────────────────────────────────────────────────────

interface TeamEntry {
  wager: number | null;
  points: number;
  submitting: boolean;
  error: string | null;
}

const DEFAULT_ENTRY: TeamEntry = {
  wager: null,
  points: 0,
  submitting: false,
  error: null,
};

const WIZARD_STEP_LABELS = [
  "Welcome & Round Structure",
  "Wagering Rules",
  "Halftime & Special Rounds",
  "Final Question & Tiebreaker",
];

// ─── Component ─────────────────────────────────────────────────────────────────

export default function GamePanel({
  game: initialGame,
  onExit,
  onEditSetup,
}: {
  game: Game;
  onExit: () => void;
  onEditSetup?: () => void;
}) {
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [reverting, setReverting] = useState(false);
  const [revealingImage, setRevealingImage] = useState(false);
  const [timerBusy, setTimerBusy] = useState(false);
  const [hostTimeLeft, setHostTimeLeft] = useState<number | null>(null);
  const [restartConfirming, setRestartConfirming] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [teamEntries, setTeamEntries] = useState<Record<number, TeamEntry>>({});
  const [editingTeams, setEditingTeams] = useState<Set<number>>(new Set());

  // Team registration state
  const [teamNameInput, setTeamNameInput] = useState("");
  const [teamPlayersInput, setTeamPlayersInput] = useState("");
  const [teamAddError, setTeamAddError] = useState<string | null>(null);
  const [teamAdding, setTeamAdding] = useState(false);

  // Tiebreaker state
  const [tbQuestion, setTbQuestion] = useState("");
  const [tbGuesses, setTbGuesses] = useState<Record<number, string>>({});
  const [tbCorrectAnswer, setTbCorrectAnswer] = useState("");
  const [tbSettingQuestion, setTbSettingQuestion] = useState(false);
  const [tbResolving, setTbResolving] = useState(false);
  const [tbError, setTbError] = useState<string | null>(null);

  // Track active_question_id to know when to reset entries
  const prevQuestionIdRef = useRef<number | null | undefined>(undefined);

  const fetchState = useCallback(async () => {
    const res = await fetch(`/api/games/${initialGame.id}/state`);
    const data = (await res.json()) as GameState;
    setGameState((prev) => {
      const prevQId = prev?.game.active_question_id ?? null;
      const nextQId = data.game.active_question_id ?? null;
      // Only clear entries when the active question changes
      if (prevQId !== nextQId || prevQuestionIdRef.current === undefined) {
        setTeamEntries({});
        setEditingTeams(new Set());
        prevQuestionIdRef.current = nextQId;
      }
      return data;
    });
  }, [initialGame.id]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  // ── Helpers ──────────────────────────────────────────────────────────────────

  function getEntry(teamId: number): TeamEntry {
    return teamEntries[teamId] ?? DEFAULT_ENTRY;
  }

  function updateEntry(teamId: number, updates: Partial<TeamEntry>) {
    setTeamEntries((prev) => ({
      ...prev,
      [teamId]: { ...(prev[teamId] ?? DEFAULT_ENTRY), ...updates },
    }));
  }

  async function advance() {
    setAdvancing(true);
    try {
      const res = await fetch(`/api/games/${initialGame.id}/advance`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        alert(data.error ?? "Failed to advance");
        return;
      }
      await fetchState();
    } finally {
      setAdvancing(false);
    }
  }

  async function revert() {
    setReverting(true);
    try {
      await fetch(`/api/games/${initialGame.id}/revert`, { method: "POST" });
      await fetchState();
    } finally {
      setReverting(false);
    }
  }

  async function toggleImageReveal() {
    setRevealingImage(true);
    try {
      await fetch(`/api/games/${initialGame.id}/reveal-image`, {
        method: "POST",
      });
      await fetchState();
    } finally {
      setRevealingImage(false);
    }
  }

  // Host-side timer countdown (mirrors display screen, purely local)
  useEffect(() => {
    const expiresAt = gameState?.game.timer_expires_at ?? null;
    if (!expiresAt) {
      setHostTimeLeft(null);
      return;
    }
    const expiresMs = new Date(expiresAt).getTime();
    function tick() {
      setHostTimeLeft(Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000)));
    }
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [gameState?.game.timer_expires_at]);

  async function startTimer() {
    setTimerBusy(true);
    try {
      const res = await fetch(`/api/games/${initialGame.id}/start-timer`, {
        method: "POST",
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        alert(d.error ?? "Failed to start timer");
        return;
      }
      await fetchState();
    } finally {
      setTimerBusy(false);
    }
  }

  async function stopTimer() {
    setTimerBusy(true);
    try {
      await fetch(`/api/games/${initialGame.id}/stop-timer`, {
        method: "POST",
      });
      await fetchState();
    } finally {
      setTimerBusy(false);
    }
  }

  async function revealNext() {
    setRevealing(true);
    try {
      await fetch(`/api/games/${initialGame.id}/reveal-next`, {
        method: "POST",
      });
      await fetchState();
    } finally {
      setRevealing(false);
    }
  }

  async function restart(keepTeams: boolean) {
    setRestarting(true);
    try {
      await fetch(`/api/games/${initialGame.id}/restart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keepTeams }),
      });
      setRestartConfirming(false);
      await fetchState();
    } finally {
      setRestarting(false);
    }
  }

  function formatHostTime(s: number): string {
    return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
  }

  async function submitScore(teamId: number, correct: boolean) {
    if (!gameState) return;
    const entry = getEntry(teamId);
    const segment = gameState.activeQuestion?.segment ?? "";

    updateEntry(teamId, { submitting: true, error: null });

    try {
      let res: Response;
      if (segment === "halftime") {
        res = await fetch(`/api/games/${initialGame.id}/halftime`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, points: entry.points }),
        });
      } else {
        const wagerValue =
          segment === "final" ? (entry.wager ?? 0) : entry.wager;
        res = await fetch(`/api/games/${initialGame.id}/score`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ teamId, wager: wagerValue, correct }),
        });
      }

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        updateEntry(teamId, {
          submitting: false,
          error: data.error ?? "Error submitting",
        });
        return;
      }

      // Remove from editing set after successful submit
      setEditingTeams((prev) => {
        const next = new Set(prev);
        next.delete(teamId);
        return next;
      });
      // Refresh state without resetting other teams' entries
      const stateRes = await fetch(`/api/games/${initialGame.id}/state`);
      const stateData = (await stateRes.json()) as GameState;
      setGameState(stateData);
      updateEntry(teamId, { submitting: false });
    } catch {
      updateEntry(teamId, { submitting: false, error: "Network error" });
    }
  }

  // ── Team registration helpers ─────────────────────────────────────────────────

  async function addTeam(e: React.FormEvent) {
    e.preventDefault();
    const name = teamNameInput.trim();
    const players = teamPlayersInput.trim();
    if (!name) return;
    setTeamAdding(true);
    setTeamAddError(null);
    try {
      const res = await fetch(`/api/games/${initialGame.id}/teams`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, players }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTeamAddError(data.error ?? "Failed to add team");
        return;
      }
      setTeamNameInput("");
      setTeamPlayersInput("");
      await fetchState();
    } finally {
      setTeamAdding(false);
    }
  }

  async function removeTeam(teamId: number) {
    await fetch(`/api/games/${initialGame.id}/teams/${teamId}`, {
      method: "DELETE",
    });
    await fetchState();
  }

  // ── Tiebreaker ────────────────────────────────────────────────────────────────

  async function setTiebreakerQuestion() {
    setTbSettingQuestion(true);
    try {
      await fetch(`/api/games/${initialGame.id}/tiebreaker`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: tbQuestion }),
      });
      await fetchState();
    } finally {
      setTbSettingQuestion(false);
    }
  }

  async function resolveTiebreaker(tiedTeamIds: number[]) {
    const correctAnswer = parseFloat(tbCorrectAnswer);
    if (isNaN(correctAnswer)) {
      setTbError("Enter a valid correct answer.");
      return;
    }
    const missing = tiedTeamIds.filter((id) => {
      const v = parseFloat(tbGuesses[id] ?? "");
      return isNaN(v);
    });
    if (missing.length > 0) {
      setTbError("Enter a guess for every tied team.");
      return;
    }
    const guesses = tiedTeamIds.map((id) => ({
      teamId: id,
      guess: parseFloat(tbGuesses[id]),
    }));
    setTbResolving(true);
    setTbError(null);
    try {
      const res = await fetch(`/api/games/${initialGame.id}/tiebreaker/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: tbQuestion, correctAnswer, guesses }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setTbError(data.error ?? "Failed to resolve tiebreaker.");
        return;
      }
      await fetchState();
    } finally {
      setTbResolving(false);
    }
  }

  // ── Loading ───────────────────────────────────────────────────────────────────

  if (!gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-neutral-400">Loading…</p>
      </div>
    );
  }

  const {
    game,
    teams,
    activeQuestion,
    roundQuestions,
    scoredTeams,
    usedWagersPerTeam,
  } = gameState;
  const canRevert = !!game.prev_display_mode;

  // Teams unscored or in editing mode prevent End Question
  const allTeamsScored =
    teams.length > 0 &&
    teams.every((t) => scoredTeams.includes(t.id)) &&
    editingTeams.size === 0;

  const hasAnswer = !!(
    activeQuestion?.answer || activeQuestion?.answer_image_path
  );
  const canEndQuestion = allTeamsScored && (!hasAnswer || game.image_revealed);

  // ── Back button (shared across modes) ─────────────────────────────────────────

  function BackButton() {
    if (!canRevert) return null;
    return (
      <button
        onClick={revert}
        disabled={reverting}
        className="text-sm text-neutral-500 hover:text-black disabled:opacity-40 transition-colors"
      >
        {reverting ? "…" : "← Back"}
      </button>
    );
  }

  // ── Rules wizard ───────────────────────────────────────────────────────────────

  if (game.display_mode === "rules_wizard") {
    const step = game.rules_wizard_step;
    const isLastStep = step === 3;
    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{game.name}</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Rules Wizard · Step {step + 1} of 4
            </p>
          </div>
          <div className="flex items-center gap-4">
            {onEditSetup && (
              <button
                onClick={onEditSetup}
                className="text-sm text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
              >
                Edit Questions
              </button>
            )}
            <BackButton />
            <button
              onClick={advance}
              disabled={advancing}
              className="rounded-lg bg-black px-8 py-3 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
            >
              {advancing
                ? "…"
                : isLastStep
                  ? "Done — Register Teams"
                  : "Next Step"}
            </button>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center gap-6 p-8">
          <div className="text-center max-w-lg">
            <h2 className="text-2xl font-bold">{WIZARD_STEP_LABELS[step]}</h2>
          </div>
        </div>
      </div>
    );
  }

  // ── Team registration ─────────────────────────────────────────────────────────

  if (game.display_mode === "team_registration") {
    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{game.name}</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              Team Registration · {teams.length}/20 teams
            </p>
          </div>
          <div className="flex items-center gap-4">
            {onEditSetup && (
              <button
                onClick={onEditSetup}
                className="text-sm text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
              >
                Edit Questions
              </button>
            )}
            <BackButton />
            <button
              onClick={advance}
              disabled={advancing || teams.length === 0}
              title={teams.length === 0 ? "Add at least one team" : undefined}
              className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
            >
              {advancing ? "…" : "Start Gameplay"}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-lg">
            <form onSubmit={addTeam} className="flex flex-col gap-3 mb-6">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={teamNameInput}
                  onChange={(e) => {
                    setTeamNameInput(e.target.value);
                    setTeamAddError(null);
                  }}
                  placeholder="Team name"
                  autoFocus
                  className="flex-1 rounded-lg border border-neutral-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
                />
                <button
                  type="submit"
                  disabled={
                    !teamNameInput.trim() || teamAdding || teams.length >= 20
                  }
                  className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
                >
                  Add
                </button>
              </div>
              <input
                type="text"
                value={teamPlayersInput}
                onChange={(e) => setTeamPlayersInput(e.target.value)}
                placeholder="Players (optional — e.g. Alice, Bob, Charlie)"
                className="w-full rounded-lg border border-neutral-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
              />
            </form>

            {teamAddError && (
              <p className="text-sm text-red-600 mb-4">{teamAddError}</p>
            )}

            {teams.length === 0 ? (
              <p className="text-sm text-neutral-400">
                No teams yet. Add at least one to start.
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {teams.map((team) => (
                  <li
                    key={team.id}
                    className="rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{team.name}</span>
                      <button
                        onClick={() => removeTeam(team.id)}
                        className="text-xs text-neutral-400 hover:text-red-600 transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                    {team.players && (
                      <p className="text-xs text-neutral-400 mt-0.5">
                        {team.players}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Round intro ────────────────────────────────────────────────────────────────

  if (game.display_mode === "round_intro") {
    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">{game.name}</h1>
          <div className="flex items-center gap-4">
            {onEditSetup && (
              <button
                onClick={onEditSetup}
                className="text-sm text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
              >
                Edit Questions
              </button>
            )}
            <BackButton />
            <button
              onClick={advance}
              disabled={advancing}
              className="rounded-lg bg-black px-8 py-3 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
            >
              {advancing ? "…" : "Start Round"}
            </button>
          </div>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center gap-10 p-8">
          <h2 className="text-5xl font-black tracking-wide">
            Round {game.active_round}
          </h2>
          {roundQuestions && roundQuestions.length > 0 && (
            <div className="flex flex-col gap-5 text-center">
              {roundQuestions.map((q, i) => (
                <div key={q.id}>
                  <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-1">
                    Question {i + 1}
                  </p>
                  <p className="text-3xl font-bold text-neutral-600">
                    {q.category}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Tiebreaker ─────────────────────────────────────────────────────────────────

  if (game.display_mode === "tiebreaker") {
    const tiedTeamIds = gameState.tiebreaker?.tiedTeamIds ?? [];
    const tiedTeams = tiedTeamIds
      .map((tid) => teams.find((t) => t.id === tid))
      .filter((t): t is TeamWithScore => t != null);

    const correctAnswerNum = parseFloat(tbCorrectAnswer);
    const allGuessesEntered =
      tiedTeamIds.length > 0 &&
      tiedTeamIds.every((id) => !isNaN(parseFloat(tbGuesses[id] ?? "")));
    const canResolve = allGuessesEntered && !isNaN(correctAnswerNum);

    // Live preview ranking
    let preview: { name: string; rank: number; guess: number }[] = [];
    if (canResolve) {
      const entries = tiedTeamIds.map((id) => ({
        teamId: id,
        guess: parseFloat(tbGuesses[id]),
      }));
      // Import-free inline rank — sorted by closest without going over, then over
      const withMeta = entries.map((e) => ({
        ...e,
        name: teams.find((t) => t.id === e.teamId)?.name ?? String(e.teamId),
        wentOver: e.guess > correctAnswerNum,
        diff: Math.abs(e.guess - correctAnswerNum),
      }));
      const notOver = withMeta.filter((e) => !e.wentOver).sort((a, b) => a.diff - b.diff);
      const over = withMeta.filter((e) => e.wentOver).sort((a, b) => a.diff - b.diff);
      const ordered = [...notOver, ...over];
      let rank = 1;
      preview = ordered.map((e, i) => {
        if (i > 0 && e.diff === ordered[i - 1].diff && e.wentOver === ordered[i - 1].wentOver) {
          rank = preview[i - 1].rank;
        } else {
          rank = i + 1;
        }
        return { name: e.name, rank, guess: e.guess };
      });
    }

    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{game.name}</h1>
            <p className="text-xs text-neutral-500 mt-0.5">Tiebreaker</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => resolveTiebreaker(tiedTeamIds)}
              disabled={tbResolving || !canResolve}
              title={!canResolve ? "Enter all guesses and a correct answer first" : undefined}
              className="rounded-lg bg-black px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
            >
              {tbResolving ? "…" : "Resolve & Show Results"}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-8">
          <div className="max-w-2xl flex flex-col gap-8">
            {/* Tied teams info */}
            <div>
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-3">
                Tied Teams
              </p>
              <div className="flex flex-col gap-2">
                {tiedTeams.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-3"
                  >
                    <span className="font-semibold">{t.name}</span>
                    <span className="text-sm text-neutral-500 font-mono">{t.score} pts</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tiebreaker question */}
            <div>
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-3">
                Tiebreaker Question
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tbQuestion}
                  onChange={(e) => setTbQuestion(e.target.value)}
                  placeholder="Enter estimation question…"
                  className="flex-1 rounded-lg border border-neutral-300 dark:border-neutral-600 dark:bg-neutral-700 dark:text-white px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                />
                <button
                  onClick={setTiebreakerQuestion}
                  disabled={tbSettingQuestion || !tbQuestion.trim()}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
                >
                  {tbSettingQuestion ? "…" : "Show on Display"}
                </button>
              </div>
            </div>

            {/* Team guesses */}
            <div>
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-3">
                Team Guesses
              </p>
              <div className="flex flex-col gap-3">
                {tiedTeams.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center gap-4 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-3"
                  >
                    <span className="flex-1 font-semibold">{t.name}</span>
                    <input
                      type="number"
                      step="any"
                      value={tbGuesses[t.id] ?? ""}
                      onChange={(e) =>
                        setTbGuesses((prev) => ({ ...prev, [t.id]: e.target.value }))
                      }
                      placeholder="Guess"
                      className="w-28 rounded-lg border border-neutral-300 dark:border-neutral-600 dark:bg-neutral-700 dark:text-white px-3 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Correct answer */}
            <div>
              <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-3">
                Correct Answer
              </p>
              <input
                type="number"
                step="any"
                value={tbCorrectAnswer}
                onChange={(e) => { setTbCorrectAnswer(e.target.value); setTbError(null); }}
                placeholder="Correct answer"
                className="w-40 rounded-lg border border-neutral-300 dark:border-neutral-600 dark:bg-neutral-700 dark:text-white px-3 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
              />
            </div>

            {/* Live preview */}
            {preview.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-3">
                  Tiebreaker Result Preview
                </p>
                <div className="flex flex-col gap-2">
                  {preview.map((p, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-4 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-3"
                    >
                      <span className="text-sm text-neutral-400 w-6 text-right font-mono">
                        {p.rank}.
                      </span>
                      <span className="flex-1 font-semibold">{p.name}</span>
                      <span className="text-sm text-neutral-500 font-mono">
                        guessed {p.guess}
                        {p.guess > correctAnswerNum && (
                          <span className="text-orange-500 ml-1">(over)</span>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tbError && (
              <p className="text-sm text-red-600 dark:text-red-400">{tbError}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── Scoreboard ─────────────────────────────────────────────────────────────────

  if (game.display_mode === "scoreboard") {
    const sorted = [...teams].sort((a, b) => b.score - a.score);
    return (
      <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
        <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">{game.name}</h1>
            <p className="text-xs text-neutral-500 mt-0.5">
              {game.active_round === 3
                ? "Scoreboard · After First Half"
                : game.active_round === 6
                  ? "Scoreboard · Before Final Question"
                  : "Final Standings"}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {game.status === "complete" ? (
              restartConfirming ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-neutral-600 dark:text-neutral-400">
                    Keep existing teams?
                  </span>
                  <button
                    onClick={() => restart(true)}
                    disabled={restarting}
                    className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
                  >
                    {restarting ? "…" : "Keep Teams"}
                  </button>
                  <button
                    onClick={() => restart(false)}
                    disabled={restarting}
                    className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-neutral-50 transition-colors"
                  >
                    {restarting ? "…" : "Start Fresh"}
                  </button>
                  <button
                    onClick={() => setRestartConfirming(false)}
                    disabled={restarting}
                    className="text-sm text-neutral-400 hover:text-black transition-colors disabled:opacity-40"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  {game.scoreboard_revealed_count < teams.length && (
                    <button
                      onClick={revealNext}
                      disabled={revealing}
                      className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
                    >
                      {revealing
                        ? "…"
                        : `Reveal${game.scoreboard_revealed_count > 0 ? ` (${teams.length - game.scoreboard_revealed_count} left)` : ""}`}
                    </button>
                  )}
                  <button
                    onClick={() => setRestartConfirming(true)}
                    className="rounded-lg border border-neutral-300 px-5 py-2 text-sm font-medium hover:bg-neutral-50 dark:hover:bg-neutral-700 transition-colors"
                  >
                    Play Again
                  </button>
                  <button
                    onClick={onExit}
                    className="rounded-lg border border-neutral-300 px-5 py-2 text-sm font-medium hover:bg-neutral-50 transition-colors"
                  >
                    ← Home
                  </button>
                </div>
              )
            ) : restartConfirming ? (
              <div className="flex items-center gap-3">
                <span className="text-sm text-neutral-600 dark:text-neutral-400">
                  Keep existing teams?
                </span>
                <button
                  onClick={() => restart(true)}
                  disabled={restarting}
                  className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
                >
                  {restarting ? "…" : "Keep Teams"}
                </button>
                <button
                  onClick={() => restart(false)}
                  disabled={restarting}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-neutral-50 transition-colors"
                >
                  {restarting ? "…" : "Start Fresh"}
                </button>
                <button
                  onClick={() => setRestartConfirming(false)}
                  disabled={restarting}
                  className="text-sm text-neutral-400 hover:text-black transition-colors disabled:opacity-40"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <BackButton />
                <button
                  onClick={() => setRestartConfirming(true)}
                  className="text-sm text-neutral-400 hover:text-black transition-colors"
                >
                  Restart Game
                </button>
                <button
                  onClick={advance}
                  disabled={advancing}
                  className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
                >
                  {advancing
                    ? "…"
                    : game.active_round === 3
                      ? "Begin Halftime"
                      : game.active_round === 6
                        ? "Begin Final Question"
                        : "Continue"}
                </button>
              </>
            )}
          </div>
        </header>
        <div className="flex-1 p-8 max-w-2xl mx-auto w-full">
          <ol className="flex flex-col gap-3">
            {sorted.map((team, i) => (
              <li
                key={team.id}
                className="flex items-center justify-between rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-5 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="text-sm text-neutral-400 w-5 text-right">
                    {i + 1}.
                  </span>
                  <span className="text-sm font-medium">{team.name}</span>
                </div>
                <span className="text-sm font-bold">{team.score}</span>
              </li>
            ))}
          </ol>
          {game.status === "complete" && (
            <p className="text-center text-sm text-neutral-400 mt-8">
              Final standings · view full breakdown in History
            </p>
          )}
        </div>
      </div>
    );
  }

  // ── Question mode ──────────────────────────────────────────────────────────────

  const segment = activeQuestion?.segment ?? "";
  const isHalftime = segment === "halftime";
  const isFinal = segment === "final";
  const isRegularRound = !isHalftime && !isFinal && segment !== "";
  const validWagers = isRegularRound ? getValidWagers(segment) : [];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">{game.name}</h1>
          {activeQuestion && (
            <p className="text-xs text-neutral-500 mt-0.5">
              {isHalftime
                ? "Halftime"
                : isFinal
                  ? "Final Question"
                  : `Round ${game.active_round}${activeQuestion.question_number != null ? ` · Q${activeQuestion.question_number}` : ""}`}
              {" · "}
              {activeQuestion.category}
            </p>
          )}
        </div>
        <div className="flex items-center gap-4">
          {onEditSetup && (
            <button
              onClick={onEditSetup}
              className="text-sm text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
            >
              Edit Questions
            </button>
          )}
          <BackButton />
          {/* Timer */}
          {(game.timer_regular != null || game.timer_extended != null) && (
            <div className="flex items-center gap-2">
              {hostTimeLeft !== null && (
                <span
                  className={`font-mono text-sm tabular-nums ${hostTimeLeft <= 0 ? "text-red-500 font-bold" : hostTimeLeft <= 10 ? "text-red-400" : hostTimeLeft <= 30 ? "text-orange-400" : "text-neutral-500"}`}
                >
                  {formatHostTime(hostTimeLeft)}
                </span>
              )}
              {game.timer_expires_at == null ? (
                <button
                  onClick={startTimer}
                  disabled={timerBusy}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
                >
                  {timerBusy ? "…" : "Start Timer"}
                </button>
              ) : (
                <button
                  onClick={stopTimer}
                  disabled={timerBusy}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm font-medium disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
                >
                  {timerBusy ? "…" : "Reset Timer"}
                </button>
              )}
            </div>
          )}
          {(activeQuestion?.answer || activeQuestion?.answer_image_path) && (
            <button
              onClick={toggleImageReveal}
              disabled={revealingImage}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium disabled:opacity-40 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            >
              {revealingImage
                ? "…"
                : game.image_revealed
                  ? "Hide Answer"
                  : "Reveal Answer"}
            </button>
          )}
          <button
            onClick={advance}
            disabled={advancing || !canEndQuestion}
            title={
              !allTeamsScored
                ? "Score all teams before ending the question"
                : hasAnswer && !game.image_revealed
                  ? "Reveal the answer before ending the question"
                  : undefined
            }
            className="rounded-lg bg-black px-5 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
          >
            {advancing ? "…" : "End Question"}
          </button>
        </div>
      </header>

      {/* Question text + answer */}
      {activeQuestion && (
        <div className="border-b border-neutral-200 text-slate-700 dark:text-amber-400 dark:border-neutral-700 bg-white dark:bg-neutral-900 px-8 py-6">
          <p className="text-xs font-semibold text-neutral-400 uppercase tracking-widest mb-2">
            {activeQuestion.category}
          </p>
          <p className="text-2xl font-semibold leading-snug">
            {activeQuestion.text}
          </p>
          {activeQuestion.answer && (
            <p className="text-2xl text-emerald-700 dark:text-emerald-400 font-semibold mt-4">
              <span className="text-xs font-normal text-emerald-600 uppercase tracking-wide mr-2">
                Answer
              </span>
              <br />
              {activeQuestion.answer}
            </p>
          )}
          {activeQuestion.answer_description && (
            <p className="text-xl text-slate-600 dark:text-neutral-300 mt-2 leading-relaxed mb-4">
              {activeQuestion.answer_description}
            </p>
          )}
          {(activeQuestion.image_path || activeQuestion.answer_image_path) && (
            <div className="mt-3 flex gap-4">
              {activeQuestion.image_path && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-neutral-400 uppercase tracking-wide">
                    Question image
                  </span>
                  <div className="h-32 w-48 flex items-center justify-center bg-neutral-200 dark:bg-neutral-700 rounded-lg overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/images/${activeQuestion.image_path}`}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              )}
              {activeQuestion.answer_image_path && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-neutral-400 uppercase tracking-wide">
                    Answer image
                  </span>
                  <div className="h-32 w-48 flex items-center justify-center bg-neutral-200 dark:bg-neutral-700 rounded-lg overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/images/${activeQuestion.answer_image_path}`}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Round question indicator */}
      {roundQuestions && roundQuestions.length > 1 && (
        <div className="border-b border-neutral-100 px-8 py-2 flex gap-6">
          {roundQuestions.map((q) => (
            <span
              key={q.id}
              className={`text-xs ${
                q.status === "current"
                  ? "font-semibold text-black dark:text-neutral-600"
                  : q.status === "past"
                    ? "text-neutral-300 line-through"
                    : "text-neutral-400"
              }`}
            >
              Q{q.question_number}: {q.category}
            </span>
          ))}
        </div>
      )}

      {/* Team list */}
      <div className="flex-1 overflow-auto p-6">
        <div className="max-w-2xl flex flex-col gap-3">
          {teams.map((team) => {
            const isScored = scoredTeams.includes(team.id);
            const isEditing = editingTeams.has(team.id);
            const entry = getEntry(team.id);
            const usedWagers = usedWagersPerTeam?.[team.id] ?? [];

            if (isScored && !isEditing) {
              return (
                <div
                  key={team.id}
                  className="flex items-center justify-between rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-5 py-4 opacity-40"
                >
                  <span className="text-base font-semibold dark:text-white">{team.name}</span>
                  <div className="flex items-center gap-4">
                    <span className="text-sm text-neutral-400">Scored</span>
                    <button
                      onClick={() =>
                        setEditingTeams((prev) => {
                          const next = new Set(prev);
                          next.add(team.id);
                          return next;
                        })
                      }
                      className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-black dark:hover:text-white underline transition-colors"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={team.id}
                className="rounded-xl border border-neutral-200 dark:border-neutral-600 bg-white dark:bg-neutral-800 px-5 py-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-lg font-bold dark:text-white">{team.name}</span>
                  <div className="flex items-center gap-3">
                    {entry.error && (
                      <span className="text-sm text-red-500 dark:text-red-400">{entry.error}</span>
                    )}
                    {isEditing && (
                      <button
                        onClick={() =>
                          setEditingTeams((prev) => {
                            const next = new Set(prev);
                            next.delete(team.id);
                            return next;
                          })
                        }
                        className="text-sm text-neutral-400 hover:text-black dark:hover:text-white transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                {/* Halftime: points input */}
                {isHalftime && (
                  <div className="flex items-center gap-4">
                    <input
                      type="number"
                      min={0}
                      max={6}
                      value={entry.points}
                      onChange={(e) =>
                        updateEntry(team.id, {
                          points: Math.max(0, Math.min(6, parseInt(e.target.value) || 0)),
                          error: null,
                        })
                      }
                      className="w-20 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-black dark:text-white px-3 py-2 text-base text-center focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                    />
                    <span className="text-sm text-neutral-500 dark:text-neutral-400">pts (0–6)</span>
                    <button
                      onClick={() => submitScore(team.id, true)}
                      disabled={entry.submitting}
                      className="rounded-lg bg-black dark:bg-white dark:text-black px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors"
                    >
                      {entry.submitting ? "…" : "Submit"}
                    </button>
                  </div>
                )}

                {/* Final: free wager input + correct/incorrect */}
                {isFinal && (
                  <div className="flex items-center gap-4 flex-wrap">
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={finalWagerCap(team.score)}
                        value={entry.wager ?? 0}
                        onChange={(e) =>
                          updateEntry(team.id, {
                            wager: Math.max(0, Math.min(finalWagerCap(team.score), parseInt(e.target.value) || 0)),
                            error: null,
                          })
                        }
                        className="w-20 rounded-lg border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-black dark:text-white px-3 py-2 text-base text-center focus:outline-none focus:ring-2 focus:ring-black dark:focus:ring-white"
                      />
                      <span className="text-sm text-neutral-500 dark:text-neutral-400">
                        max {finalWagerCap(team.score)}
                      </span>
                    </div>
                    <button
                      onClick={() => submitScore(team.id, true)}
                      disabled={entry.submitting}
                      className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-green-700 transition-colors"
                    >
                      {entry.submitting ? "…" : "Correct"}
                    </button>
                    <button
                      onClick={() => submitScore(team.id, false)}
                      disabled={entry.submitting}
                      className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-red-700 transition-colors"
                    >
                      {entry.submitting ? "…" : "Incorrect"}
                    </button>
                  </div>
                )}

                {/* Regular round: wager selector + correct/incorrect */}
                {isRegularRound && (
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex gap-2">
                      {validWagers.map((w) => {
                        const alreadyUsed = usedWagers.includes(w);
                        const isSelected = entry.wager === w;
                        return (
                          <button
                            key={w}
                            onClick={() => updateEntry(team.id, { wager: w, error: null })}
                            title={alreadyUsed && !isSelected ? `${w} already used this round` : undefined}
                            className={`rounded-lg px-4 py-2 text-sm font-semibold border transition-colors ${
                              isSelected
                                ? "bg-black dark:bg-white text-white dark:text-black border-black dark:border-white"
                                : alreadyUsed
                                  ? "bg-orange-50 dark:bg-orange-900/20 text-orange-500 dark:text-orange-400 border-orange-300 dark:border-orange-700"
                                  : "border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-300 hover:border-black dark:hover:border-white hover:bg-neutral-50 dark:hover:bg-neutral-700"
                            }`}
                          >
                            {w}
                          </button>
                        );
                      })}
                    </div>
                    <button
                      onClick={() => submitScore(team.id, true)}
                      disabled={entry.submitting || entry.wager === null}
                      className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-green-700 transition-colors"
                    >
                      {entry.submitting ? "…" : "Correct"}
                    </button>
                    <button
                      onClick={() => submitScore(team.id, false)}
                      disabled={entry.submitting || entry.wager === null}
                      className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-40 hover:bg-red-700 transition-colors"
                    >
                      {entry.submitting ? "…" : "Incorrect"}
                    </button>
                    {entry.wager !== null && usedWagers.includes(entry.wager) && (
                      <span className="text-sm text-orange-500 dark:text-orange-400 w-full mt-1">
                        Warning: wager {entry.wager} already used this round
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
