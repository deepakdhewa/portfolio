import { allProjects, contact, github, profile, skills, socials, work } from "@/data/content";

/**
 * A plain-text (Markdown) profile for AI agents and crawlers.
 * Built from content.ts so it always matches the site. Served on the page
 * (Agent mode) and as /llms.txt.
 */
export function agentProfileText(): string {
  const [now, ...before] = work;
  const links = socials.filter((s) => s.href.startsWith("http"));

  return [
    `# ${profile.name}`,
    "",
    `> ${profile.summary}${profile.location ? ` Based in ${profile.location}.` : ""}`,
    ...(now ? ["", "## Work", `- Now: ${now.role} at ${now.org}${now.href ? ` (${now.href})` : ""}`] : []),
    ...before.map((w) => `- Before: ${w.role} at ${w.org}${w.href ? ` (${w.href})` : ""}`),
    "",
    "## Projects",
    ...allProjects.map((p) => {
      const urls = [p.site, p.repo].filter(Boolean).join(" · ");
      return `- ${p.name}${p.status ? ` (${p.status})` : ""}${p.description ? `: ${p.description}` : ""}${urls ? ` ${urls}` : ""}`;
    }),
    ...(skills.length ? ["", "## Skills", skills.map((s) => s.name).join(", ")] : []),
    "",
    "## Links",
    ...(profile.site ? [`- Website: ${profile.site}`] : []),
    ...(github.url.startsWith("http") ? [`- GitHub: ${github.url}`] : []),
    ...links.filter((s) => s.href !== github.url).map((s) => `- ${s.name}: ${s.href}`),
    ...(contact.email ? [`- Email: ${contact.email}`] : []),
    "",
  ].join("\n");
}
