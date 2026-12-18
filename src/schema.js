// Tables for trip links and the free map/place lookups. Also made by migrations/0002_journeys.sql; this makes them on first use
// so an account can always be deleted and the nightly tidy never fails, even if the migration was never run.
let ready = false;
export async function ensureJourneyTables(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS watch_shares (
      token TEXT PRIMARY KEY, home_id TEXT NOT NULL, trip_id TEXT NOT NULL, owner_id TEXT NOT NULL,
      payload TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, revoked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    )`),
    env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_watch_home_trip ON watch_shares(home_id, trip_id)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS watch_logs (
      id TEXT PRIMARY KEY, token TEXT NOT NULL, home_id TEXT NOT NULL, trip_id TEXT NOT NULL,
      viewer_name TEXT NOT NULL DEFAULT 'Watcher', note TEXT NOT NULL DEFAULT '',
      ua TEXT NOT NULL DEFAULT '', viewed_at INTEGER NOT NULL
    )`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_watch_logs_trip ON watch_logs(home_id, trip_id, viewed_at DESC)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS journey_cache (cache_key TEXT PRIMARY KEY, data TEXT NOT NULL, fetched_at INTEGER NOT NULL)`),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS abuse_reports (
      id TEXT PRIMARY KEY, home_id TEXT NOT NULL, user_id TEXT NOT NULL, trip_id TEXT NOT NULL DEFAULT '',
      reason TEXT NOT NULL, details TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
    )`),
  ]);
  ready = true;
}
