// Cave Swing: drawing, sound and input. The rules live in cave.ts.
// Everything is pixel art drawn by code on a small canvas, then scaled up into the banner.

import { sfx } from "@/lib/sfx";
import { BLOCK, Cave, H, LAVA, LEDGE, type End, type Event } from "./cave";

type Palette = Record<string, string>;
type Light = { x: number; y: number; r: number; a?: number };
type Spark = { x: number; y: number; vx: number; vy: number; t: number; life: number; color: string; g: number };
type Popup = { x: number; y: number; text: string; color: string; t: number };

const BEST_KEY = "caveswing-best";
const DETAIL = 2; // the small canvas has 2x2 dots per art pixel, so motion stays smooth
const TAU = Math.PI * 2;

const MINER: Palette = {
  y: "#f2c23e", Y: "#b8861f", w: "#fff6c8", s: "#e0a46e", h: "#3b2314", e: "#1a1210",
  t: "#3fa796", T: "#2b7a6d", p: "#46557a", b: "#2a1d14",
};
// one arm up on the rope
const HANG = [
  "......ss..",
  "......tt..",
  "..yyyytt..",
  ".yyyyYtt..",
  ".YYYYYtt..",
  "..hssstw..",
  "..hsesse..",
  "..hsssss..",
  "...Ttttt..",
  "..sTttttt.",
  "..s.ttttss",
  "....pppp..",
  "...pp.pp..",
  "..pp..pp..",
  ".bb..bb...",
];
// both arms out, flying
const FLY = [
  "...yyyy...",
  "..yyyyYw..",
  "..YYYYYY..",
  "..hsssss..",
  "..hsesse..",
  "s.hsssss.s",
  "sTTttttts.",
  "..Ttttt...",
  "..Ttttt...",
  "..ppppp...",
  ".pp...pp..",
  "bb.....bb.",
];
const STAND = [
  "...yyyy...",
  "..yyyyYw..",
  "..YYYYYY..",
  "..hsssss..",
  "..hsesse..",
  "..hsssss..",
  "...Tttt...",
  "..sTttts..",
  "..sTttts..",
  "...pppp...",
  "...p..p...",
  "...p..p...",
  "...bb.bb..",
];
const LANTERN: Palette = { k: "#5b4630", y: "#ffc14a", w: "#fff3bf" };
const LANTERN_ROWS = ["..k..", ".kkk.", "kywyk", "kwwwk", "kywyk", ".kkk."];

const GEM = ["...w...", "..wll..", ".wllmm.", ".llmmm.", ".lmmmd.", "..mmd..", "...d..."];
const GEMS: { pal: Palette; glow: string }[] = [
  { pal: { w: "#e6ffe9", l: "#6df08e", m: "#2fc45b", d: "#15783a" }, glow: "80,230,120" },
  { pal: { w: "#ffffff", l: "#9df3f5", m: "#3ecfd6", d: "#1c8390" }, glow: "80,220,235" },
  { pal: { w: "#fff0ff", l: "#dba6ff", m: "#a95cf0", d: "#5e2a93" }, glow: "185,110,255" },
];

const BAT: Palette = { k: "#8a6f9e", K: "#5d4a6e", r: "#ff5a4f" };
const BAT_UP = ["k.........k", "kk.......kk", "kkk.k.k.kkk", ".kkkkkkkkk.", "..kkrkrkk..", "....KKK....", ".....K....."];
const BAT_DOWN = ["...........", "....k.k....", "..kkkkkkk..", ".kkkrkrkkk.", "kkk.KKK.kkk", "kk...K...kk", "k.........k"];

function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, g: c.getContext("2d")! };
}

function sprite(rows: string[], pal: Palette) {
  const { c, g } = canvasOf(Math.max(...rows.map((r) => r.length)), rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!pal[row[x]]) continue;
      g.fillStyle = pal[row[x]];
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** The same "random" number for the same place every time, so the rock never flickers. */
function noise(x: number, y = 0) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const STONE = ["#565a68", "#4a4e5b", "#414450", "#63687a"];

/** A few stone blocks, some with ore in them. */
function stoneTiles() {
  return Array.from({ length: 8 }, (_, n) => {
    const { c, g } = canvasOf(BLOCK, BLOCK);
    for (let y = 0; y < BLOCK; y++)
      for (let x = 0; x < BLOCK; x++) {
        const v = noise(x + n * 31, y + n * 17);
        g.fillStyle = v > 0.9 ? STONE[3] : v > 0.55 ? STONE[0] : v > 0.2 ? STONE[1] : STONE[2];
        g.fillRect(x, y, 1, 1);
      }
    g.fillStyle = "#33353f";
    g.fillRect(0, BLOCK - 1, BLOCK, 1);
    g.fillRect(BLOCK - 1, 0, 1, BLOCK);
    const ore = n === 6 ? "#e0a63c" : n === 7 ? "#4fc3c9" : null;
    if (ore) {
      g.fillStyle = ore;
      [[2, 2], [3, 2], [5, 4], [2, 5], [3, 5]].forEach(([x, y]) => g.fillRect(x, y, 1, 1));
    }
    return c;
  });
}

/** One repeating strip of the cave behind: brick pillars and arches, `tone` from dark to light. */
function backdrop(width: number, pillars: [number, number][], stone: string, line: string, gap: string | null) {
  const { c, g } = canvasOf(width, H);
  if (gap) {
    g.fillStyle = gap;
    g.fillRect(0, 0, width, H);
  }
  const brick = (x: number, y: number, w: number, h: number) => {
    g.fillStyle = stone;
    g.fillRect(x, y, w, h);
    g.fillStyle = line;
    for (let yy = y; yy < y + h; yy += 6) {
      g.fillRect(x, yy, w, 1);
      for (let xx = x + ((yy / 6) % 2 ? 4 : 9); xx < x + w; xx += 11) g.fillRect(xx, yy, 1, Math.min(6, y + h - yy));
    }
  };
  brick(0, 0, width, 30);
  for (const [x, w] of pillars) {
    brick(x, 30, w, H - 30);
    // stepped corners turn the gap between two pillars into an arch
    [14, 9, 5, 2].forEach((reach, i) => {
      brick(x - reach, 30 + i * 6, reach, 6);
      brick(x + w, 30 + i * 6, reach, 6);
    });
  }
  return c;
}

function spikeSprite(w: number, h: number, seed: number) {
  const { c, g } = canvasOf(w, h + 8);
  for (let y = 0; y < h + 8; y++) {
    const half = Math.max(1, Math.round((w / 2) * Math.min(1, (Math.floor(y / 3) * 3 + 2) / h)));
    for (let x = w / 2 - half; x < w / 2 + half; x++) {
      const v = noise(x + seed, y);
      const side = (x - w / 2) / half; // lit from the left
      g.fillStyle = side < -0.45 ? "#8b90a3" : side > 0.4 ? "#3a3d49" : v > 0.75 ? "#6d7284" : "#585c6b";
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const ENDINGS: Record<End, string> = {
  lava: "The lava got you",
  spike: "You hit a spike",
  dark: "Your lantern went out",
};

export function startCaveSwing(canvas: HTMLCanvasElement, opts: { onExit?: () => void } = {}): () => void {
  const screen = canvas.getContext("2d")!;
  const { c: small, g } = canvasOf(1, 1);
  const { c: night, g: shade } = canvasOf(1, 1);
  const go = window.matchMedia("(pointer: coarse)").matches ? "Tap" : "Press space or click";
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const hang = sprite(HANG, MINER);
  const fly = sprite(FLY, MINER);
  const stand = sprite(STAND, MINER);
  const lantern = sprite(LANTERN_ROWS, LANTERN);
  const gems = GEMS.map((k) => sprite(GEM, k.pal));
  const bats = [sprite(BAT_UP, BAT), sprite(BAT_DOWN, BAT)];
  const tiles = stoneTiles();
  const far = backdrop(220, [[20, 26], [128, 32]], "#2f3350", "#252943", "#171a2e");
  const near = backdrop(340, [[60, 22], [236, 28]], "#454558", "#35354a", null);
  const spikeArt = new Map<number, HTMLCanvasElement>();

  let best = 0;
  try {
    best = Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {}

  // view
  let W = 300;
  let scale = 1;
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    scale = (r.height * dpr) / H;
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    W = Math.ceil(canvas.width / scale);
    small.width = W * DETAIL;
    small.height = H * DETAIL;
    night.width = W;
    night.height = H;
    g.setTransform(DETAIL, 0, 0, DETAIL, 0, 0);
    g.imageSmoothingEnabled = false;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // state
  let mode: "ready" | "playing" | "over" = "ready";
  let held = false;
  let overAt = 0;
  let newBest = false;
  let shake = 0;
  let flash = 0; // a crystal makes the lantern flare
  let streak = 0;
  let streakAt = 0;
  let sway = 0; // the lantern dangles a little behind the miner
  let swayV = 0;
  let scroll = 0; // where the camera is
  let camera = 0; // the same, on the dot grid: no seams between blocks
  let sparks: Spark[] = [];
  let popups: Popup[] = [];

  const spray = (x: number, y: number, n: number, color: string, speed: number, life = 0.5, gravity = 160) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.3 + Math.random() * 0.7);
      sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: life * (0.5 + Math.random() * 0.5), color, g: gravity });
    }
  };

  const onEvent = (e: Event, x: number, y: number, kind: number) => {
    if (e === "hook") {
      sfx.hook();
      spray(x, y, 5, "#ffd98a", 45, 0.35);
    } else if (e === "release") {
      sfx.whoosh();
    } else if (e === "crystal") {
      const now = performance.now();
      streak = now - streakAt < 900 ? Math.min(streak + 1, 9) : 0;
      streakAt = now;
      sfx.crystal(streak, kind === 2);
      flash = 1;
      spray(x, y, kind === 2 ? 16 : 8, `rgb(${GEMS[kind].glow})`, kind === 2 ? 90 : 60);
      popups.push({ x, y: y - 6, text: `+${[5, 10, 25][kind]}`, color: `rgb(${GEMS[kind].glow})`, t: 0 });
    } else if (e === "bat") {
      sfx.bat();
      shake = 0.25;
      spray(x, y, 8, "#8a7a99", 50);
      popups.push({ x, y: y - 6, text: "less light!", color: "#ff9a8a", t: 0 });
    } else {
      if (cave.end === "dark") sfx.fizzle();
      else sfx.hurt();
      shake = 0.4;
      spray(x, y, 22, cave.end === "lava" ? "#ff9a2e" : "#ffd98a", 110, 0.8);
      mode = "over";
      overAt = performance.now();
      newBest = cave.score > best;
      if (newBest) {
        best = cave.score;
        try {
          localStorage.setItem(BEST_KEY, String(best));
        } catch {}
      }
    }
  };

  let cave = new Cave(onEvent);

  const press = () => {
    if (mode !== "playing") {
      if (mode === "over") {
        if (performance.now() - overAt < 500) return; // don't restart by accident
        cave = new Cave(onEvent);
        scroll = camera = 0;
        sparks = [];
        popups = [];
      }
      mode = "playing";
      cave.start();
      sfx.start();
    }
    held = true;
  };
  const release = () => {
    held = false;
  };

  const update = (dt: number, now: number) => {
    if (mode === "playing") {
      cave.update(dt, held);
      if (Math.hypot(cave.vx, cave.vy) > 150 && Math.random() < dt * 40)
        sparks.push({ x: cave.x - 3, y: cave.y + 3, vx: -cave.vx * 0.1, vy: 0, t: 0, life: 0.4, color: "#ffb84a", g: 40 });
    }
    // embers drift up from the lava
    if (Math.random() < dt * 9) {
      const x = camera + Math.random() * W;
      sparks.push({ x, y: LAVA, vx: Math.random() * 10 - 5, vy: -14 - Math.random() * 22, t: 0, life: 1.6, color: "#ff8a2e", g: -4 });
    }
    scroll += (Math.max(0, cave.x - W * 0.28) - scroll) * Math.min(1, dt * 9);
    camera = Math.round(scroll * DETAIL) / DETAIL;
    shake = Math.max(0, shake - dt);
    flash = Math.max(0, flash - dt * 3);

    const pull = mode === "ready" ? Math.sin(now / 700) * 0.12 : Math.max(-0.9, Math.min(0.9, -cave.vx / 260));
    swayV += ((pull - sway) * 70 - swayV * 7) * dt;
    sway += swayV * dt;

    for (const s of sparks) {
      s.t += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += s.g * dt;
    }
    sparks = sparks.filter((s) => s.t < s.life);
    for (const p of popups) p.t += dt;
    popups = popups.filter((p) => p.t < 0.8);
  };

  const strip = (img: HTMLCanvasElement, speed: number) => {
    for (let x = -Math.round((camera * speed) % img.width); x < W; x += img.width) g.drawImage(img, x, 0);
  };

  const line = (x0: number, y0: number, x1: number, y1: number, color: string) => {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    for (let i = 0; i <= n; i++) {
      g.fillStyle = i % 4 === 0 ? "#8a6a3c" : color;
      g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), 1, 1);
    }
  };

  /** Everything on the small canvas, in cave positions. */
  const paint = (now: number) => {
    const t = now / 1000;
    const shown = mode === "over" && cave.end !== "dark" ? 0 : 1; // sunk or crashed: only sparks are left
    const gemsNear = mode === "ready" ? [] : cave.crystals.filter((c) => !c.taken && c.x > camera - 20 && c.x < camera + W + 20); // the title needs the room
    const rope = cave.rope;
    const angle = rope ? Math.atan2(rope.x - cave.x, cave.y - rope.y) : 0;

    strip(far, 0.2);
    strip(near, 0.5);

    g.save();
    g.translate(-camera, 0);

    // ceiling
    const first = Math.max(0, Math.floor(camera / BLOCK));
    const last = Math.ceil((camera + W) / BLOCK);
    for (let c = first; c <= last; c++) {
      const rows = cave.blocks[c] ?? 1;
      for (let r = 0; r < rows; r++) {
        const v = noise(c, r);
        g.drawImage(tiles[v > 0.96 ? 7 : v > 0.9 ? 6 : Math.floor(v * 6)], c * BLOCK, r * BLOCK);
      }
      // moss and vines on the underside
      g.fillStyle = "#4f8a3a";
      g.fillRect(c * BLOCK, rows * BLOCK - 1, BLOCK, 1);
      if (noise(c, 9) > 0.55) {
        const len = 2 + Math.floor(noise(c, 5) * 9);
        for (let i = 0; i < len; i++) {
          g.fillStyle = i % 3 ? "#5fa145" : "#3f7030";
          g.fillRect(c * BLOCK + 3 + (i % 4 === 2 ? 1 : 0), rows * BLOCK + i, 1, 1);
        }
      }
    }

    // the ledge you start on
    if (camera < LEDGE.right) {
      for (let x = 0; x < LEDGE.right; x += BLOCK)
        for (let y = LEDGE.y; y < H; y += BLOCK) g.drawImage(tiles[Math.floor(noise(x, y) * 6)], Math.min(x, LEDGE.right - BLOCK), y);
      g.fillStyle = "#5fa145";
      g.fillRect(0, LEDGE.y - 1, LEDGE.right, 2);
    }

    for (const s of cave.spikes) {
      if (s.x < camera - 40 || s.x > camera + W + 40) continue;
      let art = spikeArt.get(s.w * 100 + s.h);
      if (!art) spikeArt.set(s.w * 100 + s.h, (art = spikeSprite(s.w, s.h, s.h)));
      g.drawImage(art, s.x - s.w / 2, LAVA - s.h);
    }

    for (const b of cave.bats) {
      if (b.hit || b.x < camera - 20 || b.x > camera + W + 20) continue;
      g.drawImage(bats[Math.floor(b.t * 9) % 2], b.x - 5.5, b.y - 3.5);
    }

    // rope and miner
    let handX = cave.x + 5;
    let handY = cave.y + 1;
    if (shown) {
      if (rope) {
        const reach = Math.min(1, rope.t / 0.07); // the hook flies out first
        const hx = cave.x + Math.sin(angle) * 8;
        const hy = cave.y - Math.cos(angle) * 8;
        line(hx, hy, hx + (rope.x - hx) * reach, hy + (rope.y - hy) * reach, "#c9a063");
        g.fillStyle = "#d5d9e3";
        g.fillRect(Math.round(rope.x) - 1, Math.round(rope.y) - 1, 3, 2);
      }
      const art = rope ? hang : mode === "ready" ? stand : fly;
      const lean = rope ? angle : mode === "ready" ? 0 : Math.max(-0.5, Math.min(0.6, cave.vy / 420));
      g.save();
      g.translate(cave.x, cave.y);
      g.rotate(lean);
      g.drawImage(art, -5, rope ? -9 : -6);
      g.restore();
      handX = cave.x + Math.cos(lean) * 5;
      handY = cave.y + Math.sin(lean) * 5 + 1;
      g.save();
      g.translate(handX, handY);
      g.rotate(-sway);
      g.drawImage(lantern, -2.5, 0);
      g.restore();
    }
    g.restore();

    // darkness, with holes cut in it wherever something gives light
    const flicker = calm ? 0 : Math.sin(t * 11) * 0.6 + Math.sin(t * 23) * 0.4;
    const out = mode === "over" && cave.end === "dark";
    const reach = out ? 10 : 30 + cave.light * 62 + flash * 8 + flicker;
    const lights: Light[] = [];
    if (shown) lights.push({ x: handX - camera, y: handY + 3, r: reach });
    for (const c of gemsNear) lights.push({ x: c.x - camera, y: c.y, r: c.kind === 2 ? 20 : 13, a: 0.7 });
    for (const s of cave.spikes)
      if (s.x > camera - 40 && s.x < camera + W + 40) lights.push({ x: s.x - camera, y: LAVA - s.h / 2, r: s.h * 0.9, a: 0.4 }); // never a hidden trap
    for (const b of cave.bats) if (!b.hit && b.x > camera - 20 && b.x < camera + W + 20) lights.push({ x: b.x - camera, y: b.y, r: 13, a: 0.6 });

    shade.globalCompositeOperation = "source-over";
    shade.clearRect(0, 0, W, H);
    shade.fillStyle = "rgba(5,6,16,0.84)";
    shade.fillRect(0, 0, W, H);
    shade.globalCompositeOperation = "destination-out";
    for (const l of lights) {
      // three hard rings instead of a smooth fade: light in pixel art
      [1, 0.78, 0.54].forEach((k, i) => {
        shade.fillStyle = `rgba(0,0,0,${[0.3, 0.45, 0.75][i] * (l.a ?? 1)})`;
        shade.beginPath();
        shade.arc(l.x, l.y, l.r * k, 0, TAU);
        shade.fill();
      });
    }
    for (let y = 0; y < 6; y++) {
      shade.fillStyle = `rgba(0,0,0,${0.12 + y * 0.05})`;
      shade.fillRect(0, LAVA - 26 + y * 5, W, H);
    }
    g.drawImage(night, 0, 0);

    // things that glow by themselves go on top of the dark
    g.save();
    g.translate(-camera, 0);
    for (let x = Math.floor(camera / 2) * 2; x < camera + W; x += 2) {
      if (x < LEDGE.right) continue;
      const wave = Math.round(Math.sin(x / 13 + t * 1.6) + Math.sin(x / 5 - t * 1.1) * 0.6);
      g.fillStyle = "#e8591c";
      g.fillRect(x, LAVA + wave, 2, H);
      g.fillStyle = "#ffc24a";
      g.fillRect(x, LAVA + wave, 2, 1);
      g.fillStyle = "#ff8a2e";
      g.fillRect(x, LAVA + wave + 1, 2, 1);
      if (noise(Math.floor(x / 10), Math.floor(t * 0.8)) > 0.7) {
        g.fillStyle = "#b53a12";
        g.fillRect(x, LAVA + 5, 2, 2);
      }
    }
    for (const c of gemsNear) {
      const y = c.y + (calm ? 0 : Math.sin(t * 3 + c.x) * 1.5);
      g.drawImage(gems[c.kind], c.x - 3.5, y - 3.5);
    }
    for (const b of cave.bats) {
      if (b.hit || b.x < camera - 20 || b.x > camera + W + 20) continue;
      g.fillStyle = BAT.r; // eyes in the dark
      const eye = Math.floor(b.t * 9) % 2 ? -0.5 : 0.5;
      g.fillRect(b.x - 1.5, b.y + eye, 1, 1);
      g.fillRect(b.x + 0.5, b.y + eye, 1, 1);
    }
    if (mode === "playing" && !rope) {
      // where the hook would land
      const a = cave.aim();
      g.fillStyle = "rgba(255,226,150,0.9)";
      g.fillRect(Math.round(a.x) - 3, Math.round(a.y) + 1, 2, 1);
      g.fillRect(Math.round(a.x) + 2, Math.round(a.y) + 1, 2, 1);
      g.fillRect(Math.round(a.x), Math.round(a.y) + 2, 1, 2);
    }
    g.globalCompositeOperation = "lighter";
    if (shown && !out) {
      const glow = g.createRadialGradient(handX, handY + 3, 1, handX, handY + 3, reach * 0.8);
      glow.addColorStop(0, `rgba(255,170,70,${0.3 + flash * 0.15})`);
      glow.addColorStop(1, "rgba(255,120,30,0)");
      g.fillStyle = glow;
      g.fillRect(handX - reach, handY - reach, reach * 2, reach * 2);
    }
    g.globalCompositeOperation = "source-over";
    for (const s of sparks) {
      g.globalAlpha = 1 - s.t / s.life;
      g.fillStyle = s.color;
      g.fillRect(s.x, s.y, 1, 1);
    }
    g.globalAlpha = 1;
    g.restore();
  };

  const text = (s: string, x: number, y: number, size: number, align: CanvasTextAlign = "left", color = "#f4f1ea") => {
    screen.font = `bold ${size}px ui-monospace, "SFMono-Regular", Menlo, monospace`;
    screen.textAlign = align;
    screen.fillStyle = "rgba(0,0,0,0.75)";
    screen.fillText(s, x + 0.7, y + 0.7);
    screen.fillStyle = color;
    screen.fillText(s, x, y);
  };

  const draw = (now: number) => {
    paint(now);
    const jolt = calm ? 0 : shake * 7;
    screen.setTransform(1, 0, 0, 1, 0, 0);
    screen.imageSmoothingEnabled = false;
    screen.fillStyle = "#08090f";
    screen.fillRect(0, 0, canvas.width, canvas.height);
    const k = scale / DETAIL;
    screen.drawImage(small, (Math.random() - 0.5) * jolt * scale, (Math.random() - 0.5) * jolt * scale, small.width * k, small.height * k);
    screen.setTransform(scale, 0, 0, scale, 0, 0);

    for (const p of popups) text(p.text, p.x - camera, p.y - p.t * 16, 7, "center", p.color);

    // score, and how much light is left
    const pad = (n: number) => String(n).padStart(4, "0");
    text(`${pad(cave.score)}  HI ${pad(Math.max(best, cave.score))}`, 9, 14, 8);
    const low = cave.light < 0.25 && mode === "playing";
    screen.drawImage(lantern, 9, 18, 5, 6);
    screen.fillStyle = "rgba(0,0,0,0.7)";
    screen.fillRect(17, 19, 42, 4);
    if (!low || calm || Math.floor(now / 160) % 2 === 0) {
      screen.fillStyle = low ? "#ff6a4a" : "#ffc14a";
      screen.fillRect(18, 20, 40 * cave.light, 2);
    }

    const mid = W / 2;
    const blink = calm || Math.floor(now / 500) % 2 === 0;
    if (mode === "ready") {
      text("CAVE SWING", mid, 46, 17, "center", "#ffc14a");
      text("Hold to swing, let go to fly", mid, 59, 7.5, "center");
      if (blink) text(`${go} to start`, mid, 72, 7.5, "center", "#cfe8c0");
    } else if (mode === "over") {
      screen.fillStyle = "rgba(5,6,16,0.5)";
      screen.fillRect(0, 0, W, H);
      text(ENDINGS[cave.end!], mid, 46, 11, "center", "#ff9a7a");
      text(newBest ? `New best: ${cave.score}!` : `Score ${cave.score}   Best ${best}`, mid, 60, 8, "center", newBest ? "#ffd76a" : undefined);
      if (blink) text(`${go} to swing again`, mid, 74, 7.5, "center", "#cfe8c0");
    } else if (cave.swings < 3) {
      // say what to do for the first two swings
      const r = cave.rope;
      const tip = r ? (cave.x > r.x + r.len * 0.35 ? "LET GO!" : cave.swings ? "keep holding" : "") : cave.vy > 0 ? "HOLD!" : "";
      if (tip) text(tip, cave.x - camera, cave.y < 78 ? cave.y + 24 : cave.y - 16, 8, "center", tip === "keep holding" ? "#f4f1ea" : "#ffe28a");
    }
  };

  // input: space, up, W, or a press anywhere on the game
  const isKey = (e: KeyboardEvent) => e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW";
  const busy = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement | null; // typing a message, or on a button: not for the game
    return !!el && el !== canvas && (el.isContentEditable || !!el.closest?.("input, textarea, select, button, a, dialog"));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === "Escape" && !(e.target as HTMLElement | null)?.closest?.("dialog")) return opts.onExit?.();
    if (!isKey(e) || e.metaKey || e.ctrlKey || e.altKey || busy(e)) return;
    e.preventDefault();
    if (!e.repeat) press();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    if (isKey(e)) release();
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    try {
      canvas.setPointerCapture(e.pointerId); // letting go outside the banner still counts
    } catch {}
    press();
  };
  const noMenu = (e: globalThis.Event) => e.preventDefault(); // a long press is how you play
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", release);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.addEventListener("contextmenu", noMenu);

  // loop (dt is clamped so a background tab doesn't teleport the miner)
  let raf = 0;
  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.033, Math.max(0, (now - last) / 1000));
    last = now;
    update(dt, now);
    draw(now);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", release);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointerup", release);
    canvas.removeEventListener("pointercancel", release);
    canvas.removeEventListener("contextmenu", noMenu);
  };
}
