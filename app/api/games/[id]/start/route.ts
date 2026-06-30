import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const { count: questionCount } = db
    .prepare(`SELECT COUNT(*) as count FROM questions WHERE game_id = ?`)
    .get(id) as { count: number };
  if (questionCount !== 20) {
    return NextResponse.json({ error: 'All 20 questions must be saved before launching' }, { status: 400 });
  }

  const incompleteQuestion = db
    .prepare(
      `SELECT id FROM questions WHERE game_id = ?
       AND (trim(category) = '' OR trim(text) = '' OR trim(answer) = '')
       LIMIT 1`
    )
    .get(id);
  if (incompleteQuestion) {
    return NextResponse.json(
      { error: 'All questions must have a category, question text, and answer' },
      { status: 400 }
    );
  }

  db.prepare(
    `UPDATE games SET status = 'active', display_mode = 'rules_wizard', rules_wizard_step = 0 WHERE id = ?`
  ).run(id);

  return NextResponse.json({ ok: true });
}
