-- Kahan Hai, connected. The server stores sealed (encrypted) content and the few plain facts it needs to
-- deliver it: who belongs to which home, when a reminder is due, which kind of thing a record is.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  phone_hash TEXT NOT NULL UNIQUE,      -- keyed hash of the number; the number itself is never stored
  pub TEXT,                             -- public key (JWK, JSON)
  wrapped_priv TEXT,                    -- private key sealed with the recovery code (the server cannot open it)
  home_slots INTEGER NOT NULL DEFAULT 1,
  slots_until INTEGER,                  -- extra homes last until this time
  tz INTEGER NOT NULL DEFAULT 330,      -- minutes east of UTC, for "every day at 8 pm"
  wrap_opt INTEGER NOT NULL DEFAULT 0,  -- evening summary push
  wrap_day TEXT,
  created_at INTEGER NOT NULL
);
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device TEXT,
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE otps (
  phone_hash TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER NOT NULL
);
CREATE TABLE ratelimit (k TEXT PRIMARY KEY, n INTEGER NOT NULL, reset_at INTEGER NOT NULL);

CREATE TABLE homes (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name_ct TEXT NOT NULL,                -- home name, sealed
  ver INTEGER NOT NULL DEFAULT 1,       -- current home key version
  plan TEXT NOT NULL DEFAULT 'free',
  plan_until INTEGER,
  trial_used INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX homes_owner ON homes(owner_id);
CREATE TABLE members (
  home_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,                   -- owner | adult | child | elder
  status TEXT NOT NULL DEFAULT 'active',-- active | pending
  needs_key INTEGER NOT NULL DEFAULT 0, -- signed in on a new phone and needs the family to share the key again
  pending_name TEXT,                    -- only while waiting for approval
  profile_ct TEXT,                      -- name and colour, sealed
  joined_at INTEGER NOT NULL,
  PRIMARY KEY (home_id, user_id)
);
CREATE INDEX members_user ON members(user_id);
CREATE TABLE home_keys (
  home_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  ver INTEGER NOT NULL,
  wrapped TEXT NOT NULL,                -- the home key sealed to this person's public key
  wrapper_pub TEXT NOT NULL,
  PRIMARY KEY (home_id, user_id, ver)
);
CREATE TABLE invites (
  id TEXT PRIMARY KEY,
  home_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  role TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  uses INTEGER NOT NULL DEFAULT 0,
  max_uses INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE seq (home_id TEXT PRIMARY KEY, n INTEGER NOT NULL);

CREATE TABLE records (
  home_id TEXT NOT NULL,
  id TEXT NOT NULL,
  kind TEXT NOT NULL,                   -- room | thing | memory | reminder | rsvp | place
  owner_id TEXT NOT NULL,
  aud TEXT NOT NULL DEFAULT 'home',     -- home | me | comma-separated people
  ct TEXT NOT NULL,                     -- the sealed content
  wraps TEXT,                           -- per-person sealed keys when the audience is a few people
  ver INTEGER NOT NULL DEFAULT 1,
  meta TEXT,                            -- tiny plain hints: repeat rule, custom room flag
  due INTEGER,                          -- when to nudge (ms)
  to_user TEXT,                         -- who to nudge
  fired_at INTEGER,
  nag_at INTEGER,
  nag_left INTEGER NOT NULL DEFAULT 0,
  acked_at INTEGER,
  rev INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (home_id, id)
);
CREATE INDEX records_rev ON records(home_id, rev);
CREATE INDEX records_due ON records(due) WHERE due IS NOT NULL AND deleted = 0;
CREATE INDEX records_nag ON records(nag_at) WHERE nag_left > 0;

CREATE TABLE acks (home_id TEXT NOT NULL, rec_id TEXT NOT NULL, user_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (home_id, rec_id, at));
CREATE TABLE messages (
  home_id TEXT NOT NULL, id TEXT NOT NULL, sender TEXT NOT NULL, ts INTEGER NOT NULL,
  ver INTEGER NOT NULL DEFAULT 1, ct TEXT NOT NULL,
  PRIMARY KEY (home_id, id)
);
CREATE INDEX messages_ts ON messages(home_id, ts);
CREATE TABLE blobs (
  id TEXT PRIMARY KEY, home_id TEXT NOT NULL, owner_id TEXT NOT NULL, aud TEXT NOT NULL DEFAULT 'home',
  size INTEGER NOT NULL, data BLOB NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX blobs_home ON blobs(home_id);
CREATE TABLE pushsubs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX pushsubs_user ON pushsubs(user_id);
CREATE TABLE live (home_id TEXT NOT NULL, user_id TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 1, ct TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (home_id, user_id));
CREATE TABLE visits (home_id TEXT NOT NULL, user_id TEXT NOT NULL, day TEXT NOT NULL, ver INTEGER NOT NULL DEFAULT 1, ct TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (home_id, user_id, day));
CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
