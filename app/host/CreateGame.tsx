'use client';

import { useState } from 'react';
import { Game } from '@/lib/types';

interface Props {
  onCreate: (game: Game) => void;
}

export default function CreateGame({ onCreate }: Props) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/games', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? 'Failed to create game');
        return;
      }
      onCreate(data.game);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        type="text"
        value={name}
        onChange={(e) => { setName(e.target.value); setError(null); }}
        placeholder="Game name — e.g. Trivia Night June 25"
        className="flex-1 rounded-lg border border-neutral-300 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-black"
        autoFocus
      />
      <button
        type="submit"
        disabled={loading || !name.trim()}
        className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-neutral-800 transition-colors"
      >
        {loading ? 'Creating…' : 'Create'}
      </button>
      {error && <p className="text-sm text-red-600 self-center">{error}</p>}
    </form>
  );
}
