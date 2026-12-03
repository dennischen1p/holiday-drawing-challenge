-- Holiday Drawing Challenge database schema.
-- You do NOT need to run this by hand: the app creates these tables
-- automatically on the first request. It is included for reference.

CREATE TABLE IF NOT EXISTS submissions (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL,
  name          TEXT NOT NULL,
  title         TEXT NOT NULL DEFAULT '',
  image_url     TEXT NOT NULL,
  blob_pathname TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT submissions_email_unique UNIQUE (email)
);

-- 'private' or 'public', depending on the kind of Blob store the image was saved in.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS image_access TEXT NOT NULL DEFAULT 'public';

CREATE TABLE IF NOT EXISTS game (
  id                   INTEGER PRIMARY KEY CHECK (id = 1),
  phase                TEXT NOT NULL DEFAULT 'submitting'
                         CHECK (phase IN ('submitting', 'voting', 'closed')),
  prompt               TEXT NOT NULL DEFAULT '',
  winner_submission_id INTEGER REFERENCES submissions(id) ON DELETE SET NULL,
  bonusly_sent         BOOLEAN NOT NULL DEFAULT FALSE,
  closed_at            TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS votes (
  voter_email   TEXT PRIMARY KEY,
  submission_id INTEGER NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS votes_submission_id_idx ON votes (submission_id);

-- Players who have signed in (used for the "number of players" count).
CREATE TABLE IF NOT EXISTS players (
  email     TEXT PRIMARY KEY,
  name      TEXT NOT NULL,
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The single game row (id = 1).
INSERT INTO game (id, phase, prompt, bonusly_sent)
VALUES (1, 'submitting', 'Draw Santa on his day off', FALSE)
ON CONFLICT (id) DO UPDATE SET id = game.id
RETURNING *;
