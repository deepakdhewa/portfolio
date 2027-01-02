import type { Metadata } from "next";
import MustardField from "@/components/MustardField";
import Scarecrow from "@/components/Scarecrow";
import { profile, routes } from "@/data/content";
import styles from "./not-found.module.css";

export const metadata: Metadata = {
  title: `404 · ${profile.name}`,
  robots: { index: false },
};

/** A pixel 4 in the page's text colour, 3 × 5 blocks. */
function Four({ className }: { className: string }) {
  return (
    <svg className={`${styles.four} ${className}`} viewBox="0 0 3 5" shapeRendering="crispEdges" aria-hidden>
      <path d="M0 0h1v2h1V0h1v5H2V3H0z" fill="currentColor" />
    </svg>
  );
}

export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.scene}>
        {/* the scarecrow's head is the 0 */}
        <h1 aria-label="404">
          <Four className={styles.first} />
          <Scarecrow />
          <Four className={styles.last} />
        </h1>
        {/* a wooden sign hanging from its arm */}
        <a className={styles.home} href={routes.home}>
          <span aria-hidden>←</span> Home
        </a>
      </div>
      <div className={styles.field}>
        <MustardField />
      </div>
    </main>
  );
}
