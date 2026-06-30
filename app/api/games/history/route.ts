import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

interface GameSummary {
  id: number;
  name: string;
  created_at: string;
  status: string;
  teamCount: number;
  questionCount: number;
}

export async function GET() {
  const db = getDb();
  const games = db
    .prepare(
      `SELECT g.id, g.name, g.created_at, g.status,
              COUNT(DISTINCT t.id) as teamCount,
              COUNT(DISTINCT q.id) as questionCount
       FROM games g
       LEFT JOIN teams t ON t.game_id = g.id
       LEFT JOIN questions q ON q.game_id = g.id
       GROUP BY g.id
       ORDER BY g.created_at DESC`
    )
    .all() as GameSummary[];
  return NextResponse.json({ games });
}
