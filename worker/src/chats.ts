// Everything that is read from the database or written to it.

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
const AN_HOUR = 20; // messages from one internet connection
const A_DAY = 200; // messages from everybody together
const SHOWN = 100; // lines, the newest ones

export type Line = { id: number; at: number; developer: number; text: string; seen: number };

export const now = () => Math.floor(Date.now() / 1000);

/** Checks and counts in one step, so many clicks at the same time can't get around the limit. */
export async function allowed(db: D1Database, who: string) {
  const { results } = await db
    .prepare(
      `INSERT INTO sent (who, at) SELECT ?1, ?2
       WHERE (SELECT count(*) FROM sent WHERE at > ?3 AND who = ?1) < ?4
         AND (SELECT count(*) FROM sent WHERE at > ?5) < ?6 RETURNING at`,
    )
    .bind(who, now(), now() - HOUR, AN_HOUR, now() - DAY, A_DAY)
    .all();
  return results.length > 0;
}

/** Saves what a visitor wrote. Gives the line's number. */
export async function say(db: D1Database, chat: string, text: string) {
  const line = await db
    .prepare("INSERT INTO chat_lines (chat_hash, at, developer, text) VALUES (?, ?, 0, ?) RETURNING id")
    .bind(chat, now(), text)
    .first<{ id: number }>();
  return line!.id;
}

export async function read(db: D1Database, chat: string) {
  const { results } = await db
    .prepare("SELECT id, at, developer, text, seen FROM chat_lines WHERE chat_hash = ? ORDER BY id DESC LIMIT ?")
    .bind(chat, SHOWN)
    .all<Line>();
  return results.reverse();
}

/** Also deletes a message that still waits to be sent. */
export const forget = (db: D1Database, chat: string) => db.prepare("DELETE FROM chat_lines WHERE chat_hash = ?").bind(chat).run();

/** A line that isn't in Telegram yet, and the newest message of its conversation there. */
export const unsent = (db: D1Database, id: number, bot: string) =>
  db
    .prepare(
      `SELECT text, (SELECT before.phone_id FROM chat_lines before
         WHERE before.chat_hash = line.chat_hash AND before.phone_id LIKE ?2 ORDER BY before.id DESC LIMIT 1) AS previous
       FROM chat_lines line WHERE id = ?1 AND developer = 0 AND phone_id IS NULL`,
    )
    .bind(id, `${bot}/%`)
    .first<{ text: string; previous: string | null }>();

/** What the timer tries again. The newest minute is left out, because those are being sent right now. */
export async function waiting(db: D1Database) {
  const { results } = await db
    .prepare("SELECT id FROM chat_lines WHERE developer = 0 AND phone_id IS NULL AND at BETWEEN ? AND ? ORDER BY at, id LIMIT 10")
    .bind(now() - 3 * DAY, now() - 60)
    .all<{ id: number }>();
  return results.map((line) => line.id);
}

export const arrived = (db: D1Database, id: number, phone: string) =>
  db.prepare("UPDATE OR IGNORE chat_lines SET phone_id = ? WHERE id = ?").bind(phone, id).run();

/**
 * My reply. `to` can be the visitor's message, or an older reply of mine. Says if the conversation is still there.
 * Who answers has read it, so everything up to that message counts as seen.
 */
export async function reply(db: D1Database, to: string, phone: string, text: string) {
  const found = await db.prepare("SELECT id, chat_hash FROM chat_lines WHERE phone_id = ?").bind(to).first<{ id: number; chat_hash: string }>();
  if (!found) return false;
  // Telegram sometimes sends the same reply twice. It is only saved once
  await db.batch([
    db
      .prepare("INSERT OR IGNORE INTO chat_lines (chat_hash, at, developer, text, phone_id) VALUES (?, ?, 1, ?, ?)")
      .bind(found.chat_hash, now(), text, phone),
    // a line without a phone_id isn't in my Telegram yet, so I can't have read it
    db
      .prepare("UPDATE chat_lines SET seen = 1 WHERE chat_hash = ? AND id <= ? AND developer = 0 AND phone_id IS NOT NULL")
      .bind(found.chat_hash, found.id),
  ]);
  return true;
}

/** Says if the message is still there. */
export async function markSeen(db: D1Database, phone: string, seen: boolean) {
  const { results } = await db
    .prepare("UPDATE chat_lines SET seen = ? WHERE phone_id = ? AND developer = 0 RETURNING id")
    .bind(Number(seen), phone)
    .all();
  return results.length > 0;
}

export const forgetCounts = (db: D1Database) => db.prepare("DELETE FROM sent WHERE at <= ?").bind(now() - DAY).run();
