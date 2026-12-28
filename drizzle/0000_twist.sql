-- Complete weekly editions are immutable. Only the refresh schedule is updated.
CREATE TABLE IF NOT EXISTS twist_editions (
  week TEXT PRIMARY KEY NOT NULL,
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS twist_status (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  checked_at INTEGER NOT NULL,
  due_at INTEGER NOT NULL,
  message TEXT NOT NULL
);


CREATE TABLE IF NOT EXISTS rounds (
 room TEXT NOT NULL,
 seat INTEGER NOT NULL CHECK (seat BETWEEN 1 AND 24),
 week TEXT NOT NULL, item TEXT NOT NULL,
 ms INTEGER NOT NULL CHECK (ms BETWEEN 250 AND 30000),
 stumble INTEGER NOT NULL CHECK (stumble BETWEEN 0 AND 4),
 expires INTEGER NOT NULL,
 PRIMARY KEY (room,seat)
);
CREATE INDEX IF NOT EXISTS round_expiry ON rounds(expires);
