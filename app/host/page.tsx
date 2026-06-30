import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';
import HostPanel from './HostPanel';

export const dynamic = 'force-dynamic';

export default function HostPage() {
  const db = getDb();
  const activeGame = db
    .prepare(`SELECT * FROM games WHERE status = 'active' ORDER BY created_at DESC LIMIT 1`)
    .get() as Game | undefined;

  return <HostPanel initialActiveGame={activeGame ?? null} />;
}
