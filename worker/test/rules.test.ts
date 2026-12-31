import assert from "node:assert/strict";
import { test } from "node:test";
import { clean, connection, forTelegram, fromElsewhere, keyCookie, newKey, readKey, readMessage, readTelegram, same } from "../src/rules.ts";

const message = (text: unknown) => readMessage(JSON.stringify({ message: text }));

test("a message has 1 to 600 letters", () => {
  assert.equal(message(" Hi\nthere "), "Hi\nthere");
  assert.equal(message("é".repeat(600))?.length, 600);
  assert.ok(message("😀".repeat(600)));
  for (const wrong of ["", "  \n ", "\u200b\u0000", "x".repeat(601), 5, null, ["Hi"]]) assert.equal(message(wrong), null);
  for (const broken of ["", "{", "null", "5", "[]", "[".repeat(9000), "{}"]) assert.equal(readMessage(broken), null);
});

test("invisible characters are removed, new lines stay", () => {
  assert.equal(clean("a\u202eb\u200bc\r\nd\u0007\ud800"), "abc\nd");
});

test("the key is random and goes through the cookie", () => {
  const key = newKey();
  assert.match(key, /^[A-Za-z0-9_-]{22}$/);
  assert.notEqual(key, newKey());
  assert.equal(readKey(`other=1; portfolio-chat=${key}; x=y`), key);
  for (const wrong of [null, "", "portfolio-chat=", "portfolio-chat=short", `portfolio-chat=${key}x`, `chat=${key}`]) assert.equal(readKey(wrong), null);
  assert.equal(keyCookie(key, "deepakdhewa.pages.dev"), `portfolio-chat=${key}; HttpOnly; Secure; SameSite=Lax; Path=/api; Max-Age=34560000`);
  assert.doesNotMatch(keyCookie(key, "localhost"), /Secure/);
  assert.match(keyCookie("", "deepakdhewa.pages.dev"), /Max-Age=0$/);
});

test("one home is one connection, also with IPv6", () => {
  assert.equal(connection("203.0.113.7"), "203.0.113.7");
  assert.equal(connection("::ffff:203.0.113.7"), "203.0.113.7");
  assert.equal(connection("2001:db8:1:2:aaaa::1"), connection("2001:0DB8:0001:0002:ffff:1:2:3"));
  assert.notEqual(connection("2001:db8:1:2::1"), connection("2001:db8:1:3::1"));
  assert.equal(connection("2001:db8::1"), "2001:db8:0:0");
  assert.equal(connection("::1"), "0:0:0:0");
});

test("other websites are refused", () => {
  const from = (method: string, headers: Record<string, string>) => fromElsewhere(method, "my.site", new Headers(headers));
  assert.equal(from("POST", { Origin: "https://my.site", "Sec-Fetch-Site": "same-origin" }), false);
  assert.equal(from("GET", {}), false);
  assert.equal(from("POST", { Origin: "https://evil.site" }), true);
  assert.equal(from("POST", { Origin: "https://my.site.evil.site" }), true);
  assert.equal(from("DELETE", { "Sec-Fetch-Site": "cross-site" }), true);
  assert.equal(from("POST", { Origin: "null", "Sec-Fetch-Site": "cross-site" }), true);
});

test("the secret is compared completely", () => {
  assert.ok(same("abc", "abc"));
  for (const wrong of ["", "ab", "abd", "abcd"]) assert.ok(!same(wrong, "abc"));
});

test("Telegram gets plain text", () => {
  const sent = forTelegram("7", "<b>[Hi](http://x.y)</b>", 12);
  assert.equal(sent.text, "New message from your portfolio\n\n<b>[Hi](http://x.y)</b>");
  assert.ok(!("parse_mode" in sent));
  assert.deepEqual(sent.reply_parameters, { message_id: 12, allow_sending_without_reply: true });
  assert.ok(!("reply_parameters" in forTelegram("7", "Hi")));
});

test("only my own chat counts", () => {
  const told = (data: object) => readTelegram(JSON.stringify(data), "7");
  const text = (chat: number, more: object) => told({ message: { message_id: 5, chat: { id: chat }, ...more } });
  assert.deepEqual(text(7, { text: "Hello", reply_to_message: { message_id: 3 } }), { kind: "reply", id: 5, to: 3, text: "Hello" });
  assert.equal(text(8, { text: "Hello", reply_to_message: { message_id: 3 } }).kind, "nothing");
  assert.equal(text(7, { text: "/start" }).kind, "nothing");
  assert.equal(text(7, { text: "Hello" }).kind, "not a reply");
  assert.equal(text(7, { photo: [], reply_to_message: { message_id: 3 } }).kind, "not a reply");
  assert.equal(told({}).kind, "nothing");
  assert.equal(readTelegram("{", "7").kind, "nothing");
});
