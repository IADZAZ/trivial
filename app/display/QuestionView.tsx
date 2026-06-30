'use client';

import { useEffect, useRef, useState } from 'react';
import { ActiveQuestion, RoundQuestion } from './DisplayClient';

type Props = {
  question: ActiveQuestion | null;
  roundQuestions: RoundQuestion[] | null;
  round: number | null;
  imageRevealed: boolean;
  timerExpiresAt: string | null;
  scoredTeams: number[];
  teams: { id: number; name: string }[];
};

function categoryClass(status: RoundQuestion['status']): string {
  switch (status) {
    case 'past':     return 'text-neutral-600 line-through';
    case 'current':  return 'text-white font-bold';
    case 'upcoming': return 'text-neutral-400';
  }
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

function timerClass(remaining: number): string {
  if (remaining <= 0)  return 'text-red-500 text-5xl font-bold font-mono tabular-nums';
  if (remaining <= 10) return 'text-red-400 text-4xl font-bold font-mono tabular-nums animate-pulse';
  if (remaining <= 30) return 'text-orange-400 text-3xl font-semibold font-mono tabular-nums animate-pulse';
  if (remaining <= 60) return 'text-yellow-400 text-3xl font-semibold font-mono tabular-nums';
  return 'text-neutral-400 text-2xl font-medium font-mono tabular-nums';
}

function playBeep() {
  try {
    const AudioCtx = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    for (let i = 0; i < 3; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 660 : 880;
      gain.gain.setValueAtTime(0.45, ctx.currentTime + i * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.28 + 0.22);
      osc.start(ctx.currentTime + i * 0.28);
      osc.stop(ctx.currentTime + i * 0.28 + 0.23);
    }
  } catch { /* AudioContext unavailable */ }
}

export default function QuestionView({ question, roundQuestions, round, imageRevealed, timerExpiresAt, scoredTeams, teams }: Props) {
  const categories = roundQuestions ?? [];

  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const soundFiredRef = useRef(false);

  // Submission notification
  const [notification, setNotification] = useState<{ key: number; teamName: string } | null>(null);
  const prevScoredRef = useRef<number[]>(scoredTeams);

  useEffect(() => {
    const prev = new Set(prevScoredRef.current);
    const newIds = scoredTeams.filter(id => !prev.has(id));
    prevScoredRef.current = scoredTeams;
    if (newIds.length === 0) return;
    const team = teams.find(t => t.id === newIds[newIds.length - 1]);
    setNotification({ key: Date.now(), teamName: team?.name ?? 'A team' });
  }, [scoredTeams, teams]);

  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(t);
  }, [notification]);

  useEffect(() => {
    if (!timerExpiresAt) {
      setTimeLeft(null);
      soundFiredRef.current = false;
      return;
    }
    const expiresMs = new Date(timerExpiresAt).getTime();
    function tick() {
      const rem = Math.max(0, Math.ceil((expiresMs - Date.now()) / 1000));
      setTimeLeft(rem);
      if (rem === 0 && !soundFiredRef.current) {
        soundFiredRef.current = true;
        playBeep();
      }
    }
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, [timerExpiresAt]);

  const hasAnswer = !!(question?.answer || question?.answer_image_path);
  const answerRevealed = imageRevealed && hasAnswer;

  return (
    <main className="bg-black text-white min-h-screen flex flex-col selection:bg-purple-600 selection:text-white">
      {/* Top bar */}
      <div className="flex items-start justify-between px-10 pt-8 pb-4 border-b border-neutral-800">
        <div className="flex flex-col gap-2">
          {round !== null && (
            <span className="text-sm font-mono text-neutral-500 uppercase tracking-widest">
              Round {round}
            </span>
          )}
          <div className="flex gap-6">
            {categories.map((q) => (
              <span
                key={q.id}
                className={['text-lg tracking-wide uppercase', categoryClass(q.status)].join(' ')}
              >
                {q.status === 'past' && (
                  <span className="mr-1 no-underline" style={{ textDecoration: 'none' }}>✓ </span>
                )}
                {q.category}
              </span>
            ))}
          </div>
        </div>

        {question && (
          <div className="text-right">
            <span className="text-xs font-mono text-neutral-500 uppercase tracking-widest block mb-1">
              Category
            </span>
            <span className="text-2xl font-bold text-yellow-400 uppercase tracking-wide">
              {question.category}
            </span>
          </div>
        )}
      </div>

      {/* Submission notification */}
      <div className="h-14 flex items-center justify-center px-10">
        {notification && (
          <div key={notification.key} className="animate-reveal flex items-center gap-2 bg-neutral-900 border border-neutral-700 rounded-full px-6 py-2.5 text-lg">
            <span className="text-neutral-400">Team</span>
            <span className="font-bold text-white">{notification.teamName}</span>
            <span className="text-neutral-400">has submitted their answer</span>
          </div>
        )}
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-16 py-8 gap-8 overflow-auto">
        {question ? (
          answerRevealed ? (
            /* Answer-revealed: answer text + image prominent, question minimised */
            <>
              {question.answer && (
                <p className="text-5xl font-bold text-emerald-400 text-center max-w-5xl leading-tight">
                  {question.answer}
                </p>
              )}
              {question.answer_image_path && (
                <div className="w-full max-w-4xl h-80 relative rounded-xl overflow-hidden shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/api/images/${question.answer_image_path}`} aria-hidden alt="" className="absolute inset-0 w-full h-full object-cover blur-2xl scale-110 opacity-70" />
                  <div className="absolute inset-0 bg-black/40" />
                  <div className="relative z-10 w-full h-full flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/images/${question.answer_image_path}`} alt="" className="max-h-full max-w-full object-contain" />
                  </div>
                </div>
              )}
              <p className="text-xl text-neutral-500 text-center max-w-4xl leading-relaxed">
                {question.text}
              </p>
            </>
          ) : (
            /* Question: timer hovers right above the question text */
            <>
              {timeLeft !== null && (
                <div className={timerClass(timeLeft)}>
                  {formatTime(timeLeft)}
                </div>
              )}
              <p className="text-5xl font-semibold leading-snug text-center max-w-5xl">
                {question.text}
              </p>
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
              {question.choices && question.choices.length > 0 && (
                <div className="w-full max-w-4xl grid grid-cols-2 gap-4 mt-2">
                  {question.choices.map((choice, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-4 rounded-xl border border-neutral-700 bg-neutral-900 px-6 py-4"
                    >
                      <span className="text-2xl font-bold text-yellow-400 shrink-0 w-8">
                        {String.fromCharCode(65 + i)}.
                      </span>
                      <span className="text-2xl font-medium text-white leading-snug">
                        {choice}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )
        ) : (
          <p className="text-3xl text-neutral-500">Loading question…</p>
        )}

        {/* Submission count */}
        {teams.length > 0 && (
          <p className="text-neutral-600 text-lg tabular-nums mt-4 shrink-0">
            <span className="text-neutral-400 font-semibold">{scoredTeams.length}</span>
            {' '}of{' '}
            <span className="text-neutral-400 font-semibold">{teams.length}</span>
            {' '}teams submitted
          </p>
        )}
      </div>
    </main>
  );
}
