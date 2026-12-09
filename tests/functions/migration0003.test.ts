// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import m1 from '../../migrations/0001_init.sql?raw'
import m2 from '../../migrations/0002_unique_player_names.sql?raw'
import m3 from '../../migrations/0003_game_types.sql?raw'

// The rebuild must not lose child rows even when the PRAGMA is ignored (as D1 may do):
// run it with foreign keys enforced and the PRAGMA lines stripped.
describe('migration 0003 data safety', () => {
  const run = (sql: string) => {
    const db = new DatabaseSync(':memory:')
    db.exec('PRAGMA foreign_keys=ON')
    db.exec(m1)
    db.exec(m2)
    db.exec("INSERT INTO players (id, name) VALUES ('a','A'), ('b','B')")
    db.exec(
      "INSERT INTO games VALUES ('g1','atc','finished','{\"bullFinish\":true}','s','f','a'), ('g2','x01','abandoned','{}','s','f',NULL)",
    )
    db.exec("INSERT INTO game_players VALUES ('g1','a',0), ('g1','b',1), ('g2','a',0)")
    db.exec(`INSERT INTO darts (id, game_id, leg, player_id, turn, dart_no, segment, multiplier, score, is_bust, remaining_before)
             VALUES (7,'g1',1,'a',1,1,20,3,60,0,NULL), (9,'g1',1,'b',1,1,5,1,5,0,NULL), (12,'g2',1,'a',1,1,1,1,1,1,501)`)
    db.exec(sql)
    return db
  }
  const count = (db: DatabaseSync, from: string) => (db.prepare(`SELECT count(*) c FROM ${from}`).get() as { c: number }).c

  for (const [label, sql] of [
    ['as written', m3],
    ['with PRAGMA lines stripped', m3.replace(/^PRAGMA .*$/gm, '')],
  ] as const) {
    it(`keeps all rows and cascade works (${label})`, () => {
      const db = run(sql)
      expect([count(db, 'games'), count(db, 'game_players'), count(db, 'darts')]).toEqual([2, 3, 3])
      expect(db.prepare('SELECT * FROM darts WHERE id = 9').get()).toMatchObject({
        game_id: 'g1', player_id: 'b', segment: 5, multiplier: 1, score: 5, remaining_before: null,
      })
      expect(db.prepare('SELECT * FROM darts WHERE id = 12').get()).toMatchObject({ is_bust: 1, remaining_before: 501 })
      expect(db.prepare("SELECT tied_player_ids t, settings_json s FROM games WHERE id='g1'").get()).toMatchObject({
        t: null, s: '{"bullFinish":true}',
      })
      expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([])
      expect(count(db, "sqlite_master WHERE name LIKE '%_bak'")).toBe(0)
      // the rebuilt table still cascades and accepts a new game type
      db.exec('PRAGMA foreign_keys=ON')
      db.exec("DELETE FROM games WHERE id='g1'")
      expect([count(db, 'game_players'), count(db, 'darts')]).toEqual([1, 1])
      db.exec("INSERT INTO games (id,type,status,settings_json,started_at,finished_at) VALUES ('g3','halveit','finished','{}','s','f')")
    })
  }
})
