-- A link is the only access credential. No names, contact details or free text.
CREATE TABLE IF NOT EXISTS moon_invites (
  id TEXT PRIMARY KEY NOT NULL,
  week TEXT NOT NULL,
  choices TEXT NOT NULL CHECK (json_valid(choices) AND json_array_length(choices) BETWEEN 1 AND 2),
  note INTEGER NOT NULL CHECK (note IN (0,1,2,3)),
  reply INTEGER CHECK (reply IS NULL OR reply = -1 OR (reply IN (0,1) AND reply < json_array_length(choices))),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS moon_invites_expiry ON moon_invites(expires);
