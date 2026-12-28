-- Complete weekly editions are immutable. Only the refresh schedule is updated.
CREATE TABLE IF NOT EXISTS neoji_editions (
  week TEXT PRIMARY KEY NOT NULL,
  body TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS neoji_status (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  checked_at INTEGER NOT NULL,
  due_at INTEGER NOT NULL,
  message TEXT NOT NULL
);
