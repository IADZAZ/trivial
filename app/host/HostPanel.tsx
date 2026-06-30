'use client';

import { useState, useEffect, useCallback } from 'react';
import { Game } from '@/lib/types';
import CreateGame from './CreateGame';
import SetupPanel from './SetupPanel';
import GamePanel from './GamePanel';
import HistoryPanel from './HistoryPanel';

type View =
  | { type: 'home' }
  | { type: 'setup'; game: Game }
  | { type: 'play'; game: Game }
  | { type: 'history' };

interface Props {
  initialActiveGame: Game | null;
}

export default function HostPanel({ initialActiveGame }: Props) {
  const [view, setView] = useState<View>(
    initialActiveGame ? { type: 'play', game: initialActiveGame } : { type: 'home' }
  );
  const [setupGames, setSetupGames] = useState<Game[]>([]);
  const [activeGame, setActiveGame] = useState<Game | null>(null);
  const [loadingHome, setLoadingHome] = useState(false);

  const fetchHomeData = useCallback(async () => {
    setLoadingHome(true);
    try {
      const [setupRes, activeRes] = await Promise.all([
        fetch('/api/games/setup'),
        fetch('/api/games'),
      ]);
      if (setupRes.ok) {
        const d = await setupRes.json();
        setSetupGames(d.games ?? []);
      }
      if (activeRes.ok) {
        const d = await activeRes.json();
        setActiveGame(d.game ?? null);
      }
    } finally {
      setLoadingHome(false);
    }
  }, []);

  useEffect(() => {
    if (view.type === 'home') {
      fetchHomeData();
    }
  }, [view.type, fetchHomeData]);

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }

  // ── History ───────────────────────────────────────────────────────────────────

  if (view.type === 'history') {
    return (
      <HistoryPanel
        onBack={() => setView({ type: 'home' })}
        onResumeGame={(game) => setView({ type: 'play', game })}
      />
    );
  }

  // ── Active game ───────────────────────────────────────────────────────────────

  if (view.type === 'play') {
    return (
      <GamePanel
        game={view.game}
        onExit={() => setView({ type: 'home' })}
        onEditSetup={() => setView({ type: 'setup', game: view.game })}
      />
    );
  }

  // ── Setup ─────────────────────────────────────────────────────────────────────

  if (view.type === 'setup') {
    const isActiveGame = view.game.status === 'active';
    return (
      <SetupPanel
        game={view.game}
        onExit={() => setView({ type: 'home' })}
        onGameStart={(launched) => setView({ type: 'play', game: launched })}
        onBackToGame={isActiveGame ? () => setView({ type: 'play', game: view.game }) : undefined}
      />
    );
  }

  // ── Home ──────────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen flex flex-col bg-neutral-50 dark:bg-neutral-900">
      <header className="bg-white dark:bg-neutral-800 dark:border-neutral-700 border-b border-neutral-200 px-8 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold">Trivial</h1>
        <button
          onClick={() => setView({ type: 'history' })}
          className="text-sm text-neutral-500 hover:text-neutral-700 underline"
        >
          History
        </button>
      </header>

      <div className="flex-1 p-8 max-w-xl mx-auto w-full flex flex-col gap-10">
        {loadingHome ? (
          <p className="text-sm text-neutral-400">Loading…</p>
        ) : (
          <>
            {/* Resume active game */}
            {activeGame && (
              <section>
                <h2 className="text-base font-semibold mb-3">Game in Progress</h2>
                <div className="flex items-center justify-between rounded-lg border border-black bg-white dark:bg-neutral-800 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium">{activeGame.name}</p>
                    <p className="text-xs text-neutral-400 mt-0.5">
                      Started {formatDate(activeGame.created_at)}
                    </p>
                  </div>
                  <button
                    onClick={() => setView({ type: 'play', game: activeGame })}
                    className="rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 transition-colors"
                  >
                    Resume
                  </button>
                </div>
              </section>
            )}

            {/* Resume in-progress setups */}
            {setupGames.length > 0 && (
              <section>
                <h2 className="text-base font-semibold mb-3">Resume Setup</h2>
                <ul className="flex flex-col gap-2">
                  {setupGames.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-center justify-between rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium">{g.name}</p>
                        <p className="text-xs text-neutral-400 mt-0.5">
                          Created {formatDate(g.created_at)}
                        </p>
                      </div>
                      <button
                        onClick={() => setView({ type: 'setup', game: g })}
                        className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50 transition-colors"
                      >
                        Resume
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Create new game */}
            <section>
              <h2 className="text-base font-semibold mb-3">New Game</h2>
              <CreateGame
                onCreate={(game) => setView({ type: 'setup', game })}
              />
            </section>
          </>
        )}
      </div>
    </div>
  );
}
