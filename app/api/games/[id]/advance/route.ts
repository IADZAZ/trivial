import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question, DisplayMode, GameStatus } from '@/lib/types';

const SEGMENT_MAP: Record<number, string> = {
  1: 'r1', 2: 'r2', 3: 'r3', 4: 'r4', 5: 'r5', 6: 'r6',
};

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
  if (game.status !== 'active') {
    return NextResponse.json({ error: 'Game is not active' }, { status: 400 });
  }

  // Mutable next-state
  let newMode: DisplayMode = game.display_mode;
  let newStep: number = game.rules_wizard_step;
  let newActiveQuestionId: number | null = game.active_question_id;
  let newActiveRound: number | null = game.active_round;
  let newStatus: GameStatus = game.status;

  switch (game.display_mode) {
    // ── Rules wizard ───────────────────────────────────────────────────────────
    case 'rules_wizard': {
      if (game.rules_wizard_step < 3) {
        newStep = game.rules_wizard_step + 1;
      } else {
        newMode = 'team_registration';
      }
      break;
    }

    // ── Team registration ──────────────────────────────────────────────────────
    case 'team_registration': {
      const { count } = db
        .prepare('SELECT COUNT(*) as count FROM teams WHERE game_id = ?')
        .get(id) as { count: number };
      if (count === 0) {
        return NextResponse.json(
          { error: 'Add at least one team before starting gameplay' },
          { status: 400 }
        );
      }
      newMode = 'round_intro';
      newActiveRound = 1;
      break;
    }

    // ── Round intro ────────────────────────────────────────────────────────────
    case 'round_intro': {
      const segment = game.active_round ? SEGMENT_MAP[game.active_round] : null;
      if (!segment) {
        return NextResponse.json({ error: 'Invalid state: no active round' }, { status: 400 });
      }
      const firstQ = db
        .prepare(
          'SELECT * FROM questions WHERE game_id = ? AND segment = ? ORDER BY position LIMIT 1'
        )
        .get(id, segment) as Question | undefined;
      if (!firstQ) {
        return NextResponse.json({ error: 'No questions found for this round' }, { status: 500 });
      }
      newMode = 'question';
      newActiveQuestionId = firstQ.id;
      break;
    }

    // ── Question ───────────────────────────────────────────────────────────────
    case 'question': {
      if (!game.active_question_id) {
        return NextResponse.json({ error: 'No active question' }, { status: 400 });
      }
      const currentQ = db
        .prepare('SELECT * FROM questions WHERE id = ?')
        .get(game.active_question_id) as Question | undefined;
      if (!currentQ) {
        return NextResponse.json({ error: 'Active question not found' }, { status: 500 });
      }

      // Is there a next question in the same segment?
      const nextQ = db
        .prepare(
          'SELECT * FROM questions WHERE game_id = ? AND segment = ? AND position > ? ORDER BY position LIMIT 1'
        )
        .get(id, currentQ.segment, currentQ.position) as Question | undefined;

      if (nextQ) {
        newActiveQuestionId = nextQ.id;
      } else {
        newActiveQuestionId = null;
        const seg = currentQ.segment;
        if (seg === 'r1') {
          newMode = 'round_intro';
          newActiveRound = 2;
        } else if (seg === 'r2') {
          newMode = 'round_intro';
          newActiveRound = 3;
        } else if (seg === 'r3') {
          // Show scoreboard before halftime
          newMode = 'scoreboard';
        } else if (seg === 'halftime') {
          // Skip scoreboard, go straight to second half
          newMode = 'round_intro';
          newActiveRound = 4;
        } else if (seg === 'r4') {
          newMode = 'round_intro';
          newActiveRound = 5;
        } else if (seg === 'r5') {
          newMode = 'round_intro';
          newActiveRound = 6;
        } else if (seg === 'r6') {
          // Show scoreboard before final question
          newMode = 'scoreboard';
        } else if (seg === 'final') {
          // Check for ties in top-3 positions before going to final scoreboard
          type TeamRow = { id: number; score: number };
          const teamScores = db.prepare(
            `SELECT t.id, COALESCE(SUM(w.points_earned), 0) as score
             FROM teams t
             LEFT JOIN wagers w ON w.team_id = t.id AND w.game_id = t.game_id
             WHERE t.game_id = ?
             GROUP BY t.id
             ORDER BY score DESC`
          ).all(id) as TeamRow[];

          const ranked = teamScores.map((team) => ({
            ...team,
            rank: teamScores.filter((t) => t.score > team.score).length + 1,
          }));

          const top3 = ranked.filter((t) => t.rank <= 3);
          const scoreCounts = new Map<number, number>();
          for (const t of top3) scoreCounts.set(t.score, (scoreCounts.get(t.score) ?? 0) + 1);
          const hasTie = [...scoreCounts.values()].some((c) => c > 1);

          if (hasTie) {
            newMode = 'tiebreaker';
          } else {
            newStatus = 'complete';
            newMode = 'scoreboard';
          }
        }
      }
      break;
    }

    // ── Scoreboard ─────────────────────────────────────────────────────────────
    case 'scoreboard': {
      if (game.active_round === 3) {
        const halftimeQ = db
          .prepare(
            'SELECT * FROM questions WHERE game_id = ? AND segment = ? ORDER BY position LIMIT 1'
          )
          .get(id, 'halftime') as Question | undefined;
        if (!halftimeQ) {
          return NextResponse.json({ error: 'Halftime question not found' }, { status: 500 });
        }
        newMode = 'question';
        newActiveQuestionId = halftimeQ.id;
        newActiveRound = null;
      } else if (game.active_round === 6) {
        const finalQ = db
          .prepare(
            'SELECT * FROM questions WHERE game_id = ? AND segment = ? ORDER BY position LIMIT 1'
          )
          .get(id, 'final') as Question | undefined;
        if (!finalQ) {
          return NextResponse.json({ error: 'Final question not found' }, { status: 500 });
        }
        newMode = 'question';
        newActiveQuestionId = finalQ.id;
        newActiveRound = null;
      }
      // status === 'complete': no advance
      break;
    }
  }

  db.prepare(
    `UPDATE games
     SET display_mode = ?,
         rules_wizard_step = ?,
         active_question_id = ?,
         active_round = ?,
         status = ?,
         image_revealed = 0,
         timer_expires_at = NULL,
         scoreboard_revealed_count = 0,
         prev_display_mode = ?,
         prev_rules_wizard_step = ?,
         prev_active_question_id = ?,
         prev_active_round = ?
     WHERE id = ?`
  ).run(
    newMode, newStep, newActiveQuestionId, newActiveRound, newStatus,
    game.display_mode, game.rules_wizard_step, game.active_question_id, game.active_round,
    id
  );

  return NextResponse.json({
    ok: true,
    display_mode: newMode,
    active_round: newActiveRound,
    active_question_id: newActiveQuestionId,
  });
}
