import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json() as { keepTeams?: boolean };
  const keepTeams = body.keepTeams === true;

  const db = getDb();

  db.transaction(() => {
    db.prepare('DELETE FROM wagers WHERE game_id = ?').run(id);
    if (!keepTeams) {
      db.prepare('DELETE FROM teams WHERE game_id = ?').run(id);
    }
    db.prepare(`
      UPDATE games SET
        status = 'active',
        display_mode = 'team_registration',
        rules_wizard_step = 0,
        active_question_id = NULL,
        active_round = NULL,
        image_revealed = 0,
        timer_expires_at = NULL,
        prev_display_mode = NULL,
        prev_rules_wizard_step = NULL,
        prev_active_question_id = NULL,
        prev_active_round = NULL
      WHERE id = ?
    `).run(id);
  })();

  return NextResponse.json({ ok: true });
}
