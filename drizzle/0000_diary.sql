CREATE TABLE entries (id TEXT PRIMARY KEY, visitor TEXT NOT NULL, author TEXT NOT NULL, mood TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE replies (id TEXT PRIMARY KEY, entry TEXT NOT NULL REFERENCES entries(id), author TEXT NOT NULL, body TEXT NOT NULL, parent TEXT REFERENCES replies(id), at TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE likes (entry TEXT NOT NULL REFERENCES entries(id), visitor TEXT NOT NULL, PRIMARY KEY (entry, visitor));
--> statement-breakpoint
CREATE INDEX replies_entry ON replies(entry, at);
--> statement-breakpoint
CREATE INDEX entries_at ON entries(at DESC);
