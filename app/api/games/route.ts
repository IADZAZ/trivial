import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';

export async function GET() {
  const db = getDb();
  const game = db
    .prepare(`SELECT * FROM games WHERE status = 'active' ORDER BY created_at DESC LIMIT 1`)
    .get() as Game | undefined;
  return NextResponse.json({ game: game ?? null });
}

export async function POST(req: Request) {
  const body = await req.json();
  const name = (body.name ?? '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Game name is required' }, { status: 400 });
  }
  const db = getDb();
  const result = db.prepare(`INSERT INTO games (name) VALUES (?)`).run(name);
  const game = db.prepare(`SELECT * FROM games WHERE id = ?`).get(result.lastInsertRowid) as Game;
  return NextResponse.json({ game });
}
