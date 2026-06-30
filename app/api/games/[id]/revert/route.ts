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
  if (!game.prev_display_mode) {
    return NextResponse.json({ error: 'Nothing to revert' }, { status: 400 });
  }

  db.prepare(
    `UPDATE games
     SET display_mode = prev_display_mode,
         rules_wizard_step = COALESCE(prev_rules_wizard_step, rules_wizard_step),
         active_question_id = prev_active_question_id,
         active_round = prev_active_round,
         status = 'active',
         image_revealed = 0,
         timer_expires_at = NULL,
         scoreboard_revealed_count = 0,
         prev_display_mode = NULL,
         prev_rules_wizard_step = NULL,
         prev_active_question_id = NULL,
         prev_active_round = NULL
     WHERE id = ?`
  ).run(id);

  return NextResponse.json({ ok: true });
}
