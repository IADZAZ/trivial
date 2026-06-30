'use client';

import { useState } from 'react';
import { RankedEntry } from '@/lib/tiebreaker';

interface TiedTeam {
  id: number;
  name: string;
  score: number;
}

interface Props {
  gameId: number;
  tiedTeams: TiedTeam[];
  onComplete: () => void;
}

export default function TiebreakerPanel({ gameId, tiedTeams, onComplete }: Props) {
  const [question, setQuestion] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [guesses, setGuesses] = useState<Record<number, string>>(
    Object.fromEntries(tiedTeams.map((t) => [t.id, '']))
  );
  const [rankings, setRankings] = useState<RankedEntry[] | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const ordinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
  };

  async function handleSubmit() {
    setError('');

    if (!question.trim()) {
      setError('Tiebreaker question is required.');
      return;
    }

    const correct = parseFloat(correctAnswer);
    if (isNaN(correct)) {
      setError('Correct answer must be a number.');
      return;
    }

    const guessEntries = tiedTeams.map((t) => ({
      teamId: t.id,
      guess: parseFloat(guesses[t.id] ?? ''),
    }));

    for (const entry of guessEntries) {
      if (isNaN(entry.guess)) {
        const team = tiedTeams.find((t) => t.id === entry.teamId);
        setError(`Enter a numeric guess for ${team?.name ?? 'all teams'}.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/games/${gameId}/tiebreaker`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), correctAnswer: correct, guesses: guessEntries }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Failed to submit tiebreaker.');
      } else {
        setRankings(data.rankings);
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (rankings) {
    const teamMap = Object.fromEntries(tiedTeams.map((t) => [t.id, t.name]));

    return (
      <div className="p-6 max-w-lg mx-auto">
        <h2 className="text-xl font-bold mb-4">Tiebreaker Results</h2>
        <p className="text-sm text-neutral-500 mb-1">Correct answer: <strong>{correctAnswer}</strong></p>
        <ul className="space-y-2 mb-6">
          {rankings
            .slice()
            .sort((a, b) => a.rank - b.rank)
            .map((r) => (
              <li key={r.teamId} className="flex items-center gap-3 p-3 rounded border border-neutral-200">
                <span className="text-lg font-bold w-10 text-center">{ordinal(r.rank)}</span>
                <span className="flex-1 font-medium">{teamMap[r.teamId] ?? `Team ${r.teamId}`}</span>
                <span className="text-sm text-neutral-500">
                  guessed {r.guess}
                  {r.wentOver ? ' (over)' : ''}
                </span>
              </li>
            ))}
        </ul>
        <button
          onClick={onComplete}
          className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          Done
        </button>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-lg mx-auto">
      <h2 className="text-xl font-bold mb-4">Tiebreaker</h2>

      {error && (
        <p className="mb-4 text-red-600 text-sm">{error}</p>
      )}

      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Tiebreaker question</label>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full border border-neutral-300 rounded px-3 py-2 text-sm"
          placeholder="Enter the tiebreaker question..."
        />
      </div>

      <div className="mb-4">
        <label className="block text-sm font-medium mb-1">Correct answer</label>
        <input
          type="number"
          value={correctAnswer}
          onChange={(e) => setCorrectAnswer(e.target.value)}
          className="w-full border border-neutral-300 rounded px-3 py-2 text-sm"
          placeholder="Enter the correct numeric answer..."
        />
      </div>

      <div className="mb-6 space-y-3">
        <p className="text-sm font-medium">Team guesses</p>
        {tiedTeams.map((team) => (
          <div key={team.id} className="flex items-center gap-3">
            <span className="flex-1 text-sm">{team.name}</span>
            <input
              type="number"
              value={guesses[team.id] ?? ''}
              onChange={(e) =>
                setGuesses((prev) => ({ ...prev, [team.id]: e.target.value }))
              }
              className="w-28 border border-neutral-300 rounded px-3 py-2 text-sm"
              placeholder="Guess..."
            />
          </div>
        ))}
      </div>

      <button
        onClick={handleSubmit}
        disabled={submitting}
        className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
      >
        {submitting ? 'Submitting...' : 'Submit & Rank'}
      </button>
    </div>
  );
}
