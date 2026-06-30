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

  const mimeType = file.type;
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) {
    return NextResponse.json({ error: 'Unsupported image type. Use JPEG, PNG, GIF, or WebP.' }, { status: 400 });
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT image_path FROM questions WHERE game_id = ? AND position = ?')
    .get(id, pos) as { image_path: string | null } | undefined;

  // Delete old image file if replacing
  if (existing?.image_path) {
    const oldFile = path.join(IMAGES_DIR, existing.image_path);
    try { fs.unlinkSync(oldFile); } catch { /* already gone */ }
  }

  const gameDir = path.join(IMAGES_DIR, id);
  fs.mkdirSync(gameDir, { recursive: true });

  const filename = `${pos}${ext}`;
  const filePath = path.join(gameDir, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(filePath, buffer);

  const imagePath = `${id}/${filename}`;
  db.prepare('UPDATE questions SET image_path = ? WHERE game_id = ? AND position = ?').run(imagePath, id, pos);

  return NextResponse.json({ image_path: imagePath });
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id, position } = await params;
  const pos = parseInt(position, 10);
  if (isNaN(pos)) {
    return NextResponse.json({ error: 'Invalid position' }, { status: 400 });
  }

  const db = getDb();
  const row = db
    .prepare('SELECT image_path FROM questions WHERE game_id = ? AND position = ?')
    .get(id, pos) as { image_path: string | null } | undefined;

  if (row?.image_path) {
    const filePath = path.join(IMAGES_DIR, row.image_path);
    try { fs.unlinkSync(filePath); } catch { /* already gone */ }
  }

  db.prepare('UPDATE questions SET image_path = NULL WHERE game_id = ? AND position = ?').run(id, pos);

  return NextResponse.json({ ok: true });
}
