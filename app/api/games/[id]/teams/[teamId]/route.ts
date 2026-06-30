import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; teamId: string }> }
) {
  const { id, teamId } = await params;
  const db = getDb();
  db.prepare(`DELETE FROM teams WHERE id = ? AND game_id = ?`).run(teamId, id);
  return NextResponse.json({ ok: true });
}
