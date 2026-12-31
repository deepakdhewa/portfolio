// The Worker "portfolio-messages". The website passes everything under /api on to it.
//   A visitor writes  -> the database -> my Telegram
//   I reply there     -> /api/telegram -> the database -> the visitor's page
import * as chats from "./chats.ts";
import { connection, forTelegram, fromElsewhere, keyCookie, newKey, phoneId, readKey, readMessage, readTelegram, same, scramble, webhookSecret } from "./rules.ts";

type Env = {
  DB: D1Database;
  SITE: string;
  TELEGRAM: string;
  TELEGRAM_TOKEN?: string; // secret. Never print it, nor an address that has it inside
  TELEGRAM_CHAT?: string; // secret
};

const BIGGEST = 10_000; // bytes in a visitor's request

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/api/telegram" && request.method === "POST") return await fromTelegram(request, env);
      if (url.pathname !== "/api/messages") return problem("there is nothing here.", 404);
      if (fromElsewhere(request.method, url.host, request.headers)) return problem("this only works on our own website.", 403);

      const key = readKey(request.headers.get("Cookie"));
      if (request.method === "GET") return await read(env, url, key);
      if (request.method === "POST") return await write(request, env, ctx, url, key);
      if (request.method === "DELETE") {
        if (key) await chats.forget(env.DB, await scramble(key));
        return answer({ lines: [] }, 200, keyCookie("", url.hostname));
      }
      return problem("this doesn't work here.", 405);
    } catch (error) {
      console.error("Something went wrong:", (error as Error).message);
      return problem("something went wrong. try again in a moment.", 500);
    }
  },

  /** The timer: tries again with messages that Telegram hasn't got yet. */
  async scheduled(_controller, env) {
    let sent = false;
    for (const id of await chats.waiting(env.DB)) sent = (await send(env, id)) || sent;
    if (sent) await listen(env);
    await chats.forgetCounts(env.DB);
  },
} satisfies ExportedHandler<Env>;

async function read(env: Env, url: URL, key: string | null) {
  if (!key) return answer({ lines: [] });
  const lines = await chats.read(env.DB, await scramble(key));
  return answer({ lines }, 200, lines.length ? keyCookie(key, url.hostname) : undefined);
}

async function write(request: Request, env: Env, ctx: ExecutionContext, url: URL, old: string | null) {
  const body = await readBody(request);
  if (body === null) return problem("this message is too big.", 413);
  const message = readMessage(body);
  if (!message) return problem("write a message of up to 600 letters.", 400);
  const who = await scramble(connection(request.headers.get("CF-Connecting-IP") ?? ""));
  if (!(await chats.allowed(env.DB, who))) return problem("too many messages were sent from here. try again in an hour.", 429);

  const key = old ?? newKey();
  const chat = await scramble(key);
  const id = await chats.say(env.DB, chat, message);
  // Answer now and send it in the background, so nobody waits for Telegram
  ctx.waitUntil(send(env, id).then((sent) => (sent ? listen(env) : undefined)));
  return answer({ lines: await chats.read(env.DB, chat) }, 200, keyCookie(key, url.hostname));
}

/** The text of a request, or null if it is too big. It stops reading at the limit, whatever the request says about itself. */
async function readBody(request: Request) {
  if (Number(request.headers.get("Content-Length")) > BIGGEST) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > BIGGEST) return null;
    parts.push(part);
  }
  return new Blob(parts).text();
}

/** Something happened in Telegram. After the secret was right, the answer is always 200, or Telegram sends it again and again. */
async function fromTelegram(request: Request, env: Env) {
  const { TELEGRAM_TOKEN: token, TELEGRAM_CHAT: chat } = env;
  const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
  if (!token || !chat || !same(secret, await webhookSecret(token))) return problem("there is nothing here.", 404);

  // the answer can have a message in it, which the bot then writes to me
  const tell = (text: string) => answer({ method: "sendMessage", chat_id: chat, text });
  try {
    const given = readTelegram(await request.text(), chat);
    if (given.kind === "reply") {
      const delivered = await chats.reply(env.DB, phoneId(token, given.to), phoneId(token, given.id), given.text);
      return delivered ? answer({}) : tell("This was not delivered. The visitor deleted this conversation.");
    }
    if (given.kind === "not a reply") return tell("To answer someone, swipe on their message and write your reply. Only text works.");
    if (given.kind === "seen") {
      const found = await chats.markSeen(env.DB, phoneId(token, given.id), given.seen);
      if (!given.button) return answer({});
      const text = found ? "They can see that you read it." : "The visitor deleted this conversation.";
      return answer({ method: "answerCallbackQuery", callback_query_id: given.button, text });
    }
    return answer({});
  } catch (error) {
    console.error("Telegram told us something, but it went wrong:", (error as Error).message);
    return tell("Something went wrong, and this was not saved. Please try it again.");
  }
}

/** Sends one line to my Telegram. If it doesn't work, the line waits for the timer. */
async function send(env: Env, id: number) {
  const { TELEGRAM_TOKEN: token, TELEGRAM_CHAT: chat } = env;
  if (!token || !chat) {
    console.log("Telegram isn't set up yet, so the message is waiting");
    return false;
  }
  const line = await chats.unsent(env.DB, id, token.split(":")[0]);
  if (!line) return false; // deleted in the meantime, or sent already
  const previous = line.previous ? Number(line.previous.split("/")[1]) : undefined;
  const reply = await telegram(env, "sendMessage", forTelegram(chat, line.text, previous));
  if (!reply) return false;
  await chats.arrived(env.DB, id, phoneId(token, reply.message_id));
  return true;
}

/** Asks Telegram to tell us about my replies. Doing it after every message costs nothing, and repairs itself. */
async function listen(env: Env) {
  await telegram(env, "setWebhook", {
    url: `${env.SITE}/api/telegram`,
    secret_token: await webhookSecret(env.TELEGRAM_TOKEN!),
    allowed_updates: ["message", "message_reaction", "callback_query"],
  });
}

/** Gives Telegram's result, or null. The address has the token inside, so neither it nor the error is ever printed. */
async function telegram(env: Env, what: "sendMessage" | "setWebhook", data: object) {
  let status = "no answer";
  try {
    const reply = await fetch(`${env.TELEGRAM}/bot${env.TELEGRAM_TOKEN}/${what}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20_000), // well before the timer would send it again
    });
    if (reply.status === 200) return (await reply.json<{ result: { message_id: number } }>()).result;
    status = String(reply.status);
    await reply.body?.cancel();
  } catch {}
  console.error(`Telegram did not take ${what}:`, status);
  return null;
}

const problem = (text: string, status: number) => answer({ problem: text }, status);

function answer(data: object, status = 200, cookie?: string) {
  const headers = new Headers({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  if (cookie) headers.set("Set-Cookie", cookie);
  return Response.json(data, { status, headers });
}
