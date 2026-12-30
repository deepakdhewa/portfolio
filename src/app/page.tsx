import Cover from "@/components/Cover";
import Profile from "@/components/Profile";
import Work from "@/components/Work";
import Skills from "@/components/Skills";
import Contributions from "@/components/Contributions";
import ProjectCard from "@/components/ProjectCard";
import { projects, routes } from "@/data/content";
import Lantern from "@/components/Lantern";
import Footer from "@/components/Footer";
import TabBar from "@/components/TabBar";
import AgentView from "@/components/AgentView";
import styles from "./page.module.css";

export default function Home() {
  return (
    <>
      <main className={styles.page}>
        <div className={styles.lantern}>
          <Lantern />
        </div>
        <Cover />
        <Profile />
        <AgentView />
        <div className="human-only">
          <Work />
          <Skills />
          <Contributions />
          <section id="projects" className={styles.projects}>
            {projects.featured.map((p) => (
              <ProjectCard key={p.name} project={p} featured />
            ))}
            {projects.pair.length > 0 && (
              <div className={styles.pair}>
                {projects.pair.map((p) => (
                  <ProjectCard key={p.name} project={p} />
                ))}
              </div>
            )}
            <a className={styles.allProjects} href={routes.projects}>
              All projects <span aria-hidden>→</span>
            </a>
          </section>
          <img className={styles.steps} src="/images/growing-up.jpg" alt="Growing up means realizing that not everything stays, and that’s okay." width={1080} height={360} />
        </div>
      </main>
      <Footer />
      <TabBar />
    </>
  );
}
