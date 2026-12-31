// The rules: checking what comes in, and what goes to Telegram. Nothing here needs Cloudflare, so it can be tested alone.

export const LONGEST = 600; // letters. The website has the same limit
export const COOKIE = "portfolio-chat";

/** Removes invisible characters, but keeps new lines. */
export const clean = (text: string) => text.replace(/(?!\n)[\p{Cc}\p{Cf}\p{Cs}]/gu, "").trim();

/** The visitor's message, or null if something is wrong with it. */
export function readMessage(body: string): string | null {
  const given = parse(body)?.message;
  if (typeof given !== "string") return null;
  const message = clean(given);
  return message && [...message].length <= LONGEST ? message : null;
}

/** The visitor's key: 16 random bytes as 22 letters that are safe in a cookie. */
export function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function readKey(cookies: string | null) {
  for (const part of (cookies ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && /^[A-Za-z0-9_-]{22}$/.test(value ?? "")) return value;
  }
  return null;
}

/** Keeps the key for 400 days, the most that browsers allow. An empty key removes it. */
export function keyCookie(key: string, host: string) {
  const secure = host === "localhost" ? "" : " Secure;"; // Safari refuses Secure on a laptop's http://localhost
  return `${COOKIE}=${key}; HttpOnly;${secure} SameSite=Lax; Path=/api; Max-Age=${key ? 34_560_000 : 0}`;
}

/** A one-way scramble. This is saved, never the thing itself. */
export async function scramble(text: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The internet connection. With IPv6, one home has very many addresses, but the first 64 bits are the same. */
export function connection(ip: string) {
  const old = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (old) return old[1];
  if (!ip.includes(":")) return ip;
  const [start, end] = ip.toLowerCase().split("::");
  const first = start ? start.split(":") : [];
  const last = end ? end.split(":") : [];
  const middle = end === undefined ? [] : Array(Math.max(0, 8 - first.length - last.length)).fill("0");
  return [...first, ...middle, ...last].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

/** Another website must not send messages through a visitor of ours. Browsers say which website is asking. */
export function fromElsewhere(method: string, host: string, headers: Headers) {
  const origin = headers.get("Origin") ?? "";
  if (origin.startsWith("http") && URL.parse(origin)?.host !== host) return true;
  return method !== "GET" && headers.get("Sec-Fetch-Site") === "cross-site";
}

/** Compares without stopping at the first difference, so the time it takes tells nothing. */
export function same(a: string, b: string) {
  let different = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) different |= (a.charCodeAt(i) || 0) ^ b.charCodeAt(i);
  return different === 0;
}

/** Telegram sends this with everything, so nobody else can pretend to be Telegram. It is made from the token. */
export const webhookSecret = (token: string) => scramble(`webhook of ${token}`);

/** The number before the ":" says which bot it is. A new bot may count its messages from 1 again. */
export const phoneId = (token: string, message: number) => `${token.split(":")[0]}/${message}`;

/** What goes to my Telegram. Plain text, so nobody can send me hidden links. */
export function forTelegram(chat: string, message: string, previous?: number) {
  return {
    chat_id: chat,
    text: `New message from your portfolio\n\n${message}`,
    link_preview_options: { is_disabled: true },
    ...(previous && { reply_parameters: { message_id: previous, allow_sending_without_reply: true } }),
  };
}

export type FromTelegram =
  | { kind: "reply"; id: number; to: number; text: string }
  | { kind: "not a reply" }
  | { kind: "seen"; id: number; seen: boolean; button?: string }
  | { kind: "nothing" };

/** What I did in Telegram. "nothing" is for everything else, and for other people: anyone can write to a bot. */
export function readTelegram(body: string, chat: string): FromTelegram {
  const nothing = { kind: "nothing" } as const;
  const given = parse(body);
  const press = given?.callback_query;
  const reaction = given?.message_reaction;
  const message = given?.message ?? press?.message ?? reaction;
  const id = message?.message_id;
  if (!Number.isInteger(id) || !chat || String(message.chat?.id) !== chat) return nothing;

  // New messages have no Seen button any more, but the first ones in my Telegram still do
  if (press) return press.data === "seen" ? { kind: "seen", id, seen: true, button: String(press.id) } : nothing;
  if (reaction) {
    const [before, after] = [reaction.old_reaction, reaction.new_reaction].map(thumbsUp);
    return before === after ? nothing : { kind: "seen", id, seen: after };
  }
  const text = typeof message.text === "string" ? clean(message.text) : "";
  if (text.startsWith("/")) return nothing; // such as /start
  const to = message.reply_to_message?.message_id;
  return text && Number.isInteger(to) ? { kind: "reply", id, to, text } : { kind: "not a reply" };
}

/** Only the start of the emoji counts, because it can have a skin color. */
const thumbsUp = (all: unknown) => Array.isArray(all) && all.some((one) => String(one?.emoji).startsWith("👍"));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parse(body: string): any {
  try {
    const given = JSON.parse(body);
    return given && typeof given === "object" ? given : null;
  } catch {
    return null;
  }
}
