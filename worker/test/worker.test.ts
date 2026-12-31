// Runs the real Worker on this computer, with its own empty database and a pretend Telegram. Nothing goes online.
import assert from "node:assert/strict";
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, beforeEach, test } from "node:test";

const TOKEN = "123456789:an-invented-token-only-for-these-tests";
const ME = 7;
const SECRET = createHash("sha256").update(`webhook of ${TOKEN}`).digest("hex");
const PORT = 8791;
const SITE = `http://localhost:${PORT}`;
const folder = new URL("..", import.meta.url).pathname;
const place = mkdtempSync(join(tmpdir(), "portfolio-messages-"));

type Sent = { text: string; reply_markup?: object; message_id: number; reply_parameters?: { message_id: number }; parse_mode?: string };
let sent: Sent[] = [];
let hooks: { url: string; secret_token: string; allowed_updates: string[] }[] = [];
let down = false;
let number = 100;
const telegram = createServer(async (request, response) => {
  let body = "";
  for await (const part of request) body += part;
  if (down || !request.url!.startsWith(`/bot${TOKEN}/`)) return response.writeHead(502).end("{}");
  let result: unknown = true;
  if (request.url!.endsWith("/sendMessage")) sent.push((result = { ...JSON.parse(body), message_id: ++number }) as Sent);
  else hooks.push(JSON.parse(body));
  response.end(JSON.stringify({ ok: true, result }));
});

let worker: ChildProcess;
let logs = "";
let db: DatabaseSync;
const count = (table: string) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n;

before(async () => {
  await new Promise<void>((done) => telegram.listen(0, "127.0.0.1", done));
  const address = `http://127.0.0.1:${(telegram.address() as { port: number }).port}`;
  const wrangler = join(folder, "node_modules/.bin/wrangler");
  const env = { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" };
  execFileSync(wrangler, ["d1", "migrations", "apply", "portfolio-messages", "--local", "--persist-to", place], { cwd: folder, env, stdio: "pipe" });
  const vars = { TELEGRAM: address, SITE, TELEGRAM_TOKEN: TOKEN, TELEGRAM_CHAT: String(ME) };
  worker = spawn(
    wrangler,
    ["dev", "--port", String(PORT), "--inspector-port", "0", "--test-scheduled", "--persist-to", place, ...Object.entries(vars).flatMap(([name, value]) => ["--var", `${name}:${value}`])],
    { cwd: folder, env, detached: true },
  );
  for (const out of [worker.stdout!, worker.stderr!]) out.on("data", (text) => (logs += text));
  await until(async () => (await fetch(`${SITE}/api/messages`).catch(() => null))?.ok, 40_000);
  const files = join(place, "v3/d1/miniflare-D1DatabaseObject");
  db = new DatabaseSync(join(files, readdirSync(files).find((name) => name.endsWith(".sqlite") && !name.startsWith("metadata"))!), { timeout: 3000 });
});

after(() => {
  db?.close();
  if (worker?.pid) process.kill(-worker.pid);
  telegram.close();
  rmSync(place, { recursive: true, force: true });
});

beforeEach(() => {
  down = false;
  sent = [];
  hooks = [];
  db.exec("DELETE FROM chat_lines; DELETE FROM sent");
});

async function until(ready: () => unknown, longest = 5000) {
  for (const end = Date.now() + longest; Date.now() < end; await new Promise((done) => setTimeout(done, 40))) if (await ready()) return;
  assert.fail(`Waited too long.\n${logs.slice(-1500)}`);
}

/** A browser: it keeps the cookie. */
function visitor() {
  let cookie = "";
  const ask = async (method: string, body?: string, headers: Record<string, string> = {}) => {
    const reply = await fetch(`${SITE}/api/messages`, { method, body, headers: { ...(cookie && { Cookie: cookie }), ...headers } });
    const set = reply.headers.get("Set-Cookie");
    if (set) cookie = set.includes("Max-Age=0") ? "" : set.split(";")[0];
    return { status: reply.status, headers: reply.headers, set, ...((await reply.json()) as { lines: { text: string; developer: number; seen: number }[]; problem: string }) };
  };
  return {
    ask,
    key: () => cookie.split("=")[1],
    say: (message: string) => ask("POST", JSON.stringify({ message })),
    /** Writes, and waits until it is in Telegram. Gives its number there. */
    async arrive(message: string) {
      const before = sent.length;
      assert.equal((await this.say(message)).status, 200);
      await until(() => sent.length > before);
      const { message_id } = sent.at(-1)!;
      await until(() => db.prepare("SELECT 1 FROM chat_lines WHERE phone_id = ?").get(`123456789/${message_id}`));
      return message_id;
    },
    texts: async () => (await ask("GET")).lines.map((line) => (line.developer ? "D: " : "V: ") + line.text),
    seen: async () => (await ask("GET")).lines.map((line) => line.seen),
  };
}

async function tell(update: object, secret: string | null = SECRET) {
  const headers = secret === null ? undefined : { "X-Telegram-Bot-Api-Secret-Token": secret };
  const reply = await fetch(`${SITE}/api/telegram`, { method: "POST", body: JSON.stringify(update), headers });
  return { status: reply.status, ...((await reply.json()) as { method?: string; text?: string }) };
}
const reply = (to: number, text: string, id = ++number, chat = ME) =>
  tell({ message: { message_id: id, chat: { id: chat }, text, reply_to_message: { message_id: to } } });
const react = (id: number, before: string[], after: string[], chat = ME) => {
  const emojis = (all: string[]) => all.map((emoji) => ({ type: "emoji", emoji }));
  return tell({ message_reaction: { message_id: id, chat: { id: chat }, old_reaction: emojis(before), new_reaction: emojis(after) } });
};
const press = (id: number, chat = ME) => tell({ callback_query: { id: "55", data: "seen", message: { message_id: id, chat: { id: chat } } } });
const timer = async () => assert.equal((await fetch(`${SITE}/__scheduled?cron=*`)).status, 200);
const older = (seconds: number) => db.exec(`UPDATE chat_lines SET at = at - ${seconds}`);

/** Does something while Telegram is down, and waits until the Worker has tried and failed once more. */
async function refused(what: () => Promise<unknown>) {
  const failures = () => logs.split("did not take sendMessage: 502").length;
  const before = failures();
  await what();
  await until(() => failures() > before);
}

test("a reply reaches only the right visitor", async () => {
  const [asha, ravi] = [visitor(), visitor()];
  const first = await asha.arrive("Hi, Asha here");
  await ravi.arrive("Hi, Ravi here");
  assert.deepEqual(await reply(first, "Hello Asha"), { status: 200 });
  assert.deepEqual(await asha.texts(), ["V: Hi, Asha here", "D: Hello Asha"]);
  assert.deepEqual(await ravi.texts(), ["V: Hi, Ravi here"]);
  assert.deepEqual(await visitor().texts(), []); // nobody reads without a key
  const guess = await visitor().ask("GET", undefined, { Cookie: `portfolio-chat=${"a".repeat(22)}` });
  assert.deepEqual(guess.lines, []);
  assert.equal(guess.set, null);
});

test("answers and cookies are safe", async () => {
  const asha = visitor();
  const { headers, set } = await asha.say("Hi");
  assert.equal(headers.get("Cache-Control"), "no-store");
  assert.equal(headers.get("X-Content-Type-Options"), "nosniff");
  assert.match(set!, /^portfolio-chat=[\w-]{22}; HttpOnly; SameSite=Lax; Path=\/api; Max-Age=34560000$/);
  assert.equal((await asha.ask("GET")).set, set); // the time starts over
  assert.equal((await visitor().ask("GET")).set, null);
});

test("what goes to Telegram, and the replies are switched on", async () => {
  const asha = visitor();
  const first = await asha.arrive("One");
  await asha.arrive("Two");
  assert.equal(sent[0].text, "New message from your portfolio\n\nOne");
  assert.equal(sent[0].reply_parameters, undefined);
  assert.equal(sent[1].reply_parameters!.message_id, first);
  assert.ok(sent.every((one) => !one.parse_mode && !one.reply_markup));
  await until(() => hooks.length === 2);
  assert.deepEqual(hooks[0], { url: `${SITE}/api/telegram`, secret_token: SECRET, allowed_updates: ["message", "message_reaction", "callback_query"] });
});

test("a reply to my own reply arrives, and the same reply is saved once", async () => {
  const asha = visitor();
  const first = await asha.arrive("Hi");
  await reply(first, "Hello", 5001);
  await reply(first, "Hello", 5001);
  await reply(5001, "One more thing", 5002);
  assert.deepEqual(await asha.texts(), ["V: Hi", "D: Hello", "D: One more thing"]);
});

test("a reply marks everything up to that message as seen", async () => {
  const [asha, ravi] = [visitor(), visitor()];
  await ravi.arrive("Hi, Ravi here");
  await asha.arrive("One");
  const two = await asha.arrive("Two");
  await asha.arrive("Three");
  await reply(two, "Hello", 6001);
  assert.deepEqual(await asha.texts(), ["V: One", "V: Two", "V: Three", "D: Hello"]);
  assert.deepEqual(await asha.seen(), [1, 1, 0, 0]);
  assert.deepEqual(await ravi.seen(), [0]); // another visitor's message stays as it is
  await reply(6001, "One more thing");
  assert.deepEqual(await asha.seen(), [1, 1, 1, 0, 0]);
});

test("a message that isn't in Telegram yet doesn't count as seen", async () => {
  const asha = visitor();
  down = true;
  await refused(() => asha.say("Waiting"));
  down = false;
  const two = await asha.arrive("Two");
  await reply(two, "Hello");
  assert.deepEqual(await asha.seen(), [0, 1, 0]);
});

test("seen with a thumbs up, and with the button on old messages", async () => {
  const asha = visitor();
  const [one, two] = [await asha.arrive("One"), await asha.arrive("Two")];
  const pressed = await press(one);
  assert.equal(pressed.method, "answerCallbackQuery");
  assert.equal(pressed.text, "They can see that you read it.");
  assert.deepEqual(await asha.seen(), [1, 0]);
  await react(one, [], ["❤️"]); // something else doesn't take it away
  assert.deepEqual(await asha.seen(), [1, 0]);
  await react(two, [], ["👍🏽"]);
  assert.deepEqual(await asha.seen(), [1, 1]);
  await react(two, ["👍🏽"], []);
  assert.deepEqual(await asha.seen(), [1, 0]);
  await react(two, [], ["👍"]);
  assert.deepEqual(await asha.seen(), [1, 1]);
});

test("only Telegram and only my chat can answer", async () => {
  const asha = visitor();
  const first = await asha.arrive("Hi");
  const update = { message: { message_id: 9001, chat: { id: ME }, text: "Fake", reply_to_message: { message_id: first } } };
  for (const secret of [null, "", "wrong", SECRET.slice(1), SECRET + "0"]) assert.equal((await tell(update, secret)).status, 404);
  assert.deepEqual(await reply(first, "I am a stranger", 9002, 8), { status: 200 });
  assert.deepEqual(await press(first, 8), { status: 200 });
  assert.deepEqual(await react(first, [], ["👍"], 8), { status: 200 });
  assert.deepEqual(await asha.texts(), ["V: Hi"]);
  assert.deepEqual(await asha.seen(), [0]);
});

test("the bot explains what I did wrong", async () => {
  const help = await tell({ message: { message_id: 9003, chat: { id: ME }, text: "Hello?" } });
  assert.equal(help.method, "sendMessage");
  assert.match(help.text!, /swipe on their message/);
  assert.match((await tell({ message: { message_id: 9004, chat: { id: ME }, photo: [], reply_to_message: { message_id: 1 } } })).text!, /Only text works/);
  assert.deepEqual(await tell({ message: { message_id: 9005, chat: { id: ME }, text: "/start" } }), { status: 200 });
});

test("wrong messages are refused", async () => {
  const asha = visitor();
  for (const wrong of ["", " \n ", "x".repeat(601)]) assert.equal((await asha.say(wrong)).status, 400);
  for (const broken of ["{", "null", '{"message": 5}']) assert.equal((await asha.ask("POST", broken)).status, 400);
  assert.equal((await asha.say("x".repeat(10_001))).status, 413);
  // too big, without saying so before
  const body = new Blob([JSON.stringify({ message: "x".repeat(20_000) })]).stream();
  assert.equal((await fetch(`${SITE}/api/messages`, { method: "POST", body, duplex: "half" } as RequestInit)).status, 413);
  assert.equal((await asha.ask("POST", '{"message": "Hi"}', { Origin: "https://another.site" })).status, 403);
  assert.equal((await asha.ask("PUT", "{}")).status, 405);
  assert.equal(count("chat_lines"), 0);
  assert.equal(count("sent"), 0);
  assert.equal((await asha.say("x".repeat(600))).status, 200);
});

test("20 messages an hour, also when all are sent at the same time", async () => {
  const asha = visitor();
  const all = await Promise.all(Array.from({ length: 30 }, (_, i) => asha.say(`Message ${i}`)));
  assert.equal(all.filter((one) => one.status === 200).length, 20);
  const refused = await asha.say("One more");
  assert.equal(refused.status, 429);
  assert.equal(refused.problem, "too many messages were sent from here. try again in an hour.");
  assert.equal(count("chat_lines"), 20);
  await until(() => sent.length === 20);
  db.exec("UPDATE sent SET at = at - 3601");
  assert.equal((await asha.say("An hour later")).status, 200);
});

test("200 messages a day from everybody", async () => {
  const add = db.prepare("INSERT INTO sent (who, at) VALUES (?, ?)");
  for (let i = 0; i < 199; i++) add.run(`somebody ${i}`, Math.floor(Date.now() / 1000) - 7200);
  assert.equal((await visitor().say("The 200th")).status, 200);
  assert.equal((await visitor().say("The 201st")).status, 429);
  db.exec("UPDATE sent SET at = at - 86400");
  await timer();
  assert.equal(count("sent"), 0);
});

test("when Telegram is down, the message is sent once later", async () => {
  const asha = visitor();
  down = true;
  await refused(() => asha.say("Can you hear me?"));
  down = false;
  await timer();
  assert.equal(sent.length, 0); // the newest minute is left out
  older(61);
  await timer();
  await timer();
  assert.deepEqual(sent.map((one) => one.text.split("\n").pop()), ["Can you hear me?"]);
  await reply(sent[0].message_id, "Yes");
  assert.deepEqual(await asha.texts(), ["V: Can you hear me?", "D: Yes"]);
});

test("the timer sends the oldest 10, and nothing older than 3 days", async () => {
  const add = db.prepare("INSERT INTO chat_lines (chat_hash, at, developer, text) VALUES ('x', ?, 0, ?)");
  const now = Math.floor(Date.now() / 1000);
  add.run(now - 3 * 86400 - 60, "too old");
  for (let i = 0; i < 12; i++) add.run(now - 5000 + i, `waiting ${i}`);
  await timer();
  assert.deepEqual(sent.map((one) => one.text.split("\n").pop()), Array.from({ length: 10 }, (_, i) => `waiting ${i}`));
  await timer();
  assert.equal(sent.length, 12);
});

test("deleting takes everything away", async () => {
  const [asha, ravi] = [visitor(), visitor()];
  const first = await asha.arrive("Hi");
  await ravi.arrive("Mine stays");
  down = true;
  await asha.say("Still waiting");
  const key = asha.key();
  const gone = await asha.ask("DELETE");
  assert.match(gone.set!, /^portfolio-chat=; .*Max-Age=0$/);
  down = false;
  older(120);
  sent = [];
  await timer();
  assert.equal(sent.length, 0);
  assert.equal(count("chat_lines"), 1);
  assert.deepEqual((await visitor().ask("GET", undefined, { Cookie: `portfolio-chat=${key}` })).lines, []);
  assert.deepEqual(await ravi.texts(), ["V: Mine stays"]);
  assert.equal((await reply(first, "Too late")).text, "This was not delivered. The visitor deleted this conversation.");
  assert.equal((await press(first)).text, "The visitor deleted this conversation.");
});

test("the key and the token are nowhere", async () => {
  const asha = visitor();
  const first = await asha.arrive("Hi");
  await reply(first, "Hello");
  db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const files = join(place, "v3/d1/miniflare-D1DatabaseObject");
  const saved = readdirSync(files).map((name) => readFileSync(join(files, name), "latin1")).join("");
  assert.ok(saved.includes(createHash("sha256").update(asha.key()).digest("hex")));
  for (const secret of [asha.key(), TOKEN, TOKEN.split(":")[1], SECRET]) {
    assert.ok(!saved.includes(secret), "in the database");
    assert.ok(!logs.includes(secret), "in the logs");
  }
});
