export interface TiebreakerEntry {
  teamId: number;
  guess: number;
}

export interface RankedEntry extends TiebreakerEntry {
  rank: number;
  diff: number;
  wentOver: boolean;
}

export function rankTiebreaker(
  entries: TiebreakerEntry[],
  correctAnswer: number
): RankedEntry[] {
  const withMeta = entries.map((e) => ({
    ...e,
    diff: Math.abs(e.guess - correctAnswer),
    wentOver: e.guess > correctAnswer,
  }));

  const notOver = withMeta
    .filter((e) => !e.wentOver)
    .sort((a, b) => a.diff - b.diff);

  const over = withMeta
    .filter((e) => e.wentOver)
    .sort((a, b) => a.diff - b.diff);

  const ordered = [...notOver, ...over];

  const ranked: RankedEntry[] = [];
  let currentRank = 1;

  for (let i = 0; i < ordered.length; i++) {
    if (
      i > 0 &&
      ordered[i].diff === ordered[i - 1].diff &&
      ordered[i].wentOver === ordered[i - 1].wentOver
    ) {
      // Same rank as previous
      ranked.push({ ...ordered[i], rank: ranked[i - 1].rank });
    } else {
      ranked.push({ ...ordered[i], rank: currentRank });
    }
    currentRank++;
  }

  return ranked;
}
