-- Player names are unique, ignoring case and surrounding whitespace.
-- Note: SQLite's lower() folds ASCII letters only; the API trims names before storing.
CREATE UNIQUE INDEX idx_players_name_unique ON players (lower(trim(name)));
