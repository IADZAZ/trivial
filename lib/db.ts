import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'trivial.db');

declare global {
  // eslint-disable-next-line no-var
  var _db: Database.Database | undefined;
}

// Module-level flag resets on hot-reload so new migrations run against the persisted global._db.
let _migrationsRan = false;

function runMigrations(db: Database.Database): void {
  const migrations = [
    `ALTER TABLE games ADD COLUMN prev_display_mode TEXT`,
    `ALTER TABLE games ADD COLUMN prev_rules_wizard_step INTEGER`,
    `ALTER TABLE games ADD COLUMN prev_active_question_id INTEGER`,
    `ALTER TABLE games ADD COLUMN prev_active_round INTEGER`,
    `ALTER TABLE teams ADD COLUMN players TEXT`,
    `ALTER TABLE questions ADD COLUMN answer TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE questions ADD COLUMN image_path TEXT`,
    `ALTER TABLE questions ADD COLUMN answer_image_path TEXT`,
    `ALTER TABLE games ADD COLUMN image_revealed INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE games ADD COLUMN timer_regular INTEGER`,
    `ALTER TABLE games ADD COLUMN timer_extended INTEGER`,
    `ALTER TABLE games ADD COLUMN timer_expires_at TEXT`,
    `ALTER TABLE questions ADD COLUMN answer_description TEXT NOT NULL DEFAULT ''`,
    `ALTER TABLE games ADD COLUMN scoreboard_revealed_count INTEGER NOT NULL DEFAULT 0`,
    `ALTER TABLE questions ADD COLUMN choices TEXT`,
    `ALTER TABLE games ADD COLUMN tiebreaker_question TEXT`,
    `ALTER TABLE teams ADD COLUMN tiebreaker_placement INTEGER`,
  ];
  for (const sql of migrations) {
    try { db.exec(sql); } catch { /* column already exists */ }
  }
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      status TEXT NOT NULL DEFAULT 'setup',
      display_mode TEXT NOT NULL DEFAULT 'rules_wizard',
      rules_wizard_step INTEGER NOT NULL DEFAULT 0,
      active_question_id INTEGER,
      active_round INTEGER,
      prev_display_mode TEXT,
      prev_rules_wizard_step INTEGER,
      prev_active_question_id INTEGER,
      prev_active_round INTEGER,
      image_revealed INTEGER NOT NULL DEFAULT 0,
      timer_regular INTEGER,
      timer_extended INTEGER,
      timer_expires_at TEXT,
      scoreboard_revealed_count INTEGER NOT NULL DEFAULT 0,
      tiebreaker_question TEXT
    );

    CREATE TABLE IF NOT EXISTS teams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      players TEXT,
      tiebreaker_placement INTEGER,
      UNIQUE(game_id, name),
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      segment TEXT NOT NULL,
      question_number INTEGER,
      category TEXT NOT NULL,
      text TEXT NOT NULL,
      answer TEXT NOT NULL DEFAULT '',
      choices TEXT,
      answer_description TEXT NOT NULL DEFAULT '',
      image_path TEXT,
      answer_image_path TEXT,
      UNIQUE(game_id, position),
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wagers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      team_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      wager INTEGER,
      points_earned INTEGER NOT NULL,
      UNIQUE(game_id, team_id, question_id),
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
      FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tiebreakers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      game_id INTEGER NOT NULL,
      question TEXT,
      correct_answer REAL,
      FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tiebreaker_guesses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tiebreaker_id INTEGER NOT NULL,
      team_id INTEGER NOT NULL,
      guess REAL NOT NULL,
      FOREIGN KEY (tiebreaker_id) REFERENCES tiebreakers(id) ON DELETE CASCADE,
      FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE
    );
  `);
}

export function getDb(): Database.Database {
  if (!global._db) {
    fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    const db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initSchema(db);
    global._db = db;
  }
  if (!_migrationsRan) {
    runMigrations(global._db);
    _migrationsRan = true;
  }
  return global._db;
}
