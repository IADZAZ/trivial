import { RoundQuestion } from './DisplayClient';

type Props = {
  round: number | null;
  questions: RoundQuestion[] | null;
};

function wagerHint(round: number | null): string {
  if (round === null) return '';
  return round <= 3 ? 'Wagers: 1 · 3 · 5' : 'Wagers: 2 · 4 · 6';
}

export default function RoundIntro({ round, questions }: Props) {
  const categories = (questions ?? []).map((q) => q.category);

  return (
    <main className="bg-black text-white min-h-screen flex flex-col items-center justify-center px-12 py-16 gap-12">
      {/* Round title */}
      <div className="text-center">
        <h1 className="text-8xl font-black tracking-widest uppercase">
          Round {round ?? '—'}
        </h1>
        {round !== null && (
          <p className="text-2xl text-neutral-400 mt-4 tracking-widest">
            {wagerHint(round)}
          </p>
        )}
      </div>

      {/* Categories */}
      {categories.length > 0 && (
        <div className="flex flex-col items-center gap-6 w-full max-w-3xl">
          {categories.map((cat, idx) => (
            <div
              key={idx}
              className="w-full text-center border border-neutral-700 rounded-xl py-6 px-8"
            >
              <span className="text-4xl font-bold tracking-wide uppercase">{cat}</span>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
