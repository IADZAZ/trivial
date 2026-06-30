import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question } from '@/lib/types';
import { getValidWagers, isWagerUsedInRound, finalWagerCap, calcScore } from '@/lib/scoring';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { teamId, wager, correct } = body as {
    teamId: unknown;
    wager: unknown;
    correct: unknown;
  };

  if (typeof teamId !== 'number' || typeof wager !== 'number' || typeof correct !== 'boolean') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const db = getDb();

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id) as Game | undefined;
  if (!game || game.status !== 'active') {
    return NextResponse.json({ error: 'Game not found or not active' }, { status: 404 });
  }
  if (!game.active_question_id) {
    return NextResponse.json({ error: 'No active question' }, { status: 400 });
  }

  const question = db
    .prepare('SELECT * FROM questions WHERE id = ?')
    .get(game.active_question_id) as Question | undefined;
  if (!question) {
    return NextResponse.json({ error: 'Active question not found' }, { status: 500 });
  }

  if (question.segment === 'halftime') {
    return NextResponse.json(
      { error: 'Use the /halftime endpoint for halftime scoring' },
      { status: 400 }
    );
  }

  const validWagers = getValidWagers(question.segment);

  if (validWagers.length > 0) {
    // Regular round validation
    if (!validWagers.includes(wager)) {
      return NextResponse.json(
        { error: `Invalid wager. Valid values for this round: ${validWagers.join(', ')}` },
        { status: 400 }
      );
    }

    // Duplicate wager check — look at other questions in this segment
    const usedRows = db
      .prepare(
        `SELECT w.wager FROM wagers w
         JOIN questions q ON q.id = w.question_id
         WHERE w.game_id = ? AND w.team_id = ? AND q.segment = ? AND q.id != ? AND w.wager IS NOT NULL`
      )
      .all(id, teamId, question.segment, question.id) as { wager: number }[];

    if (isWagerUsedInRound(usedRows, wager)) {
      return NextResponse.json(
        { error: `Team has already used wager value ${wager} in this round` },
        { status: 400 }
      );
    }
  } else if (question.segment === 'final') {
    // Final question: validate wager cap
    const allWagers = db
      .prepare('SELECT points_earned FROM wagers WHERE game_id = ? AND team_id = ?')
      .all(id, teamId) as { points_earned: number }[];
    const currentScore = calcScore(allWagers);
    const cap = finalWagerCap(currentScore);

    if (wager < 0 || wager > cap) {
      return NextResponse.json(
        { error: `Final wager must be between 0 and ${cap} (min(15, current score))` },
        { status: 400 }
      );
    }
  }

  // Final question: incorrect answer forfeits the wager (negative points)
  const pointsEarned = correct ? wager : (question.segment === 'final' ? -wager : 0);

  db.prepare(
    `INSERT INTO wagers (game_id, team_id, question_id, wager, points_earned)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(game_id, team_id, question_id) DO UPDATE SET
       wager = excluded.wager,
       points_earned = excluded.points_earned`
  ).run(id, teamId, question.id, wager, pointsEarned);

  return NextResponse.json({ ok: true });
}
