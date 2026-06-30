import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const { count: teamCount } = db
    .prepare('SELECT COUNT(*) as count FROM teams WHERE game_id = ?')
    .get(id) as { count: number };

  const { scoreboard_revealed_count: current } = db
    .prepare('SELECT scoreboard_revealed_count FROM games WHERE id = ?')
    .get(id) as { scoreboard_revealed_count: number };

  const next = Math.min(current + 1, teamCount);
  db.prepare('UPDATE games SET scoreboard_revealed_count = ? WHERE id = ?').run(next, id);

  return NextResponse.json({ ok: true, scoreboard_revealed_count: next });
}
