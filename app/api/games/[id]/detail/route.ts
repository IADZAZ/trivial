import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question, Wager } from '@/lib/types';

interface TeamWithScore {
  id: number;
  name: string;
  score: number;
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const game = db.prepare(`SELECT * FROM games WHERE id = ?`).get(id) as Game | undefined;
  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  const teams = db
    .prepare(
      `SELECT t.id, t.name, COALESCE(SUM(w.points_earned), 0) as score
       FROM teams t
       LEFT JOIN wagers w ON w.team_id = t.id AND w.game_id = ?
       WHERE t.game_id = ?
       GROUP BY t.id
       ORDER BY score DESC`
    )
    .all(id, id) as TeamWithScore[];

  const questions = db
    .prepare(`SELECT * FROM questions WHERE game_id = ? ORDER BY position`)
    .all(id) as Question[];

  const wagers = db
    .prepare(`SELECT * FROM wagers WHERE game_id = ?`)
    .all(id) as Wager[];

  return NextResponse.json({ game, teams, questions, wagers });
}
