CREATE TABLE chat_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chat_hash TEXT NOT NULL,           -- SHA-256 of the visitor's key. The key itself is never saved
  at INTEGER NOT NULL,               -- seconds, from the server's clock
  developer INTEGER NOT NULL,        -- 1 for my reply, 0 for the visitor
  text TEXT NOT NULL,
  phone_id TEXT,                     -- "<bot id>/<message_id>" in Telegram. Empty on a visitor's line: not sent yet
  seen INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX chat_lines_chat ON chat_lines (chat_hash, id);
CREATE UNIQUE INDEX chat_lines_phone ON chat_lines (phone_id) WHERE phone_id IS NOT NULL;
CREATE INDEX chat_lines_waiting ON chat_lines (at) WHERE developer = 0 AND phone_id IS NULL;

CREATE TABLE sent (                  -- only for the limits. The timer deletes rows older than a day
  who TEXT NOT NULL,                 -- SHA-256 of the internet connection
  at INTEGER NOT NULL
);
CREATE INDEX sent_at ON sent (at);
