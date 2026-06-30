import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id) as Game | undefined;
  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  const next = game.image_revealed ? 0 : 1;
  db.prepare('UPDATE games SET image_revealed = ? WHERE id = ?').run(next, id);

  return NextResponse.json({ image_revealed: next === 1 });
}
