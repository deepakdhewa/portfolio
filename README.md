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
