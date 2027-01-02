"use client";

import { useEffect, useRef } from "react";
import styles from "./Scarecrow.module.css";

// The scarecrow on the 404 page, in pixel art: its head is the 0. It sways a little in the
// wind and holds up the two 4s, and a crow that isn't scared at all sits on its hat.
// Drawn one canvas pixel per art pixel; the CSS scales it up.

const W = 72;
const H = 82;
const C = 36; // the middle
const FPS = 12; // the same chunky steps as the mustard field

const CROW = ["....kkk...", "...kkekoo.", "...kkkko..", ".kkkkkk...", "kkkhhkk...", "kkhhkk....", "k..kk.....", "....y....."];
const CROW_COLORS: Record<string, string> = { k: "#3b4055", h: "#565d78", e: "#ffffff", o: "#f2a03a", y: "#f2a03a" };

export default function Scarecrow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const oval = (x: number, y: number, rx: number, ry: number, color: string) => {
      for (let j = -ry; j <= ry; j++) {
        const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / ((ry + 0.4) * (ry + 0.4)))));
        rect(x - w, y + j, w * 2 + 1, 1, color);
      }
    };

    /** Loose straw: a fringe of stalks that stirs in the wind. */
    const straw = (x: number, y: number, n: number, long: number, t: number) => {
      for (let i = 0; i < n; i++) {
        const len = long - ((i * 7) % 3);
        rect(x + i + (Math.sin(t * 2 + i * 1.7) > 0.6 ? 1 : 0), y, 1, len, i % 2 ? "#f2c23e" : "#d9a032");
      }
    };

    const crow = (x: number, y: number, t: number) => {
      // sits, hops now and then, and turns round every few seconds
      const beat = t % 3.4;
      const hop = beat < 0.7 ? Math.round(Math.abs(Math.sin((beat / 0.35) * Math.PI)) * 2) : 0;
      const left = Math.floor(t / 6.8) % 2 === 1;
      const blink = t % 2.6 > 2.45;
      CROW.forEach((row, j) =>
        [...row].forEach((k, i) => {
          if (k === ".") return;
          rect(x + (left ? 9 - i : i), y + j - hop, 1, 1, CROW_COLORS[k === "e" && blink ? "k" : k]);
        }),
      );
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, W, H);
      const s = Math.round(Math.sin(t * 1.1)); // the head leans a pixel each way

      // the pole, and the arms it is tied to
      rect(C - 1, 38, 3, H - 38, "#7a5230");
      rect(C - 1, 38, 1, H - 38, "#9a6b40");
      rect(9, 42, 55, 2, "#8b5a2b");
      rect(9, 42, 55, 1, "#a8713c");

      // straw hands and hem
      for (const x of [7, 62]) {
        rect(x, 41, 4, 1, "#f2c23e");
        rect(x - 1, 43, 5, 1, "#d9a032");
        rect(x + 1, 45, 3, 1, "#f2c23e");
      }
      straw(C - 9, 60, 19, 5, t);

      // the shirt: blue check, with patches
      const check = (x: number, y: number, w: number, h: number) => {
        rect(x, y, w, h, "#4b8df0");
        for (let j = y; j < y + h; j++)
          for (let i = x; i < x + w; i++) {
            const a = (i - C + 60) % 5 === 0;
            const b = (j - 41) % 5 === 3;
            if (a || b) rect(i, j, 1, 1, a && b ? "#2456ad" : "#3873d1");
          }
      };
      check(11, 41, 51, 6);
      check(C - 10, 41, 21, 20);
      rect(11, 46, 15, 1, "#2f62b8");
      rect(47, 46, 15, 1, "#2f62b8");
      rect(C - 10, 47, 1, 14, "#3367c2");
      rect(C + 10, 47, 1, 14, "#3367c2");
      rect(C - 6, 50, 5, 5, "#f2c23e");
      rect(C - 7, 51, 1, 1, "#fff0c8");
      rect(C - 1, 53, 1, 1, "#fff0c8");
      rect(C + 3, 55, 5, 4, "#d6404e");
      rect(C + 5, 54, 1, 1, "#ffb0b0");
      rect(C + 2, 57, 1, 1, "#ffb0b0");

      // the head is the 0: a sack with stitched ✕ eyes
      oval(C + s, 27, 10, 12, "#b8965a");
      oval(C + s, 27, 9, 11, "#ead6a4");
      oval(C + s, 28, 6, 8, "#dcc288");
      for (const x of [C - 5, C + 3])
        for (const [i, j] of [[0, 0], [1, 1], [2, 2], [2, 0], [0, 2]]) rect(x + i + s, 24 + j, 1, 1, "#2a1d14");
      rect(C - 4 + s, 33, 9, 1, "#2a1d14");
      for (const x of [C - 3, C, C + 3]) rect(x + s, 32, 1, 3, "#2a1d14");
      rect(C + s, 29, 1, 1, "#c08a4a");

      // red scarf
      rect(C - 6, 38, 13, 3, "#d6404e");
      rect(C - 6, 38, 13, 1, "#f06a75");
      rect(C + 3, 41, 3, 5, "#b83240");
      rect(C + 3, 46, 1, 1, "#b83240");
      rect(C + 5, 46, 1, 1, "#b83240");

      // straw hat, with a little straw hair under it
      for (let i = 0; i < 9; i++) rect(C - 9 + i * 2 + (i > 4 ? 2 : 0) + s, 18, 1, 2 + (i % 2), i % 2 ? "#f2c23e" : "#d9a032");
      rect(C - 12 + s, 16, 25, 2, "#c98f3c");
      rect(C - 12 + s, 16, 25, 1, "#e6b45c");
      rect(C - 13 + s, 17, 1, 1, "#a8742c");
      rect(C + 13 + s, 17, 1, 1, "#a8742c");
      rect(C - 7 + s, 9, 15, 7, "#c98f3c");
      rect(C - 6 + s, 8, 13, 1, "#e6b45c");
      for (let i = 0; i < 12; i++) rect(C - 6 + ((i * 5) % 13) + s, 9 + ((i * 3) % 4), 1, 1, i % 2 ? "#e6b45c" : "#a8742c");
      rect(C - 7 + s, 13, 15, 3, "#d6404e");
      rect(C - 7 + s, 13, 15, 1, "#f06a75");

      crow(C - 5 + s, 1, t);
    };

    draw(1); // also what visitors who prefer reduced motion see
    if (still) return;
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      draw(now / 1000);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={ref} width={W} height={H} className={styles.scarecrow} aria-hidden />;
}
