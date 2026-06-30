import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question } from '@/lib/types';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { teamId, points } = body as { teamId: unknown; points: unknown };

  if (typeof teamId !== 'number' || typeof points !== 'number') {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  if (!Number.isInteger(points) || points < 0 || points > 6) {
    return NextResponse.json(
      { error: 'Halftime points must be an integer between 0 and 6' },
      { status: 400 }
    );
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

  if (!question || question.segment !== 'halftime') {
    return NextResponse.json(
      { error: 'Current question is not a halftime question' },
      { status: 400 }
    );
  }

  db.prepare(
    `INSERT INTO wagers (game_id, team_id, question_id, wager, points_earned)
     VALUES (?, ?, ?, NULL, ?)
     ON CONFLICT(game_id, team_id, question_id) DO UPDATE SET
       wager = NULL,
       points_earned = excluded.points_earned`
  ).run(id, teamId, question.id, points);

  return NextResponse.json({ ok: true });
}
