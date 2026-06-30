'use client';

type Props = {
  question: string | null;
  tiedTeams: { id: number; name: string; score: number }[];
};

export default function TiebreakerView({ question, tiedTeams }: Props) {
  return (
    <main className="bg-black text-white min-h-screen flex flex-col selection:bg-purple-600 selection:text-white">
      {/* Header */}
      <div className="px-10 pt-8 pb-6 border-b border-neutral-800">
        <span className="text-sm font-mono text-neutral-500 uppercase tracking-widest">
          Tiebreaker
        </span>
        <div className="flex gap-6 mt-2">
          {tiedTeams.map((t) => (
            <span key={t.id} className="text-lg font-bold text-yellow-400 uppercase tracking-wide">
              {t.name}
            </span>
          ))}
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col items-center justify-center px-16 py-8 gap-8">
        {question ? (
          <p className="text-5xl font-semibold leading-snug text-center max-w-5xl">
            {question}
          </p>
        ) : (
          <p className="text-3xl text-neutral-600">Tiebreaker incoming…</p>
        )}
      </div>
    </main>
  );
}
