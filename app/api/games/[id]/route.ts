import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import fs from 'fs';
import path from 'path';

const IMAGES_DIR = path.join(process.cwd(), 'data', 'images');

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const db = getDb();

  const sets: string[] = [];
  const vals: unknown[] = [];

  if ('name' in body) {
    const name = (body.name ?? '').trim();
    if (!name) return NextResponse.json({ error: 'Game name is required' }, { status: 400 });
    sets.push('name = ?');
    vals.push(name);
  }
  if ('timer_regular' in body) {
    sets.push('timer_regular = ?');
    vals.push(body.timer_regular == null || body.timer_regular === '' ? null : Number(body.timer_regular));
  }
  if ('timer_extended' in body) {
    sets.push('timer_extended = ?');
    vals.push(body.timer_extended == null || body.timer_extended === '' ? null : Number(body.timer_extended));
  }

  if (sets.length === 0) return NextResponse.json({ error: 'Nothing to update' }, { status: 400 });

  db.prepare(`UPDATE games SET ${sets.join(', ')} WHERE id = ?`).run(...vals, id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();
  db.prepare(`DELETE FROM games WHERE id = ?`).run(id);
  try { fs.rmSync(path.join(IMAGES_DIR, id), { recursive: true, force: true }); } catch { /* no images */ }
  return NextResponse.json({ ok: true });
}
