-- New game types (121, shanghai, halveit) and stored ties.
-- SQLite cannot alter a CHECK constraint, so the games table is rebuilt.
-- game_players and darts reference games with ON DELETE CASCADE. DROP TABLE games performs an
-- implicit DELETE, which cascades if foreign keys are enforced, and D1 may ignore the PRAGMA below.
-- So the child rows are copied to backup tables first and restored afterwards; this is safe
-- whether or not the pragma is honoured.
PRAGMA foreign_keys=OFF;

CREATE TABLE game_players_bak AS SELECT * FROM game_players;
CREATE TABLE darts_bak AS SELECT * FROM darts;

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

-- Restore children: clear whatever survived the drop (nothing if the cascade ran, everything if not).
DELETE FROM game_players;
DELETE FROM darts;
INSERT INTO game_players (game_id, player_id, ord) SELECT game_id, player_id, ord FROM game_players_bak;
INSERT INTO darts (id, game_id, leg, player_id, turn, dart_no, segment, multiplier, score, is_bust, remaining_before)
  SELECT id, game_id, leg, player_id, turn, dart_no, segment, multiplier, score, is_bust, remaining_before FROM darts_bak;

DROP TABLE game_players_bak;
DROP TABLE darts_bak;

PRAGMA foreign_keys=ON;
