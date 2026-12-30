import { skills } from "@/data/content";
import styles from "./Skills.module.css";

/** A row of logos. The name shows in a bubble on hover, keyboard focus or tap. */
export default function Skills() {
  if (!skills.length) return null;
  return (
    <section id="skills" className={styles.skills}>
      <h2 className={styles.title}>Skills</h2>
      <ul className={`card ${styles.board}`}>
        {skills.map((s) => (
          <li key={s.name}>
            <span className={styles.skill} role="img" aria-label={s.name} tabIndex={0}>
              <img className={s.dark ? styles.dark : undefined} src={s.icon} alt="" width={42} height={42} />
              <span className={styles.tip} aria-hidden>
                {s.name}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
