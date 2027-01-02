"use client";

import { useRef, useState } from "react";
import { toggleTheme } from "@/lib/theme";
import { playClip } from "@/lib/sfx";
import styles from "./Lantern.module.css";

const U = 6; // one chain pixel, in CSS px
const CHAIN = 156; // resting chain length, in CSS px
const MAX_PULL = 90; // how far the chain stretches
const TRIGGER = 45; // pull past this and let go to switch the lights

// One chain tile, 3 × 6 pixels: an open link, then a link seen side-on
const LINK = [".k.", "k.k", "k.k", ".k.", ".K.", ".K."];
const LINK_COLORS: Record<string, string> = { k: "#5a6272", K: "#8a93a3" };

/** One iron block of the lantern; its class sets the size (--w, --h) and height (--y).
    The lantern never turns, so only the three sides you can see are drawn. */
function Box({ className }: { className: string }) {
  return (
    <span className={`${styles.box} ${className}`}>
      <span className={`${styles.face} ${styles.front}`} />
      <span className={`${styles.face} ${styles.right}`} />
      <span className={`${styles.face} ${styles.top}`} />
    </span>
  );
}

/** Hanging black iron lantern: pull it down and let go (or click it) to switch the lights. */
export default function Lantern({ className = "" }: { className?: string }) {
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef<number | null>(null);
  const moved = useRef(false);

  const switchLights = () => {
    toggleTheme();
    void playClip("lantern");
  };

  const release = () => {
    if (startY.current === null) return;
    if (pull >= TRIGGER) switchLights();
    startY.current = null;
    setDragging(false);
    setPull(0);
  };

  // chain height snaps to whole pixels so links never blur
  const chainPx = Math.round((CHAIN + pull) / U) * U;

  return (
    <button
      type="button"
      data-sfx // has its own sound: no click
      className={`${styles.lantern} ${dragging ? styles.dragging : ""} ${className}`}
      aria-label="Pull the lantern to switch the lights"
      title="Pull me"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        startY.current = e.clientY;
        moved.current = false;
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (startY.current === null) return;
        const dy = Math.max(0, Math.min(MAX_PULL, e.clientY - startY.current));
        if (dy > 4) moved.current = true;
        setPull(dy);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onClick={() => {
        // Keyboard / plain click toggles too; a drag already handled it on release.
        if (!moved.current) switchLights();
        moved.current = false;
      }}
    >
      <span className={styles.swing}>
        {/* the chain stays fixed at the top and stretches as you pull */}
        <svg
          className={styles.chain}
          width={3 * U}
          height={chainPx}
          viewBox={`0 0 3 ${chainPx / U}`}
          shapeRendering="crispEdges"
          aria-hidden
        >
          <defs>
            {/* counted from the bottom, so it always ends in a whole link at the lantern */}
            <pattern id="lantern-link" y={(chainPx / U) % 6} width="3" height="6" patternUnits="userSpaceOnUse">
              {LINK.flatMap((row, y) =>
                [...row].map((c, x) =>
                  LINK_COLORS[c] ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={LINK_COLORS[c]} /> : null,
                ),
              )}
            </pattern>
          </defs>
          <rect width="3" height={chainPx / U} fill="url(#lantern-link)" />
        </svg>
        <span className={styles.model} aria-hidden>
          <span className={styles.glow} />
          <span className={styles.scene}>
            <Box className={styles.base} />
            <Box className={styles.windows} />
            <Box className={styles.eaves} />
            <Box className={styles.roof} />
            <Box className={styles.roofTop} />
            <Box className={styles.cap} />
          </span>
        </span>
      </span>
    </button>
  );
}
