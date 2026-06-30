'use client';

import { TeamScore } from './DisplayClient';

interface Props {
  teams: TeamScore[];
  gameName: string;
}

export default function TeamRegistration({ teams, gameName }: Props) {
  return (
    <main className="bg-black text-white h-screen flex flex-col items-center px-12 pt-12 pb-8">
      <p className="text-neutral-500 text-lg uppercase tracking-widest mb-4 shrink-0">{gameName}</p>
      <h1 className="text-6xl font-black mb-12 shrink-0">Team Registration</h1>

      {teams.length === 0 ? (
        <p className="text-3xl text-neutral-600">Waiting for teams…</p>
      ) : (
        <ul className="flex flex-col gap-4 w-full max-w-2xl overflow-y-auto min-h-0">
          {teams.map((team, i) => (
            <li
              key={team.id}
              className="animate-pop-up flex items-center gap-5 border border-neutral-800 rounded-xl px-7 py-5 shrink-0"
            >
              <span className="text-neutral-600 text-xl font-bold w-8 shrink-0 text-right">{i + 1}.</span>
              <div>
                <p className="text-3xl font-bold">{team.name}</p>
                {team.players && (
                  <p className="text-neutral-400 text-lg mt-1">{team.players}</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
