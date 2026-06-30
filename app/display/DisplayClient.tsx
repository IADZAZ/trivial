'use client';

import { useEffect, useRef, useState } from 'react';
import RulesWizard from './RulesWizard';
import RoundIntro from './RoundIntro';
import QuestionView from './QuestionView';
import Scoreboard from './Scoreboard';
import TeamRegistration from './TeamRegistration';
import TiebreakerView from './TiebreakerView';

export type ActiveQuestion = {
  id: number;
  segment: string;
  category: string;
  text: string;
  answer: string;
  choices?: string[] | null;
  question_number: number | null;
  image_path?: string | null;
  answer_image_path?: string | null;
};

export type RoundQuestion = {
  id: number;
  position: number;
  question_number: number;
  category: string;
  status: 'past' | 'current' | 'upcoming';
};

export type TeamScore = {
  id: number;
  name: string;
  players?: string | null;
  score: number;
  tiebreaker_placement?: number | null;
};

export type GameState = {
  game: {
    id: number;
    name: string;
    status: 'setup' | 'active' | 'complete';
    display_mode: 'rules_wizard' | 'team_registration' | 'round_intro' | 'question' | 'scoreboard' | 'tiebreaker';
    rules_wizard_step: number;
    active_question_id: number | null;
    active_round: number | null;
    image_revealed: boolean;
    timer_regular: number | null;
    timer_extended: number | null;
    timer_expires_at: string | null;
    scoreboard_revealed_count: number;
  };
  teams: TeamScore[];
  activeQuestion: ActiveQuestion | null;
  roundQuestions: RoundQuestion[] | null;
  scoredTeams: number[];
  wizardSteps: number;
  tiebreaker: { question: string | null; tiedTeamIds: number[] } | null;
};

type Props = {
  initialGameId: number | null;
};

function FullscreenButton() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    function onChange() { setIsFullscreen(!!document.fullscreenElement); }
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  function toggle() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  return (
    <button
      onClick={toggle}
      title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      className="fixed bottom-5 right-5 z-50 rounded-lg p-2.5 text-white opacity-20 hover:opacity-90 hover:bg-black/50 transition-all duration-200"
    >
      {isFullscreen ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/>
          <path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>
        </svg>
      ) : (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/>
          <path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>
        </svg>
      )}
    </button>
  );
}

export default function DisplayClient({ initialGameId }: Props) {
  const gameIdRef = useRef<number | null>(initialGameId);
  const [state, setState] = useState<GameState | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        let id = gameIdRef.current;

        if (id === null) {
          const res = await fetch('/api/games');
          if (!res.ok) return;
          const data = await res.json();
          if (!data.game) return;
          id = data.game.id as number;
          gameIdRef.current = id;
        }

        const res = await fetch(`/api/games/${id}/state`);
        if (!res.ok) return;
        const data: GameState = await res.json();
        if (!cancelled) {
          setState(data);
        }
      } catch {
        // Network error — keep polling
      }
    }

    poll();
    const interval = setInterval(poll, 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function renderContent() {
    if (!state) {
      return (
        <main className="bg-black text-white min-h-screen flex items-center justify-center">
          <p className="text-3xl text-neutral-500">Waiting for game to start…</p>
        </main>
      );
    }

    const { game, teams, activeQuestion, roundQuestions } = state;

    switch (game.display_mode) {
      case 'rules_wizard':
        return (
          <RulesWizard
            step={game.rules_wizard_step}
            totalSteps={state.wizardSteps}
          />
        );
      case 'team_registration':
        return <TeamRegistration teams={teams} gameName={game.name} />;
      case 'round_intro':
        return <RoundIntro round={game.active_round} questions={roundQuestions} />;
      case 'question':
        return (
          <QuestionView
            question={activeQuestion}
            roundQuestions={roundQuestions}
            round={game.active_round}
            imageRevealed={game.image_revealed}
            timerExpiresAt={game.timer_expires_at}
            scoredTeams={state.scoredTeams}
            teams={teams}
          />
        );
      case 'tiebreaker': {
        const tiedTeams = (state.tiebreaker?.tiedTeamIds ?? [])
          .map((tid) => teams.find((t) => t.id === tid))
          .filter((t): t is TeamScore => t != null);
        return (
          <TiebreakerView
            question={state.tiebreaker?.question ?? null}
            tiedTeams={tiedTeams}
          />
        );
      }
      case 'scoreboard':
        return (
          <Scoreboard
            teams={teams}
            round={game.active_round}
            gameName={game.name}
            isFinal={game.status === 'complete'}
            revealedCount={game.scoreboard_revealed_count}
          />
        );
      default:
        return (
          <main className="bg-black text-white min-h-screen flex items-center justify-center">
            <p className="text-3xl text-neutral-500">Waiting for game to start…</p>
          </main>
        );
    }
  }

  return (
    <>
      {renderContent()}
      <FullscreenButton />
    </>
  );
}
