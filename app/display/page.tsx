export const dynamic = 'force-dynamic';

import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';
import DisplayClient from './DisplayClient';

export default function DisplayPage() {
  const db = getDb();
  const game = db
    .prepare(
      `SELECT * FROM games WHERE status IN ('setup', 'active', 'complete') ORDER BY created_at DESC LIMIT 1`,
    )
    .get() as Game | undefined;
  return <DisplayClient initialGameId={game?.id ?? null} />;
}
