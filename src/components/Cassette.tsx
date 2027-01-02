"use client";

import { useEffect, useRef, useState } from "react";
import SongPlayer, { type Song } from "./SongPlayer";
import styles from "./Cassette.module.css";

/** A retro cassette; click it to open the song card and play. Its reels turn while the card is open. */
export default function Cassette() {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const song = useRef<Song>(null);

  // Phones only allow sound that starts directly in a tap. So there the player is loaded before the tap,
  // once the page itself is finished. Computers load it with the first click
  useEffect(() => {
    if (!matchMedia("(pointer: coarse)").matches) return;
    let timer: ReturnType<typeof setTimeout>;
    const prepare = () => {
      timer = setTimeout(() => setLoaded(true), 500);
    };
    if (document.readyState === "complete") prepare();
    else window.addEventListener("load", prepare, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("load", prepare);
    };
  }, []);

  const toggle = () => {
    // must happen right here in the tap, not later in an effect
    if (open) song.current?.pause();
    else song.current?.play();
    setLoaded(true);
    setOpen(!open);
  };

  return (
    <div className={styles.wrap}>
      <button
        className={`${styles.cassette} ${open ? styles.playing : ""}`}
        onClick={toggle}
        aria-expanded={open}
        aria-label={open ? "Hide the music player" : "Play a song"}
        title={open ? "Hide the player" : "Play a song"}
      >
        <span className={styles.body}>
          <span className={styles.reel} />
          <span className={`${styles.reel} ${styles.second}`} />
        </span>
      </button>
      {loaded && <SongPlayer open={open} ref={song} />}
    </div>
  );
}
