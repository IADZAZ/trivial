import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game, Question } from '@/lib/types';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const game = db.prepare('SELECT * FROM games WHERE id = ?').get(id) as Game | undefined;
  if (!game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }

  // Teams with cumulative scores (SUM of points_earned)
  const teams = db
    .prepare(
      `SELECT t.id, t.name, t.players, t.tiebreaker_placement, COALESCE(SUM(w.points_earned), 0) as score
       FROM teams t
       LEFT JOIN wagers w ON w.team_id = t.id AND w.game_id = t.game_id
       WHERE t.game_id = ?
       GROUP BY t.id, t.name, t.players, t.tiebreaker_placement
       ORDER BY t.id`
    )
    .all(id) as { id: number; name: string; players: string | null; tiebreaker_placement: number | null; score: number }[];

  // Active question details
  let activeQuestion: {
    id: number;
    segment: string;
    category: string;
    text: string;
    answer: string;
    choices: string[] | null;
    answer_description: string;
    question_number: number | null;
    image_path: string | null;
    answer_image_path: string | null;
  } | null = null;

  if (game.active_question_id) {
    const q = db
      .prepare('SELECT * FROM questions WHERE id = ?')
      .get(game.active_question_id) as (Question & { choices: string | null }) | undefined;
    if (q) {
      activeQuestion = {
        id: q.id,
        segment: q.segment,
        category: q.category,
        text: q.text,
        answer: q.answer,
        choices: q.choices ? (JSON.parse(q.choices) as string[]) : null,
        answer_description: q.answer_description ?? '',
        question_number: q.question_number,
        image_path: q.image_path ?? null,
        answer_image_path: q.answer_image_path ?? null,
      };
    }
  }

  // Round questions — only for question and round_intro modes
  let roundQuestions: Array<{
    id: number;
    position: number;
    question_number: number;
    category: string;
    status: 'past' | 'current' | 'upcoming';
  }> | null = null;

  if (game.display_mode === 'question' || game.display_mode === 'round_intro') {
    const segmentMap: Record<number, string> = {
      1: 'r1', 2: 'r2', 3: 'r3', 4: 'r4', 5: 'r5', 6: 'r6',
    };

    let segment: string | null = null;
    if (game.display_mode === 'question' && activeQuestion) {
      segment = activeQuestion.segment;
    } else if (game.display_mode === 'round_intro' && game.active_round) {
      segment = segmentMap[game.active_round] ?? null;
    }

    if (segment) {
      const qs = db
        .prepare('SELECT * FROM questions WHERE game_id = ? AND segment = ? ORDER BY position')
        .all(id, segment) as Question[];

      if (qs.length > 0) {
        const activePos = activeQuestion
          ? (qs.find((q) => q.id === activeQuestion!.id)?.position ?? null)
          : null;

        roundQuestions = qs.map((q) => ({
          id: q.id,
          position: q.position,
          question_number: q.question_number ?? 0,
          category: q.category,
          status:
            game.display_mode === 'round_intro' || activePos === null
              ? 'upcoming'
              : q.position < activePos
                ? 'past'
                : q.position === activePos
                  ? 'current'
                  : 'upcoming',
        }));
      }
    }
  }

  // Team IDs that already have a wager entry for the current question
  let scoredTeams: number[] = [];
  if (game.active_question_id) {
    const rows = db
      .prepare(
        'SELECT team_id FROM wagers WHERE game_id = ? AND question_id = ?'
      )
      .all(id, game.active_question_id) as { team_id: number }[];
    scoredTeams = rows.map((r) => r.team_id);
  }

  // Wager values already used per team in the current round segment
  // (extension field for host panel duplicate-wager warning; display agent ignores it)
  let usedWagersPerTeam: Record<number, number[]> | null = null;
  if (
    game.display_mode === 'question' &&
    activeQuestion &&
    activeQuestion.segment !== 'halftime' &&
    activeQuestion.segment !== 'final'
  ) {
    const rows = db
      .prepare(
        `SELECT w.team_id, w.wager
         FROM wagers w
         JOIN questions q ON q.id = w.question_id
         WHERE w.game_id = ? AND q.segment = ? AND w.wager IS NOT NULL`
      )
      .all(id, activeQuestion.segment) as { team_id: number; wager: number }[];

    usedWagersPerTeam = {};
    for (const row of rows) {
      if (!usedWagersPerTeam[row.team_id]) {
        usedWagersPerTeam[row.team_id] = [];
      }
      usedWagersPerTeam[row.team_id].push(row.wager);
    }
  }

  // Tiebreaker data — only computed when in tiebreaker mode
  let tiebreaker: { question: string | null; tiedTeamIds: number[] } | null = null;
  if (game.display_mode === 'tiebreaker') {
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
    const tiedScores = new Set(
      [...scoreCounts.entries()].filter(([, c]) => c > 1).map(([s]) => s)
    );
    const tiedTeamIds = top3.filter((t) => tiedScores.has(t.score)).map((t) => t.id);

    tiebreaker = {
      question: (game as Game & { tiebreaker_question: string | null }).tiebreaker_question ?? null,
      tiedTeamIds,
    };
  }

  return NextResponse.json({
    game,
    teams,
    activeQuestion,
    roundQuestions,
    scoredTeams,
    wizardSteps: 4 as const,
    usedWagersPerTeam,
    tiebreaker,
  });
}
