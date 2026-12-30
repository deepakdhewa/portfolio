"use client";

import { useState } from "react";
import SongPlayer from "./SongPlayer";
import styles from "./Disc.module.css";

/** A Minecraft music disc that slowly turns; click it to open the song card. */
export default function Disc() {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.wrap}>
      <button
        className={`${styles.disc} ${open ? styles.playing : ""}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Hide the music player" : "Play a song"}
        title={open ? "Hide the player" : "Play a song"}
      >
        <img src="/images/disc.png" alt="" width={15} height={10} />
      </button>
      {open && <SongPlayer />}
    </div>
  );
}
