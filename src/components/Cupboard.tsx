import styles from "./Cupboard.module.css";

// A 3D steel cupboard (the almirah every Indian home has) built from flat CSS faces with
// pixel-art textures (public/images/cupboard). The two doors are hinged on the outside
// edges and swing out when `open` is true, showing what is on the shelves.

export default function Cupboard({ open }: { open: boolean }) {
  return (
    <span className={`${styles.cupboard} ${open ? styles.open : ""}`} aria-hidden>
      <span className={styles.shadow} />
      <span className={styles.scene}>
        <span className={`${styles.leg} ${styles.legLeft}`} />
        <span className={`${styles.leg} ${styles.legRight}`} />
        <span className={`${styles.leg} ${styles.legBack}`} />

        {/* the inside, seen through the opening in the frame */}
        <span className={styles.back} />
        <span className={styles.wall} />
        <span className={`${styles.shelf} ${styles.upper}`} />
        <span className={`${styles.shelf} ${styles.middle}`} />
        <span className={`${styles.shelf} ${styles.floor}`} />
        <span className={styles.things} />

        <span className={styles.top} />
        <span className={styles.side} />
        <span className={styles.frame} />

        <span className={`${styles.door} ${styles.left}`}>
          <span className={styles.outside} />
          <span className={styles.inside} />
        </span>
        <span className={`${styles.door} ${styles.right}`}>
          <span className={styles.outside} />
          <span className={styles.inside} />
        </span>
      </span>
    </span>
  );
}
