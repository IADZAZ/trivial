import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Question } from '@/lib/types';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM questions WHERE game_id = ? ORDER BY position`)
    .all(id) as (Question & { choices: string | null })[];
  const questions = rows.map((q) => ({
    ...q,
    choices: q.choices ? (JSON.parse(q.choices) as string[]) : null,
  }));
  return NextResponse.json({ questions });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { questions } = body;

  if (!Array.isArray(questions) || questions.length !== 20) {
    return NextResponse.json({ error: 'Exactly 20 questions required' }, { status: 400 });
  }

  const db = getDb();
  const upsert = db.prepare(`
    INSERT INTO questions (game_id, position, segment, question_number, category, text, answer, choices, answer_description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(game_id, position) DO UPDATE SET
      category = excluded.category,
      text = excluded.text,
      answer = excluded.answer,
      choices = excluded.choices,
      answer_description = excluded.answer_description
  `);

  db.transaction(() => {
    for (const q of questions) {
      const choicesJson = Array.isArray(q.choices) && q.choices.length > 0
        ? JSON.stringify(q.choices)
        : null;
      upsert.run(id, q.position, q.segment, q.question_number ?? null, q.category, q.text, q.answer ?? '', choicesJson, q.answer_description ?? '');
    }
  })();

  return NextResponse.json({ ok: true });
}
