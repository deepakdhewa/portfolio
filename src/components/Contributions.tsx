"use client";

import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { contributions, github } from "@/data/content";
import styles from "./Contributions.module.css";

// Contribution levels 0–4 (theme-aware, defined in globals.css)
const LEVELS = ["var(--c0)", "var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
const COLUMN_STEP = 17.85;
const WEEKS = 53;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// Public, CORS-enabled mirror of the GitHub contribution calendar
const API = `https://github-contributions-api.jogruber.de/v4/${github.username}?y=last`;
const CACHE = "contributions";

type Day = { date: string; count: number; level: number };
type Calendar = { total: number; days: Day[] };
type Cell = Day & { week: number; weekday: number };

const short = (date: string) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8))}`;
const long = (date: string) => `${short(date)}, ${date.slice(0, 4)}`;
const month = (date: string) => `${short(date).slice(0, 3)} ${date.slice(0, 4)}`;
const range = (days: Day[]) => (days.length > 1 ? `${short(days[0].date)} – ${short(days[days.length - 1].date)}` : days.length ? short(days[0].date) : "–");
const amount = (n: number) => `${n || "No"} contribution${n === 1 ? "" : "s"}`;

/** The busiest day, and the longest and the current run of days with contributions. */
function records(days: Day[]) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const busiest = sorted.reduce((best, d) => (d.count >= best.count ? d : best));
  let run: Day[] = [];
  let longest: Day[] = [];
  let current: Day[] = [];
  sorted.forEach((d, i) => {
    // today isn't over yet, so an empty today doesn't end the current run
    if (i === sorted.length - 1 && !d.count) current = run;
    run = d.count ? [...run, d] : [];
    if (run.length && run.length >= longest.length) longest = run;
    if (i === sorted.length - 1 && d.count) current = run;
  });
  return { sorted, busiest, longest, current };
}

/** Lay the days out in GitHub's grid: one column per week, Sunday on top. */
function layout(days: Day[]) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const first = new Date(sorted[0].date + "T00:00:00Z").getUTCDay();
  const cells = sorted.map((d, i) => ({ ...d, week: Math.floor((i + first) / 7), weekday: (i + first) % 7 }));
  const shift = Math.max(0, cells[cells.length - 1].week - (WEEKS - 1)); // keep the newest 53 weeks
  const placed = cells.map((c) => ({ ...c, week: c.week - shift })).filter((c) => c.week >= 0);
  // month label above the week that holds the 1st of each month
  const months: [string, number][] = [];
  for (const c of placed) {
    if (c.date.endsWith("-01")) {
      const prev = months[months.length - 1];
      if (!prev || c.week - prev[1] >= 3) months.push([MONTHS[Number(c.date.slice(5, 7)) - 1], c.week]);
    }
  }
  return { placed, months };
}

const Days = memo(function Days({ cells }: { cells: Cell[] }) {
  return cells.map((c, i) => (
    <span key={c.date} data-day={i} className={styles.cell} style={{ background: LEVELS[c.level], gridColumn: c.week + 1, gridRow: c.weekday + 1 }} />
  ));
});

export default function Contributions() {
  const [cal, setCal] = useState<Calendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const scroll = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!github.username) return;
    try {
      const saved = localStorage.getItem(CACHE);
      if (saved) setCal(JSON.parse(saved));
    } catch {}
    fetch(API)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: { total: Record<string, number>; contributions: Day[] }) => {
        if (!data.contributions?.length) throw new Error("empty");
        const next = { total: data.total.lastYear ?? data.contributions.reduce((n, d) => n + d.count, 0), days: data.contributions };
        setCal(next);
        try {
          localStorage.setItem(CACHE, JSON.stringify(next));
        } catch {}
      })
      .catch(() => setFailed(true));
  }, []);

  const grid = useMemo(() => (cal ? layout(cal.days) : null), [cal]);
  const best = useMemo(() => (cal ? records(cal.days) : null), [cal]);

  // on phones the year is wider than the screen: start at today
  useEffect(() => {
    if (grid && scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth;
  }, [grid]);

  if (!github.username) return null;

  const cells = grid?.placed ?? [];
  const day = picked === null ? undefined : cells[picked];

  const point = (e: PointerEvent) => {
    const at = (e.target as Element).closest("[data-day]")?.getAttribute("data-day");
    if (at) setPicked(Number(at));
  };
  const move = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step || !cells.length) return;
    e.preventDefault();
    const next = picked === null ? cells.length - 1 : Math.min(cells.length - 1, Math.max(0, picked + step));
    setPicked(next);
    const box = scroll.current!;
    const x = cells[next].week * COLUMN_STEP;
    if (x < box.scrollLeft + 40 || x > box.scrollLeft + box.clientWidth - 80) box.scrollLeft = x - box.clientWidth / 2;
  };

  const stats = cal && best && [
    ["1 year total", cal.total, "contribution", [long, month].map((name) => `${name(best.sorted[0].date)} – ${name(best.sorted[best.sorted.length - 1].date)}`)],
    ["Busiest day", best.busiest.count, "contribution", best.busiest.count ? short(best.busiest.date) : "–"],
    ["Longest streak", best.longest.length, "day", range(best.longest)],
    ["Current streak", best.current.length, "day", range(best.current)],
  ] as const;

  return (
    <section className={`card ${styles.panel}`}>
      <header className={styles.header}>
        <h2 className={styles.total}>
          {cal ? (
            <>
              <b>{cal.total.toLocaleString("en-US")}</b> contributions {contributions.period}
            </>
          ) : failed ? (
            "My contributions"
          ) : (
            "Loading contributions…"
          )}
        </h2>
        <a className={styles.github} href={contributions.githubHref} target="_blank" rel="noreferrer">
          <img src="/icons/github-mark.svg" alt="" width={18} height={18} />
          <span>GitHub ↗</span>
        </a>
      </header>

      <div className={styles.year}>
        <div className={styles.weekdays} aria-hidden>
          {["Mon", "Wed", "Fri"].map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <div className={styles.scroll} ref={scroll}>
          <div
            className={styles.calendar}
            tabIndex={grid ? 0 : undefined}
            role="group"
            aria-label="Contributions by day. Use the arrow keys to move."
            onPointerOver={point}
            onPointerDown={point}
            onPointerLeave={(e) => e.pointerType === "mouse" && setPicked(null)}
            onBlur={() => setPicked(null)}
            onKeyDown={move}
          >
            <div className={styles.months} aria-hidden>
              {grid?.months.map(([label, week]) => (
                <span key={`${label}-${week}`} style={{ left: week * COLUMN_STEP }}>
                  {label}
                </span>
              ))}
            </div>
            <div className={`${styles.grid} ${grid ? "" : styles.loading}`}>
              {grid ? (
                <Days cells={cells} />
              ) : (
                Array.from({ length: WEEKS * 7 }, (_, i) => <span key={i} className={styles.cell} style={{ background: LEVELS[0] }} />)
              )}
              {day && <span className={styles.picked} style={{ gridColumn: day.week + 1, gridRow: day.weekday + 1 }} />}
            </div>
          </div>
        </div>
      </div>

      {stats && (
        <dl className={styles.stats}>
          {stats.map(([name, value, unit, when]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                <b>{value.toLocaleString("en-US")}</b> {unit}
                {value === 1 ? "" : "s"}
              </dd>
              <dd className={styles.when}>
                {typeof when === "string" ? (
                  when
                ) : (
                  <>
                    <span className={styles.wide}>{when[0]}</span>
                    <span className={styles.narrow}>{when[1]}</span>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <footer className={styles.footer}>
        <p aria-live="polite">
          {day ? (
            <>
              <b>{amount(day.count)}</b> on {long(day.date)}
            </>
          ) : (
            <>
              <span className={styles.mouse}>Hover a day for details · arrow keys to explore</span>
              <span className={styles.touch}>Tap a day for details</span>
            </>
          )}
        </p>
        <div className={styles.legend} aria-hidden>
          Less
          {LEVELS.map((color) => (
            <span key={color} className={styles.cell} style={{ background: color }} />
          ))}
          More
        </div>
      </footer>
    </section>
  );
}
