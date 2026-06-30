'use client';

import { useEffect, useRef, useState } from 'react';
import { TeamScore } from './DisplayClient';

type Props = {
  teams: TeamScore[];
  round: number | null;
  gameName: string;
  isFinal: boolean;
  revealedCount: number;
};

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

type RankedTeam = TeamScore & { rank: number };

function rankTeams(teams: TeamScore[]): RankedTeam[] {
  const sorted = [...teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ap = a.tiebreaker_placement ?? Infinity;
    const bp = b.tiebreaker_placement ?? Infinity;
    return ap - bp;
  });
  return sorted.map((team) => ({
    ...team,
    rank: sorted.filter((t) => {
      if (t.score !== team.score) return t.score > team.score;
      const tp = t.tiebreaker_placement ?? Infinity;
      const meP = team.tiebreaker_placement ?? Infinity;
      return tp < meP;
    }).length + 1,
  }));
}

const CONFETTI_COLORS = [
  '#facc15', '#fbbf24', '#f59e0b', '#fb923c',
  '#f472b6', '#a78bfa', '#34d399', '#ffffff',
];

function useConfetti(trigger: number) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (trigger === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = canvas.width / 2;
    const particles = Array.from({ length: 160 }, () => {
      const angle = (Math.random() * Math.PI) - Math.PI; // spread upward
      const speed = Math.random() * 14 + 4;
      return {
        x: cx + (Math.random() - 0.5) * canvas.width * 0.6,
        y: canvas.height * 0.4,
        vx: Math.cos(angle) * speed * 0.6 + (Math.random() - 0.5) * 4,
        vy: Math.sin(angle) * speed - 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        w: Math.random() * 10 + 5,
        h: Math.random() * 5 + 3,
        rot: Math.random() * Math.PI * 2,
        rotV: (Math.random() - 0.5) * 0.25,
        alpha: 1,
      };
    });

    const DURATION = 2800;
    let startTime: number | null = null;
    let raf: number;

    function draw(ts: number) {
      if (!startTime) startTime = ts;
      const elapsed = ts - startTime;
      ctx!.clearRect(0, 0, canvas!.width, canvas!.height);

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.3;
        p.vx *= 0.99;
        p.rot += p.rotV;
        p.alpha = Math.max(0, 1 - elapsed / DURATION);

        ctx!.save();
        ctx!.globalAlpha = p.alpha;
        ctx!.fillStyle = p.color;
        ctx!.translate(p.x, p.y);
        ctx!.rotate(p.rot);
        ctx!.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx!.restore();
      }

      if (elapsed < DURATION) {
        raf = requestAnimationFrame(draw);
      } else {
        ctx!.clearRect(0, 0, canvas!.width, canvas!.height);
      }
    }

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [trigger]);

  return canvasRef;
}

export default function Scoreboard({ teams, round, gameName, isFinal, revealedCount }: Props) {
  const ranked = rankTeams(teams);
  const [confettiTrigger, setConfettiTrigger] = useState(0);
  const prevRevealedRef = useRef(0);
  const canvasRef = useConfetti(confettiTrigger);

  useEffect(() => {
    if (!isFinal) return;
    if (revealedCount <= prevRevealedRef.current) return;
    prevRevealedRef.current = revealedCount;
    // Fire confetti for the final 3 reveals (top 3 teams)
    if (revealedCount > 0 && revealedCount >= ranked.length - 2) {
      setConfettiTrigger((n) => n + 1);
    }
  }, [revealedCount, isFinal, ranked.length]);

  // For the final scoreboard reveal teams from last place to first, one at a time.
  // ranked is sorted best→worst; we slice from the tail to get the lowest scorers first.
  const visible: RankedTeam[] = isFinal
    ? ranked.slice(Math.max(0, ranked.length - revealedCount))
    : ranked;

  const heading = isFinal
    ? 'FINAL STANDINGS'
    : round === 3
      ? 'HALF TIME'
      : 'SCOREBOARD';

  const subheading = isFinal
    ? gameName
    : round === 3
      ? 'Standings after the first half'
      : round === 6
        ? 'Before the Final Question'
        : null;

  return (
    <main className="bg-black text-white min-h-screen flex flex-col px-12 py-10">
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-50" />

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-6xl font-black tracking-widest">{heading}</h1>
        {subheading && (
          <p className="text-2xl text-neutral-400 mt-2 tracking-wide">{subheading}</p>
        )}
      </div>

      {/* Team list */}
      <div className="flex flex-col gap-4 flex-1">
        {isFinal && revealedCount === 0 ? (
          <p className="text-3xl text-neutral-600 mt-4">Results incoming…</p>
        ) : visible.length === 0 ? (
          <p className="text-2xl text-neutral-500">No teams yet.</p>
        ) : (
          visible.map((team, i) => {
            const isFirst = team.rank === 1;
            const isNewest = i === 0;
            return (
              <div
                key={`${team.id}-${revealedCount}`}
                className={[
                  'flex items-center justify-between rounded-xl px-8 py-5',
                  isNewest && isFinal ? 'animate-reveal' : '',
                  isFirst
                    ? 'bg-yellow-400 text-black'
                    : 'bg-neutral-900 text-white border border-neutral-800',
                ].join(' ')}
              >
                {/* Rank + name */}
                <div className="flex items-center gap-6">
                  <span
                    className={[
                      'font-mono font-bold w-14 text-right shrink-0',
                      isFirst ? 'text-3xl text-black' : 'text-2xl text-neutral-500',
                    ].join(' ')}
                  >
                    {ordinal(team.rank)}
                  </span>
                  <div className="flex flex-col">
                    <span
                      className={[
                        'font-semibold',
                        isFirst ? 'text-4xl text-black' : 'text-3xl text-white',
                      ].join(' ')}
                    >
                      {team.name}
                    </span>
                    {isFinal && team.players && (
                      <span className={[
                        'text-lg font-normal mt-0.5',
                        isFirst ? 'text-black/70' : 'text-neutral-500',
                      ].join(' ')}>
                        {team.players}
                      </span>
                    )}
                  </div>
                </div>

                {/* Score */}
                <span
                  className={[
                    'font-black tabular-nums',
                    isFirst ? 'text-5xl text-black' : 'text-4xl text-white',
                  ].join(' ')}
                >
                  {team.score}
                </span>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
}
