#!/bin/bash
# Connects the portfolio to its own Telegram bot. Copy this file to worker/telegram.sh, and run it yourself: ./worker/telegram.sh
# First put the Worker online, and make a NEW bot: open @BotFather in Telegram, send /newbot, and copy the token it gives you.
#
# The token is saved in Cloudflare as a secret. It is never shown, and never written into a file.

WORKER="portfolio-messages"              # the "name" in worker/wrangler.jsonc
SITE="https://deepakdhewa.pages.dev"     # the address of the portfolio

cd "$(dirname "$0")"
set -euo pipefail

# Asks Telegram something. The token goes in through the side door (-K -), so other programs can't see it
telegram() { curl -sS -m 40 -K - "${@:2}" <<< "url = \"https://api.telegram.org/bot$TOKEN/$1\""; }
# Reads the answer. $1 is a bit of JavaScript that picks something from it
pick() { node -e "const { ok, result } = JSON.parse(require('fs').readFileSync(0)); if (ok) console.log($1)"; }

read -rsp "Paste the token from BotFather (it stays hidden) and press Enter: " TOKEN
echo
if ! [[ "$TOKEN" =~ ^[0-9]+:[A-Za-z0-9_-]{30,}$ ]]; then
  echo "That is not a token. It looks like 123456789:AAbb... Copy it again from BotFather."
  exit 1
fi
BOT=$(telegram getMe | pick "result.username")
if [[ -z "$BOT" ]]; then
  echo "Telegram doesn't know this token. Copy it again from BotFather."
  exit 1
fi

# A bot can send replies to one website only. Taking DropKaro's bot would stop the replies there
USED=$(telegram getWebhookInfo | pick "result.url ?? ''")
if [[ -n "$USED" && "$USED" != "$SITE/"* ]]; then
  echo "The bot @$BOT already works for another website. Make a new one with /newbot, and use its token. Nothing was changed."
  exit 1
fi

# A bot can't write to you first, so it has to hear from you once
echo "Now open https://t.me/$BOT on your phone and press Start. Waiting..."
telegram deleteWebhook > /dev/null # while replies go to the website, we can't ask here. The next message switches it on again
FOUND=""
for _ in {1..10}; do
  FOUND=$(telegram "getUpdates?timeout=20" | pick "result.map((u) => u.message).filter((m) => m?.chat.type === 'private').map((m) => m.chat.id + ' ' + m.chat.first_name).pop() ?? ''")
  [[ -n "$FOUND" ]] && break
done
if [[ -z "$FOUND" ]]; then
  echo "Nobody pressed Start. Run this again when you are ready."
  exit 1
fi
CHAT="${FOUND%% *}"
read -rp "Found ${FOUND#* }. Is that you? (y/n) " YES
[[ "$YES" == [yY]* ]] || { echo "Nothing was saved. Press Start on your own phone, and run this again."; exit 1; }

echo "Saving it in Cloudflare..."
printf '{"TELEGRAM_TOKEN": "%s", "TELEGRAM_CHAT": "%s"}' "$TOKEN" "$CHAT" | WRANGLER_HIDE_BANNER=true npx wrangler secret bulk --name "$WORKER"
SENT=$(telegram sendMessage --data-urlencode "chat_id=$CHAT" --data-urlencode "text=Your portfolio is connected. Messages from visitors will arrive here." | pick "'yes'")
if [[ -z "$SENT" ]]; then
  echo "The token is saved, but Telegram refused the test message. Press Start in the bot, and run this again."
  exit 1
fi
echo "Done. You have a message from your bot now. Send one from the website too: that switches the replies on."
