CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_me INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE games (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('x01', 'atc')),
  status TEXT NOT NULL CHECK (status IN ('finished', 'abandoned')),
  settings_json TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  winner_player_id TEXT REFERENCES players(id)
);

CREATE TABLE game_players (
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id TEXT NOT NULL REFERENCES players(id),
  ord INTEGER NOT NULL,
  PRIMARY KEY (game_id, player_id)
);

CREATE TABLE darts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_id TEXT NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  leg INTEGER NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id),
  turn INTEGER NOT NULL,
  dart_no INTEGER NOT NULL,
  segment INTEGER NOT NULL,
  multiplier INTEGER NOT NULL,
  score INTEGER NOT NULL,
  is_bust INTEGER NOT NULL DEFAULT 0,
  remaining_before INTEGER
);

CREATE INDEX idx_darts_player ON darts(player_id);
CREATE INDEX idx_darts_game ON darts(game_id);
