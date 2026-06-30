import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Team } from '@/lib/types';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const teams = db.prepare(`SELECT * FROM teams WHERE game_id = ? ORDER BY id`).all(id) as Team[];
  return NextResponse.json({ teams });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const name = (body.name ?? '').trim();
  const players = (body.players ?? '').trim() || null;
  if (!name) {
    return NextResponse.json({ error: 'Team name is required' }, { status: 400 });
  }
  const db = getDb();
  const { count } = db
    .prepare(`SELECT COUNT(*) as count FROM teams WHERE game_id = ?`)
    .get(id) as { count: number };
  if (count >= 20) {
    return NextResponse.json({ error: 'Maximum 20 teams allowed' }, { status: 400 });
  }
  try {
    const result = db
      .prepare(`INSERT INTO teams (game_id, name, players) VALUES (?, ?, ?)`)
      .run(id, name, players);
    const team = db.prepare(`SELECT * FROM teams WHERE id = ?`).get(result.lastInsertRowid) as Team;
    return NextResponse.json({ team });
  } catch (e: unknown) {
    if ((e as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return NextResponse.json({ error: 'A team with that name already exists' }, { status: 400 });
    }
    throw e;
  }
}
