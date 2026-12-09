-- New game types (121, shanghai, halveit) and stored ties.
-- SQLite cannot alter a CHECK constraint, so the games table is rebuilt.
-- foreign_keys is OFF so dropping games does not cascade into game_players/darts.
PRAGMA foreign_keys=OFF;

CREATE TABLE games_new (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('x01', 'atc', '121', 'shanghai', 'halveit')),
  status TEXT NOT NULL CHECK (status IN ('finished', 'abandoned')),
  settings_json TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  winner_player_id TEXT REFERENCES players(id),
  -- JSON array of tied player ids; NULL = not stored (old rows, or no tie)
  tied_player_ids TEXT NULL
);

INSERT INTO games_new (id, type, status, settings_json, started_at, finished_at, winner_player_id)
  SELECT id, type, status, settings_json, started_at, finished_at, winner_player_id FROM games;

DROP TABLE games;
ALTER TABLE games_new RENAME TO games;

PRAGMA foreign_keys=ON;
