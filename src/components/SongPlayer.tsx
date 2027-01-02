"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { music } from "@/data/content";
import styles from "./SongPlayer.module.css";

type YTPlayer = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, options: object) => YTPlayer };
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

// YouTube's own player script, loaded only when a player is needed
let api: Promise<YTApi> | null = null;
function loadApi() {
  api ??= new Promise<YTApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = null;
      s.remove();
      reject(new Error("YouTube is blocked"));
    };
    document.head.append(s);
  });
  return api;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const watch = `https://www.youtube.com/watch?v=${music.youtubeId}`;

function PlayIcon({ playing = false }: { playing?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      {playing ? (
        <path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" />
      ) : (
        <path d="M7 3.8v16.4a.6.6 0 0 0 .9.5l13-8.2a.6.6 0 0 0 0-1l-13-8.2a.6.6 0 0 0-.9.5z" />
      )}
    </svg>
  );
}

export type Song = { play(): void; pause(): void };

/**
 * The song card. The cover is the real YouTube player, which plays the whole song; the controls are ours.
 * While it isn't open, it is hidden and silent, but YouTube is already loaded.
 */
export default function SongPlayer({ open, ref }: { open: boolean; ref: Ref<Song> }) {
  const cover = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const wanted = useRef(open); // the cassette was clicked, maybe before YouTube was ready
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);

  useImperativeHandle(ref, () => ({
    play() {
      wanted.current = true;
      player.current?.playVideo();
    },
    pause() {
      wanted.current = false;
      player.current?.pauseVideo();
    },
  }));

  useEffect(() => {
    let gone = false;
    const box = cover.current!;
    loadApi()
      .then((YT) => {
        if (gone) return;
        const spot = document.createElement("div");
        box.append(spot);
        const p = new YT.Player(spot, {
          host: "https://www.youtube-nocookie.com",
          videoId: music.youtubeId,
          width: "100%",
          height: "100%",
          playerVars: { controls: 0, rel: 0, playsinline: 1, origin: location.origin },
          events: {
            onReady: () => {
              if (gone) return;
              player.current = p;
              setLength(p.getDuration());
              setReady(true);
              if (wanted.current) p.playVideo();
            },
            onStateChange: (e: { data: number }) => {
              if (gone) return;
              setPlaying(e.data === 1 || e.data === 3); // playing or buffering
              setLength(p.getDuration());
            },
            onError: () => !gone && setFailed(true),
          },
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      player.current?.destroy();
      player.current = null;
      box.replaceChildren();
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setTime(player.current?.getCurrentTime() ?? 0), 500);
    return () => clearInterval(id);
  }, [playing]);

  return (
    <div className={`${styles.card} ${styles.player} ${open ? "" : styles.waiting}`} data-song={open || undefined} role="region" aria-label="Music player">
      <div className={styles.cover} ref={cover} />
      <div className={styles.info}>
        <a className={styles.title} href={watch} target="_blank" rel="noreferrer">
          {music.title}
        </a>
        <p className={styles.artist}>{failed ? "Couldn't load. Tap the title to open YouTube." : music.artist}</p>
        <div className={styles.controls}>
          <button
            className={styles.play}
            disabled={!ready}
            onClick={() => (playing ? player.current?.pauseVideo() : player.current?.playVideo())}
            aria-label={playing ? "Pause" : "Play"}
            data-sfx
          >
            <PlayIcon playing={playing} />
          </button>
          <div className={styles.track}>
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(length))}
              value={Math.floor(time)}
              disabled={!ready}
              onChange={(e) => {
                const t = Number(e.target.value);
                setTime(t);
                player.current?.seekTo(t, true);
              }}
              style={{ "--done": `${length ? (time / length) * 100 : 0}%` } as React.CSSProperties}
              aria-label="Position in the song"
              aria-valuetext={`${clock(time)} of ${clock(length)}`}
              data-sfx
            />
            <div className={styles.times}>
              <span>{clock(time)}</span>
              <span>{clock(length)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
