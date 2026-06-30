type Props = {
  step: number;
  totalSteps: number;
};

const STEPS: { title: string; content: string }[] = [
  {
    title: 'Round Structure',
    content:
      '6 rounds of 3 questions. Each round, your team must wager 1, 3, and 5 points (first half) or 2, 4, and 6 points (second half) — one wager per question, each value used exactly once.',
  },
  {
    title: 'Wagering',
    content:
      'Before each question, decide how many points to risk. Get it right = earn your wager. Get it wrong = earn 0. You must use each wager value exactly once per round — plan ahead!',
  },
  {
    title: 'Halftime',
    content:
      "At halftime, there's one question worth up to 6 points. Partial credit is awarded — no all-or-nothing here.",
  },
  {
    title: 'Final Question',
    content:
      'The final question: wager up to 15 points or your current score (whichever is lower). All-or-nothing — correct earns your wager, wrong costs it.',
  },
];

export default function RulesWizard({ step, totalSteps }: Props) {
  const current = STEPS[step] ?? STEPS[0];
  const safeStep = Math.max(0, Math.min(step, totalSteps - 1));

  return (
    <main className="bg-black text-white min-h-screen flex flex-col px-16 py-12">
      {/* Header */}
      <div className="flex items-baseline gap-6 mb-4">
        <h1 className="text-5xl font-black tracking-wide">How to Play</h1>
        <span className="text-xl text-neutral-500">
          Step {safeStep + 1} of {totalSteps}
        </span>
      </div>

      {/* Step content */}
      <div className="flex-1 flex flex-col justify-center max-w-4xl mx-auto w-full">
        <h2 className="text-4xl font-bold text-yellow-400 mb-10">{current.title}</h2>
        <p className="text-3xl leading-relaxed text-neutral-100">{current.content}</p>
      </div>

      {/* Step dots */}
      <div className="flex justify-center gap-4 mt-8">
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div
            key={i}
            className={[
              'w-4 h-4 rounded-full transition-colors',
              i < safeStep
                ? 'bg-neutral-500'
                : i === safeStep
                  ? 'bg-yellow-400'
                  : 'bg-neutral-700',
            ].join(' ')}
          />
        ))}
      </div>
    </main>
  );
}
