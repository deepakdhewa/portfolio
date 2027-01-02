"use client";

import { useEffect, useRef } from "react";
import styles from "./MustardField.module.css";

// A mustard field from Haryana in pixel art, drawn on a canvas: crisp at any size, every
// plant sways on its own, and a red tractor drives through it. Seeded random, so the field
// looks the same on every visit.

const U = 4; // CSS px per pixel-art pixel
const ROWS = 44; // canvas height in pixels (44 × 4 = 176px); phones get more, see the CSS
const FPS = 12; // pixel art moves in steps; 12fps keeps it chunky and cheap
const TRACTOR = { w: 29, h: 25, speed: 11, pause: 9 }; // pixels, pixels a second, seconds off screen

// tiny deterministic random
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type Plant = { x: number; h: number; stem: string; leaf: number; phase: number };

function layout(cols: number, lift: number) {
  const r = rng(11);
  const row = (every: number, low: number, high: number, stems: string[]) => {
    const plants: Plant[] = [];
    for (let x = 0; x < cols; x += every * (0.6 + r() * 0.8))
      plants.push({ x: Math.floor(x), h: lift + low + Math.floor(r() * (high - low)), stem: stems[Math.floor(r() * stems.length)], leaf: r() < 0.5 ? 1 : -1, phase: r() * 1.5 });
    return plants;
  };
  const back = row(1.6, 12, 17, ["#33551d", "#3c5f20"]);
  const front = row(1.5, 6, 13, ["#3f7a28", "#4f8f2f", "#468529"]);
  // a few taller plants with open flowers: this is where the butterfly lands
  const tall: Plant[] = [];
  for (let x = 9 + Math.floor(r() * 12); x < cols - 8; x += 38 + Math.floor(r() * 34))
    tall.push({ x, h: lift + 17 + Math.floor(r() * 5), stem: "#4f8f2f", leaf: 1, phase: r() * 6 });
  return { back, front, tall };
}

export default function MustardField() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cols = 0;
    let dpr = 1;
    let lift = 0; // extra rows on phones: everything stands higher, clear of the tab bar
    let rows = ROWS;
    let world = layout(0, 0);
    let visible = true;
    let clock = 0; // seconds the field has been on screen

    const resize = () => {
      const w = canvas.clientWidth;
      dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
      cols = Math.ceil(w / U);
      rows = Math.round(canvas.clientHeight / U);
      lift = rows - ROWS;
      canvas.width = cols * U * dpr;
      canvas.height = rows * U * dpr;
      world = layout(cols, lift);
      // where the open flowers are (as a fraction of the canvas), so the butterfly can visit them
      canvas.dataset.flowers = JSON.stringify(world.tall.map((p) => [(p.x + 0.5) / cols, (rows - p.h) / rows]));
      draw();
    };

    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };

    const disc = (x: number, y: number, r: number, color: string) => {
      for (let i = -r; i <= r; i++) {
        const w = Math.round(Math.sqrt(r * r + r * 0.6 - i * i));
        rect(x - w, y + i, w * 2 + 1, 1, color);
      }
    };

    // a breeze that runs across the field from left to right
    const sway = (p: Plant, amount = 1) => (still ? 0 : Math.round(Math.sin(clock * 1.6 - p.x / 9 + p.phase) * amount));

    const plant = (p: Plant, petal: string, shine: string, middle: string) => {
      const s = sway(p);
      const top = rows - p.h;
      rect(p.x, top, 1, p.h, p.stem);
      rect(p.x + p.leaf, top + Math.ceil(p.h / 2), 1, 2, "#6cbf45");
      rect(p.x - 1 + s, top - 1, 3, 2, petal);
      rect(p.x + s, top - 2, 1, 1, shine);
      rect(p.x + s, top + 1, 1, 1, middle);
    };

    const tallPlant = (p: Plant) => {
      const s = sway(p);
      const top = rows - p.h;
      rect(p.x, top + 2, 1, p.h, p.stem);
      rect(p.x + 1, top + 8, 2, 1, "#6cbf45");
      rect(p.x - 2, top + 11, 2, 1, "#5aa83a");
      for (const [dx, dy] of [[-2, 2], [2, 1], [0, -2]]) {
        const x = p.x + dx + s;
        const y = top + dy;
        rect(x, y - 1, 1, 3, "#f7cf2b");
        rect(x - 1, y, 3, 1, "#f7cf2b");
        rect(x, y, 1, 1, "#c98a12");
      }
      rect(p.x + s, top - 4, 1, 1, "#b9d84a");
    };

    /** The tractor, drawn facing right; `x` is its left edge, `y` its top. */
    const tractor = (x: number, y: number, left: boolean) => {
      ctx.save();
      if (left) {
        ctx.translate(Math.round(x) * 2 + TRACTOR.w, 0);
        ctx.scale(-1, 1);
      }
      const turn = clock * 3;
      // smoke
      for (let i = 0; i < 4 && !still; i++) {
        const k = (clock * 0.7 + i / 4) % 1;
        ctx.globalAlpha = 0.55 * (1 - k);
        disc(x + 15 - k * 8, y + 3 - k * 9, Math.round(k * 2), "#8a8f9c");
      }
      ctx.globalAlpha = 1;
      rect(x + 15, y + 4, 1, 7, "#4a4f5c");
      // roof, driver, body
      rect(x + 2, y, 12, 2, "#d6404e");
      rect(x + 2, y, 12, 1, "#f06a75");
      rect(x + 3, y + 2, 1, 9, "#a82f3c");
      rect(x + 12, y + 2, 1, 9, "#a82f3c");
      rect(x + 5, y + 4, 5, 3, "#c98a5a");
      rect(x + 4, y + 2, 6, 2, "#f4f1ea");
      rect(x + 8, y + 5, 1, 1, "#2a1d14");
      rect(x + 5, y + 7, 5, 5, "#4b8df0");
      rect(x + 1, y + 11, 14, 7, "#d6404e");
      rect(x + 13, y + 9, 13, 8, "#e8505b");
      rect(x + 13, y + 9, 13, 1, "#ff8a8a");
      rect(x + 16, y + 12, 6, 1, "#a82f3c");
      rect(x + 16, y + 14, 6, 1, "#a82f3c");
      rect(x + 25, y + 11, 2, 4, "#ffe69a");
      // wheels: the spoke shows them turning
      disc(x + 6, y + 18, 6, "#1c1c22");
      disc(x + 6, y + 18, 3, "#f2c23e");
      disc(x + 22, y + 20, 4, "#1c1c22");
      disc(x + 22, y + 20, 1, "#f2c23e");
      rect(x + 6 + Math.cos(turn) * 2, y + 18 + Math.sin(turn) * 2, 1, 1, "#1c1c22");
      rect(x + 6 - Math.cos(turn) * 2, y + 18 - Math.sin(turn) * 2, 1, 1, "#1c1c22");
      ctx.restore();
    };

    function draw() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas!.width, canvas!.height);
      ctx.setTransform(U * dpr, 0, 0, U * dpr, 0, 0);

      for (const p of world.back) plant(p, "#c9a51e", "#dcb92e", "#a8861a");

      // the tractor crosses, waits out of sight, and comes back the other way
      const trip = (cols + TRACTOR.w * 2) / TRACTOR.speed + TRACTOR.pause;
      const now = clock + (TRACTOR.w * 1.6) / TRACTOR.speed; // already on its way when you get here
      const back = Math.floor(now / trip) % 2 === 1;
      const went = (now % trip) * TRACTOR.speed - TRACTOR.w;
      const x = still ? cols * 0.14 : back ? cols - TRACTOR.w - went : went;
      if (x > -TRACTOR.w - 12 && x < cols + 12) tractor(x, rows - lift - 8 - TRACTOR.h + (still ? 0 : Math.floor(clock * 4) % 2 ? 0 : 1), back);

      rect(0, rows - lift - 5, cols, lift + 5, "#35611f"); // no gaps at the foot of the field
      for (const p of world.tall) tallPlant(p);
      for (const p of world.front) plant(p, "#f7cf2b", "#ffe873", "#e0a61e");
    }

    let raf = 0;
    let last = 0;
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (!visible || t - last < 1000 / FPS) return;
      clock += Math.min(0.2, (t - last) / 1000);
      last = t;
      draw();
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    resize();
    if (!still) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={styles.field} data-field aria-hidden />;
}
