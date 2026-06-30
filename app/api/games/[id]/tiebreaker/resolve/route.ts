import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { rankTiebreaker, TiebreakerEntry } from '@/lib/tiebreaker';
import { Game } from '@/lib/types';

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

  const body = (await req.json()) as {
    question: string;
    correctAnswer: number;
    guesses: TiebreakerEntry[];
  };

  const { question, correctAnswer, guesses } = body;
  if (!question || typeof correctAnswer !== 'number' || !Array.isArray(guesses) || guesses.length === 0) {
    return NextResponse.json({ error: 'question, correctAnswer, and guesses are required' }, { status: 400 });
  }

  const rankings = rankTiebreaker(guesses, correctAnswer);

  db.transaction(() => {
    // Persist the tiebreaker record and guesses
    const { lastInsertRowid: tiebreakerId } = db
      .prepare('INSERT INTO tiebreakers (game_id, question, correct_answer) VALUES (?, ?, ?)')
      .run(id, question, correctAnswer);

    const insertGuess = db.prepare(
      'INSERT INTO tiebreaker_guesses (tiebreaker_id, team_id, guess) VALUES (?, ?, ?)'
    );
    for (const g of guesses) {
      insertGuess.run(tiebreakerId, g.teamId, g.guess);
    }

    // Write tiebreaker_placement to each participating team
    const updatePlacement = db.prepare(
      'UPDATE teams SET tiebreaker_placement = ? WHERE id = ? AND game_id = ?'
    );
    for (const r of rankings) {
      updatePlacement.run(r.rank, r.teamId, id);
    }

    // Advance the game to final scoreboard
    db.prepare(
      `UPDATE games
       SET status = 'complete',
           display_mode = 'scoreboard',
           scoreboard_revealed_count = 0,
           tiebreaker_question = NULL,
           image_revealed = 0,
           timer_expires_at = NULL,
           prev_display_mode = display_mode,
           prev_rules_wizard_step = rules_wizard_step,
           prev_active_question_id = active_question_id,
           prev_active_round = active_round
       WHERE id = ?`
    ).run(id);
  })();

  return NextResponse.json({ ok: true, rankings });
}
