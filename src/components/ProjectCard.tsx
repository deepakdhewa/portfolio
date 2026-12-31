import type { Project } from "@/data/content";
import XEmbed from "./XEmbed";
import YouTubeEmbed from "./YouTubeEmbed";
import { isXPost, youTubeId } from "@/lib/video";
import styles from "./ProjectCard.module.css";

export default function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  const { status, image, video } = project;
  const primary = project.primary?.href ? project.primary : null;
  const site = project.site?.href ? project.site : null;
  return (
    <article className={`card ${styles.project} ${featured ? styles.featured : ""}`}>
      <div className={styles.body}>
        {!featured && project.image && (
          <a
            className={styles.shot}
            href={primary?.href ?? site?.href ?? "#"}
            target="_blank"
            rel="noreferrer"
            tabIndex={-1}
            aria-hidden
          >
            <img src={project.image} alt="" loading="lazy" />
          </a>
        )}
        <h3 className={styles.name}>
          {project.logo && <img className={styles.logo} src={project.logo} alt="" width={40} height={40} />}
          {project.name}
          {status && <span className={`status-pill ${styles.status}`}>{status}</span>}
        </h3>
        <p className={styles.description}>
          {project.description.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        {(primary || site) && (
          <div className={styles.actions}>
            {primary && (
              <a
                className={`${styles.download} ${primary.icon ? "" : styles.noIcon}`}
                href={primary.href}
                target={primary.href.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
              >
                {primary.icon === "apple" && <img src="/icons/apple.svg" alt="" width={20} height={20} />}
                {primary.label}
              </a>
            )}
            {site && (
              <a className={styles.site} href={site.href} target={site.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                {site.label}
                <img src="/icons/link-out.svg" alt="" width={14} height={14} />
              </a>
            )}
          </div>
        )}
      </div>

      {featured && (video || image) && (
        <div className={`${styles.launch} ${video || image ? styles.hasVideo : ""} ${video && isXPost(video) ? styles.launchX : ""}`}>
          {!video && image ? (
            <img src={image} alt={`${project.name} screenshot`} />
          ) : !video ? null : youTubeId(video) ? (
            <YouTubeEmbed id={youTubeId(video)!} title={`${project.name} launch video`} />
          ) : isXPost(video) ? (
            <XEmbed url={video} />
          ) : (
            <video src={video} autoPlay muted loop playsInline controls />
          )}
        </div>
      )}
    </article>
  );
}
