import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const databasePath = resolve(process.env.RESTART_DATA_DIR || "data", "restart-os.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });
const database = new DatabaseSync(databasePath);
database.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");

export function applyMigrations() {
  database.exec("CREATE TABLE IF NOT EXISTS _restart_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  const migrationDir = resolve("drizzle");
  const applied = database.prepare("SELECT name FROM _restart_migrations WHERE name = ?");
  const record = database.prepare("INSERT INTO _restart_migrations (name, applied_at) VALUES (?, ?)");
  let count = 0;
  for (const name of readdirSync(migrationDir).filter((name) => name.endsWith(".sql")).sort()) {
    if (applied.get(name)) continue;
    database.exec("BEGIN IMMEDIATE");
    try {
      database.exec(readFileSync(resolve(migrationDir, name), "utf8"));
      record.run(name, new Date().toISOString());
      database.exec("COMMIT");
      count++;
    } catch (error) {
      database.exec("ROLLBACK");
      throw error;
    }
  }
  return count;
}

applyMigrations();

function resultMeta(info = {}) {
  return { changes: Number(info.changes || 0), last_row_id: Number(info.lastInsertRowid || 0), duration: 0 };
}

class LocalStatement {
  constructor(sql, bindings = []) { this.sql = sql; this.bindings = bindings; }
  bind(...bindings) { return new LocalStatement(this.sql, bindings.map((value) => value === undefined ? null : value)); }
  execute() {
    const statement = database.prepare(this.sql);
    if (statement.columns().length) {
      const results = statement.all(...this.bindings).map((row) => ({ ...row }));
      return { success: true, results, meta: resultMeta() };
    }
    return { success: true, results: [], meta: resultMeta(statement.run(...this.bindings)) };
  }
  async run() { return this.execute(); }
  async all() { return this.execute(); }
  async first(column) {
    const row = database.prepare(this.sql).get(...this.bindings);
    return row ? column ? row[column] ?? null : { ...row } : null;
  }
  async raw(options = {}) {
    const statement = database.prepare(this.sql);
    statement.setReturnArrays(true);
    const rows = statement.all(...this.bindings);
    return options.columnNames ? [statement.columns().map((column) => column.name), ...rows] : rows;
  }
}

export const env = {
  DB: {
    prepare(sql) { return new LocalStatement(sql); },
    async batch(statements) {
      database.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map((statement) => statement.execute());
        database.exec("COMMIT");
        return results;
      } catch (error) {
        database.exec("ROLLBACK");
        throw error;
      }
    },
    async exec(sql) { database.exec(sql); return { count: 1, duration: 0 }; },
  },
  ...Object.fromEntries(["MODEL_API_KEY", "MODEL_BASE_URL", "MODEL_NAME", "APP_ACCESS_CODE", "SESSION_SECRET"].map((key) => [key, process.env[key]])),
};
