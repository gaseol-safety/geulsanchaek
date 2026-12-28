-- Only the server's verdict is public. Transcripts and recordings never go into D1.
CREATE TABLE IF NOT EXISTS voice_rounds (
  room TEXT NOT NULL,
  seat INTEGER NOT NULL CHECK (seat BETWEEN 1 AND 24),
  week TEXT NOT NULL,
  item TEXT NOT NULL,
  ms INTEGER NOT NULL CHECK (ms BETWEEN 1000 AND 30000),
  stumble INTEGER NOT NULL CHECK (stumble BETWEEN 0 AND 4),
  expires INTEGER NOT NULL,
  PRIMARY KEY (room, seat)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS voice_expiry ON voice_rounds(expires);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS voice_tickets (
  token TEXT PRIMARY KEY NOT NULL,
  week TEXT NOT NULL,
  item TEXT NOT NULL,
  issued INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS ticket_issued ON voice_tickets(issued);
