import { rankTiebreaker } from '../lib/tiebreaker';

describe('rankTiebreaker', () => {
  test('example from rules: correct=5, A=4, B=3, C=6, D=8 → A(1st), B(2nd), C(3rd), D(4th)', () => {
    const entries = [
      { teamId: 1, guess: 4 }, // A
      { teamId: 2, guess: 3 }, // B
      { teamId: 3, guess: 6 }, // C
      { teamId: 4, guess: 8 }, // D
    ];
    const result = rankTiebreaker(entries, 5);
    const byTeam = Object.fromEntries(result.map((r) => [r.teamId, r]));

    expect(byTeam[1].rank).toBe(1); // A: diff=1, not over
    expect(byTeam[2].rank).toBe(2); // B: diff=2, not over
    expect(byTeam[3].rank).toBe(3); // C: diff=1, over
    expect(byTeam[4].rank).toBe(4); // D: diff=3, over

    expect(byTeam[1].wentOver).toBe(false);
    expect(byTeam[2].wentOver).toBe(false);
    expect(byTeam[3].wentOver).toBe(true);
    expect(byTeam[4].wentOver).toBe(true);
  });

  test('exact match counts as not going over and ranks first', () => {
    const entries = [
      { teamId: 1, guess: 5 }, // exact
      { teamId: 2, guess: 4 }, // under
      { teamId: 3, guess: 6 }, // over
    ];
    const result = rankTiebreaker(entries, 5);
    const byTeam = Object.fromEntries(result.map((r) => [r.teamId, r]));

    expect(byTeam[1].wentOver).toBe(false);
    expect(byTeam[1].rank).toBe(1);
    expect(byTeam[2].rank).toBe(2);
    expect(byTeam[3].rank).toBe(3);
  });

  test('all teams go over — ranked by closeness among themselves', () => {
    const entries = [
      { teamId: 1, guess: 10 }, // diff=5
      { teamId: 2, guess: 8 },  // diff=3
      { teamId: 3, guess: 7 },  // diff=2
    ];
    const result = rankTiebreaker(entries, 5);
    const byTeam = Object.fromEntries(result.map((r) => [r.teamId, r]));

    // All went over; closest to correct (smallest diff) is first
    expect(byTeam[3].rank).toBe(1); // diff=2
    expect(byTeam[2].rank).toBe(2); // diff=3
    expect(byTeam[1].rank).toBe(3); // diff=5

    expect(byTeam[1].wentOver).toBe(true);
    expect(byTeam[2].wentOver).toBe(true);
    expect(byTeam[3].wentOver).toBe(true);
  });

  test('ties at same distance on the same side receive the same rank', () => {
    const entries = [
      { teamId: 1, guess: 3 }, // diff=2, not over (3 <= 5)
      { teamId: 2, guess: 3 }, // diff=2, not over — tied with team 1
      { teamId: 3, guess: 0 }, // diff=5, not over
    ];
    const result = rankTiebreaker(entries, 5);
    const byTeam = Object.fromEntries(result.map((r) => [r.teamId, r]));

    expect(byTeam[1].rank).toBe(1);
    expect(byTeam[2].rank).toBe(1); // tied with team 1
    expect(byTeam[3].rank).toBe(3); // rank 3 (not 2) because two entries are ranked 1
  });

  test('ties on over side receive the same rank', () => {
    const entries = [
      { teamId: 1, guess: 4 }, // diff=1, not over — rank 1
      { teamId: 2, guess: 8 }, // diff=3, over
      { teamId: 3, guess: 8 }, // diff=3, over — tied with team 2
    ];
    const result = rankTiebreaker(entries, 5);
    const byTeam = Object.fromEntries(result.map((r) => [r.teamId, r]));

    expect(byTeam[1].rank).toBe(1);
    expect(byTeam[2].rank).toBe(2);
    expect(byTeam[3].rank).toBe(2);
  });
});
