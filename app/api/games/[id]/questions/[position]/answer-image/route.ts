import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import fs from 'fs';
import path from 'path';

const IMAGES_DIR = path.join(process.cwd(), 'data', 'images');

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

type Params = { params: Promise<{ id: string; position: string }> };

export async function POST(req: Request, { params }: Params) {
  const { id, position } = await params;
  const pos = parseInt(position, 10);
  if (isNaN(pos)) {
    return NextResponse.json({ error: 'Invalid position' }, { status: 400 });
  }

  const formData = await req.formData();
  const file = formData.get('image');
  if (!file || typeof file === 'string') {
    return NextResponse.json({ error: 'No image provided' }, { status: 400 });
  }

  const ext = MIME_TO_EXT[file.type];
  if (!ext) {
    return NextResponse.json({ error: 'Unsupported image type. Use JPEG, PNG, GIF, or WebP.' }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT answer_image_path FROM questions WHERE game_id = ? AND position = ?')
    .get(id, pos) as { answer_image_path: string | null } | undefined;

  if (existing?.answer_image_path) {
    try { fs.unlinkSync(path.join(IMAGES_DIR, existing.answer_image_path)); } catch { /* already gone */ }
  }

  const gameDir = path.join(IMAGES_DIR, id);
  fs.mkdirSync(gameDir, { recursive: true });

  const filename = `a${pos}${ext}`;
  const filePath = path.join(gameDir, filename);
  fs.writeFileSync(filePath, Buffer.from(await file.arrayBuffer()));

  const imagePath = `${id}/${filename}`;
  db.prepare('UPDATE questions SET answer_image_path = ? WHERE game_id = ? AND position = ?').run(imagePath, id, pos);

  return NextResponse.json({ answer_image_path: imagePath });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id, position } = await params;
  const pos = parseInt(position, 10);
  if (isNaN(pos)) {
    return NextResponse.json({ error: 'Invalid position' }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare('SELECT answer_image_path FROM questions WHERE game_id = ? AND position = ?')
    .get(id, pos) as { answer_image_path: string | null } | undefined;

  if (row?.answer_image_path) {
    try { fs.unlinkSync(path.join(IMAGES_DIR, row.answer_image_path)); } catch { /* already gone */ }
  }

  db.prepare('UPDATE questions SET answer_image_path = NULL WHERE game_id = ? AND position = ?').run(id, pos);

  return NextResponse.json({ ok: true });
}
