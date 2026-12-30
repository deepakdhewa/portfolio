"use client";

import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { routes } from "@/data/content";
import styles from "./TabBar.module.css";

type Tab = { id: "home" | "skills" | "projects" | "contact"; label: string; icon: ReactNode };

const TABS: Tab[] = [
  {
    id: "home",
    label: "Home",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M12 3.2 3.4 10.6V20a.8.8 0 0 0 .8.8h5.2v-6h5.2v6h5.2a.8.8 0 0 0 .8-.8v-9.4Z" />
      </svg>
    ),
  },
  {
    id: "skills",
    label: "Skills",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7.5 7-5 5 5 5M16.5 7l5 5-5 5M13.8 4.5l-3.6 15" />
      </svg>
    ),
  },
  {
    id: "projects",
    label: "Projects",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" />
      </svg>
    ),
  },
  { id: "contact", label: "Contact", icon: <img src="/icon.png?v=3" alt="" width={28} height={28} /> },
];

/** Floating bar at the bottom of phone screens. The highlight follows the section being read. */
export default function TabBar({ page = "home" }: { page?: "home" | "projects" }) {
  const [active, setActive] = useState<Tab["id"]>(page);
  // set while a tap is scrolling the page, so the highlight doesn't visit every tab on the way
  const jumping = useRef(false);

  useEffect(() => {
    let idle: ReturnType<typeof setTimeout>;
    const update = () => {
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      if (left < 80 && scrollY > 80) return setActive("contact");
      if (page === "projects") return setActive("projects");
      const reached = (["projects", "skills"] as const).find((id) => {
        const el = document.getElementById(id);
        return el && el.getBoundingClientRect().top < innerHeight * 0.45;
      });
      setActive(reached ?? "home");
    };
    const onScroll = () => {
      if (!jumping.current) return update();
      clearTimeout(idle);
      idle = setTimeout(() => {
        jumping.current = false;
        update();
      }, 150);
    };
    const first = requestAnimationFrame(update);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(first);
      clearTimeout(idle);
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, [page]);

  const go = (e: MouseEvent, id: Tab["id"]) => {
    const end = document.documentElement.scrollHeight - innerHeight;
    let top: number;
    if (id === page) top = 0;
    else if (id === "contact") top = end;
    else {
      const el = document.getElementById(id);
      if (!el) return; // it lives on the home page: follow the link
      top = Math.min(end, el.getBoundingClientRect().top + scrollY - 24);
    }
    e.preventDefault();
    setActive(id);
    if (Math.abs(top - scrollY) < 2) return;
    jumping.current = true;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollTo({ top, behavior: calm ? "auto" : "smooth" });
  };

  const index = TABS.findIndex((t) => t.id === active);
  return (
    <nav className={`human-only ${styles.bar}`} aria-label="Sections">
      <span className={styles.pill} style={{ transform: `translateX(${index * 100}%)` }} aria-hidden />
      {TABS.map((t) => (
        <a
          key={t.id}
          className={styles.tab}
          href={t.id === "home" ? routes.home : t.id === "contact" ? "#contact" : `${routes.home}#${t.id}`}
          aria-label={t.label}
          aria-current={t.id === active ? "true" : undefined}
          onClick={(e) => go(e, t.id)}
        >
          {t.icon}
        </a>
      ))}
    </nav>
  );
}
