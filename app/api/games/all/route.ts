import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import fs from 'fs';
import path from 'path';

const IMAGES_DIR = path.join(process.cwd(), 'data', 'images');

export async function DELETE() {
  const db = getDb();
  db.prepare(`DELETE FROM games`).run();
  try { fs.rmSync(IMAGES_DIR, { recursive: true, force: true }); } catch { /* no images */ }
  return NextResponse.json({ ok: true });
}
