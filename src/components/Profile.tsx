import { profile, socials } from "@/data/content";
import Cassette from "./Cassette";
import styles from "./Profile.module.css";

export default function Profile() {
  return (
    <section className={styles.profile}>
      <Cassette />
      <div className={styles.header}>
        <div className={styles.avatar}>
          <img src={profile.photo} alt={profile.name} />
        </div>
        <div className={styles.identity}>
          <h1 className={styles.name}>{profile.name}</h1>
          {profile.location && (
            <p className={styles.location}>
              <span className={styles.pin}>
                <img src="/icons/location.svg" alt="" width={18} height={18} />
              </span>
              {profile.location}
            </p>
          )}
        </div>
      </div>

      <p className={styles.intro}>{profile.intro}</p>

      <ul className={styles.socials}>
        {socials.map((s) => (
          <li key={s.name}>
            <a href={s.href} aria-label={s.name} className={styles.social} target="_blank" rel="noreferrer">
              <img src={s.icon} alt="" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
