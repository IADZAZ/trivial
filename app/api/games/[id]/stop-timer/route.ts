import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare('UPDATE games SET timer_expires_at = NULL WHERE id = ?').run(id);
  return NextResponse.json({ ok: true });
}
