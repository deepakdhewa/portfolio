"use client";

import { useEffect, useRef } from "react";
import { startCaveSwing } from "./engine";
import styles from "./CaveSwing.module.css";

export default function CaveSwing({ onClose }: { onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.focus({ preventScroll: true });
    return startCaveSwing(canvas, { onExit: () => closeRef.current() });
  }, []);

  return (
    <div className={styles.game}>
      <canvas
        data-sfx // the game has its own sounds
        ref={canvasRef}
        className={styles.canvas}
        tabIndex={0}
        aria-label="Cave Swing game. Hold space or press and hold to swing on the rope, let go to fly. Escape closes it."
      />
      <button className={styles.close} onClick={onClose} aria-label="Close game">
        ✕
      </button>
    </div>
  );
}
