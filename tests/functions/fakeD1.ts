// In-memory D1 stand-in backed by real SQLite (node:sqlite) with the real migrations,
// so constraints such as the unique name index are exercised for real.
import { DatabaseSync } from 'node:sqlite'
import m1 from '../../migrations/0001_init.sql?raw'
import m2 from '../../migrations/0002_unique_player_names.sql?raw'
import m3 from '../../migrations/0003_game_types.sql?raw'

export type FakeStmt = {
  sql: string
  bind: (...a: unknown[]) => FakeStmt
  first: () => Promise<Record<string, unknown> | null>
  all: () => Promise<{ results: Record<string, unknown>[] }>
  run: () => Promise<{ success: true }>
  exec: () => void
}

export function fakeD1() {
  const db = new DatabaseSync(':memory:')
  db.exec(m1)
  db.exec(m2)
  db.exec(m3)
  const stmt = (sql: string, args: unknown[] = []): FakeStmt => ({
    sql,
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => (db.prepare(sql).run(...args), { success: true }),
    exec: () => void db.prepare(sql).run(...args),
  })
  const D1 = {
    prepare: (sql: string) => stmt(sql),
    // D1 batches are atomic
    batch: async (stmts: FakeStmt[]) => {
      db.exec('BEGIN')
      try {
        for (const s of stmts) s.exec()
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      return []
    },
  }
  return { D1, db }
}
