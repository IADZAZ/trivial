'use client';

import { useState, useEffect, useCallback } from 'react';
import { Game, Question, Wager } from '@/lib/types';

interface GameSummary {
  id: number;
  name: string;
  created_at: string;
  status: string;
  teamCount: number;
  questionCount: number;
}

interface TeamWithScore {
  id: number;
  name: string;
  score: number;
}

interface GameDetail {
  game: Game;
  teams: TeamWithScore[];
  questions: Question[];
  wagers: Wager[];
}

interface Props {
  onBack: () => void;
  onResumeGame: (game: Game) => void;
}

const SEGMENT_LABELS: Record<string, string> = {
  r1: 'Round 1',
  r2: 'Round 2',
  r3: 'Round 3',
  halftime: 'Halftime',
  r4: 'Round 4',
  r5: 'Round 5',
  r6: 'Round 6',
  final: 'Final Question',
};

const STATUS_COLORS: Record<string, string> = {
  setup: 'bg-yellow-100 text-yellow-800',
  active: 'bg-blue-100 text-blue-800',
  complete: 'bg-green-100 text-green-800',
};

export default function HistoryPanel({ onBack, onResumeGame }: Props) {
  const [games, setGames] = useState<GameSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, GameDetail>>({});
  const [loadingDetail, setLoadingDetail] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [replayingId, setReplayingId] = useState<number | null>(null);

  const fetchGames = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/games/history');
      const data = await res.json();
      setGames(data.games ?? []);
    } catch {
      setError('Failed to load history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGames();
  }, [fetchGames]);

  async function loadDetail(gameId: number) {
    if (details[gameId]) return;
    setLoadingDetail(gameId);
    try {
      const res = await fetch(`/api/games/${gameId}/detail`);
      const data = await res.json();
      setDetails((prev) => ({ ...prev, [gameId]: data }));
    } catch {
      setError('Failed to load game detail.');
    } finally {
      setLoadingDetail(null);
    }
  }

  async function toggleExpand(gameId: number) {
    if (expandedId === gameId) {
      setExpandedId(null);
    } else {
      setExpandedId(gameId);
      await loadDetail(gameId);
    }
  }

  async function deleteGame(gameId: number, name: string) {
    if (!confirm(`Delete game "${name}"? This cannot be undone.`)) return;
    try {
      await fetch(`/api/games/${gameId}`, { method: 'DELETE' });
      setGames((prev) => prev.filter((g) => g.id !== gameId));
      setDetails((prev) => {
        const next = { ...prev };
        delete next[gameId];
        return next;
      });
      if (expandedId === gameId) setExpandedId(null);
    } catch {
      setError('Failed to delete game.');
    }
  }

  async function startRename(g: GameSummary) {
    setRenamingId(g.id);
    setRenameInput(g.name);
  }

  async function saveRename(gameId: number) {
    const trimmed = renameInput.trim();
    const current = games.find((g) => g.id === gameId)?.name ?? '';
    if (!trimmed || trimmed === current) {
      setRenamingId(null);
      return;
    }
    try {
      await fetch(`/api/games/${gameId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      setGames((prev) => prev.map((g) => g.id === gameId ? { ...g, name: trimmed } : g));
    } catch {
      setError('Failed to rename game.');
    } finally {
      setRenamingId(null);
    }
  }

  async function clearAll() {
    if (!confirm('Clear ALL game history? This cannot be undone.')) return;
    try {
      await fetch('/api/games/all', { method: 'DELETE' });
      setGames([]);
      setDetails({});
      setExpandedId(null);
    } catch {
      setError('Failed to clear history.');
    }
  }

  async function replayGame(gameId: number, name: string) {
    if (!confirm(`Replay "${name}" with new teams? All scores and teams will be cleared.`)) return;
    setReplayingId(gameId);
    try {
      await fetch(`/api/games/${gameId}/restart`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keepTeams: false }),
      });
      const stateRes = await fetch(`/api/games/${gameId}/state`);
      const stateData = await stateRes.json();
      onResumeGame(stateData.game as Game);
    } catch {
      setError('Failed to replay game.');
    } finally {
      setReplayingId(null);
    }
  }

  function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleString();
  }

  function renderDetail(detail: GameDetail) {
    const { teams, questions, wagers } = detail;
    const wagersByTeamQuestion: Record<string, Wager> = {};
    for (const w of wagers) {
      wagersByTeamQuestion[`${w.team_id}-${w.question_id}`] = w;
    }

    // Group questions by segment
    const segments = Array.from(new Set(questions.map((q) => q.segment)));

    return (
      <div className="mt-3 border-t border-neutral-200 pt-3">
        <h3 className="font-semibold text-sm mb-2">Final Standings</h3>
        <ol className="mb-4 space-y-1">
          {teams.map((t, i) => (
            <li key={t.id} className="flex gap-2 text-sm">
              <span className="w-5 text-neutral-500">{i + 1}.</span>
              <span className="flex-1">{t.name}</span>
              <span className="font-medium">{t.score} pts</span>
            </li>
          ))}
        </ol>

        {segments.map((segment) => {
          const segQuestions = questions.filter((q) => q.segment === segment);
          return (
            <div key={segment} className="mb-4">
              <h4 className="text-xs font-semibold text-neutral-500 uppercase tracking-wide mb-1">
                {SEGMENT_LABELS[segment] ?? segment}
              </h4>
              <div className="overflow-x-auto">
                <table className="text-xs w-full border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-200">
                      <th className="text-left py-1 pr-3 font-medium">Question</th>
                      {teams.map((t) => (
                        <th key={t.id} className="text-center py-1 px-2 font-medium">
                          {t.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {segQuestions.map((q) => (
                      <tr key={q.id} className="border-b border-neutral-100">
                        <td className="py-1 pr-3 text-neutral-700 max-w-xs">
                          <div className="font-medium">{q.category}</div>
                          <div className="text-neutral-400 truncate">{q.text}</div>
                        </td>
                        {teams.map((t) => {
                          const w = wagersByTeamQuestion[`${t.id}-${q.id}`];
                          return (
                            <td key={t.id} className="text-center py-1 px-2">
                              {w ? (
                                <span>
                                  {w.wager != null ? `${w.wager}w` : '—'} / {w.points_earned}pt
                                </span>
                              ) : (
                                <span className="text-neutral-300">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6 max-w-4xl mx-auto bg-neutral-50 dark:bg-neutral-900 w-full">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="text-sm text-blue-600 hover:underline"
          >
            &larr; Back
          </button>
          <h1 className="text-2xl font-bold">Game History</h1>
        </div>
        {games.length > 0 && (
          <button
            onClick={clearAll}
            className="px-3 py-1.5 text-sm bg-red-600 text-white rounded hover:bg-red-700"
          >
            Clear All History
          </button>
        )}
      </div>

      {error && (
        <p className="mb-4 text-red-600 text-sm">{error}</p>
      )}

      {loading ? (
        <p className="text-neutral-500">Loading...</p>
      ) : games.length === 0 ? (
        <p className="text-neutral-500">No game history yet.</p>
      ) : (
        <ul className="space-y-3">
          {games.map((g) => (
            <li key={g.id} className="border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 rounded-lg p-4">
              <div className="flex items-start justify-between gap-3">
                <button
                  onClick={() => toggleExpand(g.id)}
                  className="flex-1 text-left"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    {renamingId === g.id ? (
                      <input
                        autoFocus
                        value={renameInput}
                        onChange={(e) => setRenameInput(e.target.value)}
                        onBlur={() => saveRename(g.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveRename(g.id);
                          if (e.key === 'Escape') setRenamingId(null);
                          e.stopPropagation();
                        }}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold border-b border-black bg-transparent focus:outline-none"
                      />
                    ) : (
                      <span className="font-semibold">{g.name}</span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[g.status] ?? 'bg-neutral-100 text-neutral-600'}`}
                    >
                      {g.status}
                    </span>
                  </div>
                  <div className="text-sm text-neutral-500 mt-0.5">
                    {formatDate(g.created_at)} &middot; {g.teamCount} team{g.teamCount !== 1 ? 's' : ''}
                  </div>
                </button>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={(e) => { e.stopPropagation(); startRename(g); }}
                    className="text-sm text-neutral-500 hover:text-black transition-colors"
                  >
                    Rename
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); replayGame(g.id, g.name); }}
                    disabled={replayingId === g.id}
                    className="text-sm text-neutral-500 hover:text-black disabled:opacity-40 transition-colors"
                  >
                    {replayingId === g.id ? '…' : 'Replay'}
                  </button>
                  <button
                    onClick={() => deleteGame(g.id, g.name)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {expandedId === g.id && (
                <div>
                  {loadingDetail === g.id ? (
                    <p className="mt-3 text-sm text-neutral-500">Loading details...</p>
                  ) : details[g.id] ? (
                    renderDetail(details[g.id])
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
