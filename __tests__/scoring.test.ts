import {
  getValidWagers,
  calcScore,
  finalWagerCap,
  isWagerUsedInRound,
} from '@/lib/scoring';

describe('getValidWagers', () => {
  it('returns [1, 3, 5] for first-half rounds', () => {
    expect(getValidWagers('r1')).toEqual([1, 3, 5]);
    expect(getValidWagers('r2')).toEqual([1, 3, 5]);
    expect(getValidWagers('r3')).toEqual([1, 3, 5]);
  });

  it('returns [2, 4, 6] for second-half rounds', () => {
    expect(getValidWagers('r4')).toEqual([2, 4, 6]);
    expect(getValidWagers('r5')).toEqual([2, 4, 6]);
    expect(getValidWagers('r6')).toEqual([2, 4, 6]);
  });

  it('returns [] for halftime and final', () => {
    expect(getValidWagers('halftime')).toEqual([]);
    expect(getValidWagers('final')).toEqual([]);
  });
});

describe('isWagerUsedInRound', () => {
  it('returns false when no wagers exist', () => {
    expect(isWagerUsedInRound([], 3)).toBe(false);
  });

  it('detects a duplicate wager value in the round', () => {
    const existing = [{ wager: 3 }, { wager: null }];
    expect(isWagerUsedInRound(existing, 3)).toBe(true);
  });

  it('returns false when value was not used', () => {
    const existing = [{ wager: 1 }, { wager: 5 }];
    expect(isWagerUsedInRound(existing, 3)).toBe(false);
  });

  it('ignores null wager entries (halftime rows)', () => {
    const existing = [{ wager: null }, { wager: null }];
    expect(isWagerUsedInRound(existing, 1)).toBe(false);
  });
});

describe('calcScore', () => {
  it('returns 0 for empty wager list', () => {
    expect(calcScore([])).toBe(0);
  });

  it('sums points_earned correctly', () => {
    const wagers = [
      { points_earned: 5 },
      { points_earned: 0 },
      { points_earned: 3 },
    ];
    expect(calcScore(wagers)).toBe(8);
  });

  it('handles a realistic full-game scenario', () => {
    // r1: wager 5 correct, wager 3 incorrect, wager 1 correct = 6
    // halftime: 4 pts = 4
    // r4: wager 6 correct, wager 4 incorrect, wager 2 correct = 8
    // total = 18
    const wagers = [
      { points_earned: 5 },
      { points_earned: 0 },
      { points_earned: 1 },
      { points_earned: 4 },
      { points_earned: 6 },
      { points_earned: 0 },
      { points_earned: 2 },
    ];
    expect(calcScore(wagers)).toBe(18);
  });
});

describe('finalWagerCap', () => {
  it('caps at 15 when score is above 15', () => {
    expect(finalWagerCap(20)).toBe(15);
    expect(finalWagerCap(84)).toBe(15);
  });

  it('caps at current score when score is below 15', () => {
    expect(finalWagerCap(10)).toBe(10);
    expect(finalWagerCap(0)).toBe(0);
  });

  it('returns 15 when score is exactly 15', () => {
    expect(finalWagerCap(15)).toBe(15);
  });
});
