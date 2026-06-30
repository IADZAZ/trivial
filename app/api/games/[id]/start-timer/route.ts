import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question } from '@/lib/types';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id) as Game | undefined;
  if (!game) return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  if (!game.active_question_id) return NextResponse.json({ error: 'No active question' }, { status: 400 });

  const q = db.prepare('SELECT * FROM questions WHERE id = ?').get(game.active_question_id) as Question | undefined;
  const isExtended = q?.segment === 'halftime' || q?.segment === 'final';
  const duration = isExtended ? game.timer_extended : game.timer_regular;

  if (!duration || duration <= 0) {
    return NextResponse.json({ error: 'Timer not configured for this question type' }, { status: 400 });
  }

  const expiresAt = new Date(Date.now() + duration * 1000).toISOString();
  db.prepare('UPDATE games SET timer_expires_at = ? WHERE id = ?').run(expiresAt, id);

  return NextResponse.json({ ok: true, timer_expires_at: expiresAt });
}
