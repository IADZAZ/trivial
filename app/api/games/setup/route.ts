import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Game } from '@/lib/types';

export async function GET() {
  const db = getDb();
  const games = db
    .prepare(`SELECT * FROM games WHERE status = 'setup' ORDER BY created_at DESC`)
    .all() as Game[];
  return NextResponse.json({ games });
}
