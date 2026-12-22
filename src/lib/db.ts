import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

type GlobalWithDb = typeof globalThis & { __morphDb?: DatabaseSync };

export function databasePath(): string {
  return process.env.DATABASE_PATH || path.join(process.cwd(), "data", "morph.db");
}

function migrate(db: DatabaseSync): void {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      prompt TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'discover',
      accent TEXT NOT NULL DEFAULT '#FF5B2B',
      icon TEXT NOT NULL DEFAULT 'sparkles',
      is_sample INTEGER NOT NULL DEFAULT 0,
      analysis TEXT,
      blueprint TEXT,
      plan_version INTEGER NOT NULL DEFAULT 0,
      plan_approved_at TEXT,
      current_revision_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      category TEXT NOT NULL,
      question TEXT NOT NULL,
      why TEXT NOT NULL,
      type TEXT NOT NULL,
      options TEXT NOT NULL DEFAULT '[]',
      placeholder TEXT,
      required INTEGER NOT NULL DEFAULT 1,
      answer TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS features (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      key TEXT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT NOT NULL,
      acceptance TEXT NOT NULL DEFAULT '[]',
      included INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'planned',
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS revisions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      version INTEGER NOT NULL,
      label TEXT NOT NULL,
      summary TEXT NOT NULL,
      html TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'building',
      source TEXT NOT NULL DEFAULT 'initial',
      parent_revision_id TEXT,
      qa TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS work_items (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      source TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      target_selector TEXT,
      target_label TEXT,
      target_text TEXT,
      target_rect TEXT,
      severity TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'open',
      revision_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      revision_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'queued',
      progress INTEGER NOT NULL DEFAULT 0,
      step TEXT NOT NULL DEFAULT '',
      events TEXT NOT NULL DEFAULT '[]',
      error TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_states (
      project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
      state TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      detail TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS publications (
      project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
      slug TEXT NOT NULL UNIQUE,
      host TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'pending',
      provider TEXT NOT NULL DEFAULT 'aliyun',
      record_id TEXT,
      target TEXT,
      last_error TEXT,
      published_at TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_questions_project ON questions(project_id, sort);
    CREATE INDEX IF NOT EXISTS idx_features_project ON features(project_id, sort);
    CREATE INDEX IF NOT EXISTS idx_revisions_project ON revisions(project_id, version);
    CREATE INDEX IF NOT EXISTS idx_work_items_project ON work_items(project_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_jobs_project ON jobs(project_id, status);
    CREATE INDEX IF NOT EXISTS idx_events_project ON events(project_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_publications_host ON publications(host);
  `);
}

export function getDb(): DatabaseSync {
  const g = globalThis as GlobalWithDb;
  if (g.__morphDb) return g.__morphDb;
  const file = databasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  migrate(db);
  g.__morphDb = db;
  return db;
}

export function qAll<T>(sql: string, params: Array<string | number | null> = []): T[] {
  return getDb().prepare(sql).all(...params) as unknown as T[];
}

export function qOne<T>(sql: string, params: Array<string | number | null> = []): T | null {
  const row = getDb().prepare(sql).get(...params) as unknown as T | undefined;
  return row ?? null;
}

export function qRun(sql: string, params: Array<string | number | null> = []): void {
  getDb().prepare(sql).run(...params);
}

export function closeDb(): void {
  const g = globalThis as GlobalWithDb;
  if (g.__morphDb) {
    g.__morphDb.close();
    delete g.__morphDb;
  }
}
