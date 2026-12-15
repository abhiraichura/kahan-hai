-- Loci Family Journey Tracker tables (also auto-created safely on first request in src/journey.js)
CREATE TABLE IF NOT EXISTS watch_shares (
  token TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  trip_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  revoked INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_watch_home_trip ON watch_shares(home_id, trip_id);

CREATE TABLE IF NOT EXISTS watch_logs (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  home_id TEXT NOT NULL,
  trip_id TEXT NOT NULL,
  viewer_name TEXT NOT NULL DEFAULT 'Watcher',
  note TEXT NOT NULL DEFAULT '',
  ua TEXT NOT NULL DEFAULT '',
  viewed_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_watch_logs_trip ON watch_logs(home_id, trip_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS journey_cache (
  cache_key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  fetched_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS abuse_reports (
  id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  trip_id TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
