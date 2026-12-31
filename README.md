# Portfolio

Deepak Dhewa's portfolio: Next.js (App Router), TypeScript and CSS Modules.

**Live site:** https://deepakdhewa.pages.dev

Design and original code by Ritu Patil (https://ritupatil.me), used with permission.

```bash
npm install
npm run dev     # http://localhost:3000
```

## Where to edit

| What | File |
| --- | --- |
| All text, links, skills, work, projects, contact, analytics | `src/data/content.ts` |
| Profile photo | `public/images/profile.jpg` |
| Resume | `public/resume.pdf` |
| Favicon | `public/icon.png`, `public/favicon.ico`, `public/apple-touch-icon.png` |
| Link preview image | `src/app/opengraph-image.png`, `src/app/twitter-image.png` |
| Colors | `src/app/globals.css` |
| Sections | `src/components/*` |

The Work section is hidden while `work` in `content.ts` is empty.
Skill logos live in `public/icons/skills`.

## Deploy

Cloudflare Pages builds and publishes every push to `main`.

| Setting | Value |
| --- | --- |
| Framework preset | Next.js (Static HTML Export) |
| Build command | `npx next build` |
| Build output directory | `out` |

## Messages

The round button at the bottom right opens a chat. A visitor writes without a login, the message arrives in my Telegram, and my reply shows up on the website.

```
website  ->  functions/  ->  Worker "portfolio-messages" + D1 database  <->  Telegram bot
```

| Part | Where |
| --- | --- |
| Button and chat panel | `src/components/MessageDeveloper.tsx` |
| When it looks for replies | `src/lib/useChat.ts` |
| Texts | `messages` in `src/data/content.ts` |
| Passes `/api` on to the Worker | `functions/api/[[path]].ts` |
| Rules, database, Telegram | `worker/src` |
| Database tables | `worker/migrations` |
| Connects the bot | `worker/telegram.sh` |

In Telegram, swipe on a message to reply to it. A reply or a 👍 also shows the visitor that it was seen.

**A push updates only the website.** After a change in `worker/`, update the Worker too:

```bash
cd worker
npm install       # only the first time
npm test          # runs on this computer, with a pretend Telegram
npm run deploy
```

After adding a file in `worker/migrations`, run this before the deploy:

```bash
npx wrangler d1 migrations apply portfolio-messages --remote
```

For a new bot or a new token, run `./worker/telegram.sh`. The bot must not be used by another website. The token is saved only as a secret in Cloudflare, never in this repository.

The website reaches the Worker through a service binding in the Pages settings: variable `MESSAGES`, service `portfolio-messages`. `npm run dev` doesn't run this part, so sending a message shows an error there.
