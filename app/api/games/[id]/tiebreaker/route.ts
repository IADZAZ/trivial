import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';

// Sets the tiebreaker question text shown on the display screen.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id) as Game | undefined;
  if (!game) return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  if (game.display_mode !== 'tiebreaker') {
    return NextResponse.json({ error: 'Game is not in tiebreaker mode' }, { status: 400 });
  }

  const { question } = (await req.json()) as { question?: string };
  db.prepare('UPDATE games SET tiebreaker_question = ? WHERE id = ?').run(question ?? null, id);

  return NextResponse.json({ ok: true });
}
