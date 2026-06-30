/** Pure scoring helpers — no DB access, safe to import on client and server */

/** Valid wager values for a given segment */
export function getValidWagers(segment: string): number[] {
  switch (segment) {
    case 'r1':
    case 'r2':
    case 'r3':
      return [1, 3, 5];
    case 'r4':
    case 'r5':
    case 'r6':
      return [2, 4, 6];
    default:
      return [];
  }
}

/** Sum of points_earned across an array of wager records */
export function calcScore(wagers: { points_earned: number }[]): number {
  return wagers.reduce((sum, w) => sum + w.points_earned, 0);
}

/** Maximum wager allowed for the final question */
export function finalWagerCap(currentScore: number): number {
  return Math.min(15, currentScore);
}

/**
 * Returns true if wagerValue is already present in existingWagers.
 * Used to detect duplicate wager usage within a round.
 */
export function isWagerUsedInRound(
  existingWagers: { wager: number | null }[],
  wagerValue: number
): boolean {
  return existingWagers.some((w) => w.wager === wagerValue);
}

/** Map a 1-based round number to its segment string */
export function roundToSegment(round: number): string | null {
  const map: Record<number, string> = {
    1: 'r1',
    2: 'r2',
    3: 'r3',
    4: 'r4',
    5: 'r5',
    6: 'r6',
  };
  return map[round] ?? null;
}
