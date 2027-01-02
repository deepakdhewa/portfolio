// All editable portfolio content lives here.

export const profile = {
  name: "Deepak Dhewa",
  location: "Bhiwani, Haryana",
  intro: "student | developer\ni love equities and tmkoc ;)", // \n starts a new line
  photo: "/images/profile.jpg",
  // used in search results, link previews and /llms.txt
  summary:
    "Student and developer. Built DropKaro, for sending files between your phone and any computer.",
  site: "https://deepakdhewa.pages.dev", // used in link previews; change it if you add your own domain
  // Banner slideshow: changes every few seconds. `position` picks which part of the photo shows.
  banners: [
    { src: "/images/banner-cave.jpg", position: "center 48%", alt: "Lantern-lit stone cave" },
    { src: "/images/banner-house.jpg", position: "center 55%", alt: "Cozy pixel cottage with a sunny window" },
    { src: "/images/banner-meadow.jpg", position: "center 62%", alt: "Cherry-blossom meadow" },
  ],
};

export const github = {
  username: "deepakdhewa",
  url: "https://github.com/deepakdhewa",
};

// Visitor stats (GoatCounter). Empty = no analytics script on the page.
export const analytics = {
  goatcounter: "", // TODO: "https://YOUR-CODE.goatcounter.com/count"
};

// The cassette: a YouTube video id (the part after v= in a link). YouTube plays the whole song without a login.
export const music = {
  youtubeId: "NWteiffQNlw",
  title: "I Met Her Again",
  artist: "Maan Panu, tav",
};

// Icons under the intro.
export const socials = [
  { name: "X", icon: "/icons/x.svg", href: "https://x.com/DeepakDhewa26" },
  { name: "LinkedIn", icon: "/icons/linkedin.svg", href: "https://www.linkedin.com/in/deepakdhewa/" },
  { name: "GitHub", icon: "/icons/github.svg", href: github.url },
  // Ready to use: { name: "Instagram", icon: "/icons/instagram.svg", href: "…" }
  // Ready to use: { name: "Resume", icon: "/icons/resume.svg", href: "/resume.pdf" } with the PDF at public/resume.pdf
];

// The "Work" section — your experience. `mark` is the letter tile shown instead of a logo.
export type Job = { org: string; role: string; period?: string; href?: string; logo?: string; mark: string; tint: string };
// Empty for now, which hides the section. Add entries like this to bring it back:
// { org: "Company", role: "Role", period: "Now", href: "https://…", mark: "C", tint: "#2f6fed" },
export const work: Job[] = [];

// The "Skills" section. `dark` marks black logos, which are flipped to light in the dark theme.
export type Skill = { name: string; icon: string; dark?: boolean };
export const skills: Skill[] = [
  { name: "TypeScript", icon: "/icons/skills/typescript.svg" },
  { name: "JavaScript", icon: "/icons/skills/javascript.svg" },
  { name: "Python", icon: "/icons/skills/python.svg" },
  { name: "Java", icon: "/icons/skills/java.svg" },
  { name: "Node.js", icon: "/icons/skills/nodejs.svg" },
  { name: "React", icon: "/icons/skills/react.svg" },
  { name: "Next.js", icon: "/icons/skills/nextjs.svg", dark: true },
  { name: "Tailwind CSS", icon: "/icons/skills/tailwindcss.svg" },
  { name: "Express", icon: "/icons/skills/express.svg", dark: true },
  { name: "Cloudflare", icon: "/icons/skills/cloudflare.svg" },
  { name: "Git", icon: "/icons/skills/git.svg" },
  { name: "GitHub", icon: "/icons/skills/github.svg", dark: true },
  { name: "MongoDB", icon: "/icons/skills/mongodb.svg" },
  { name: "MySQL", icon: "/icons/skills/mysql.svg", dark: true },
  { name: "Figma", icon: "/icons/skills/figma.svg" },
  { name: "AWS", icon: "/icons/skills/aws.svg", dark: true },
];

export const contributions = {
  // the calendar itself is fetched live from GitHub (see Contributions.tsx)
  period: "in the last year",
  githubHref: github.url,
};

export type Project = {
  name: string;
  description: string[];
  /** Small logo in front of the name */
  logo?: string;
  /** Optional label after the name, e.g. "In progress" */
  status?: string;
  /** Light pill button, e.g. "Download for Mac" or "Open app" */
  primary?: { label: string; href: string; icon?: "apple" | "github" };
  /** Plain link next to it, e.g. the website or repo */
  site?: { label: string; href: string };
  /** Screenshot: top of the card, or the right half of the featured card when there is no video */
  image?: string;
  /** Launch video shown on the right of the featured card: YouTube or X link, or "/videos/dropkaro.mp4" */
  video?: string;
};

// FocusKaro is hidden for now; true brings it back on the home page and the projects page
const SHOW_FOCUSKARO: boolean = false;

const dropKaro: Project = {
  name: "DropKaro",
  description: ["Send files between your phone", "and any computer. No login."],
  logo: "/icons/projects/dropkaro.svg",
  image: "/images/projects/dropkaro.jpg",
  primary: { label: "Open DropKaro", href: "https://dropkaro.pages.dev" },
  site: { label: "How it works", href: "https://dropkaro.pages.dev/help/how-it-works" },
};

// Still being built, so there is no link yet; add `primary` here and `site` or `repo` below when it is out
const slot: Project = {
  name: "Slot",
  description: ["VTOP, sorted. A simpler view", "of the VIT student portal."],
  status: "In progress",
  logo: "/icons/projects/slot.svg",
  image: "/images/projects/slot.jpg",
};

const focusKaro: Project = {
  name: "FocusKaro",
  description: ["A free study timer for students", "who put things off."],
  image: "/images/projects/focuskaro.jpg",
  primary: { label: "Open FocusKaro", href: "https://focuskaro.pages.dev" },
  site: { label: "How it works", href: "https://focuskaro.pages.dev/#how" },
};

export const projects = {
  /** Wide cards, screenshot or video on the right */
  featured: SHOW_FOCUSKARO ? [dropKaro, slot, focusKaro] : [dropKaro, slot],
  /** Smaller cards, two per row, below the wide ones */
  pair: [] as Project[],
};

// Projects page: one cupboard each, in this order
export type Repo = {
  name: string;
  description: string;
  status?: string;
  repo?: string;
  site?: string;
  language?: string;
  image?: string;
  /** What the project window shows */
  overview?: { tagline: string; about: string[]; highlights: string[]; stack: string[] };
};
const repos: Repo[] = [
  {
    name: "DropKaro",
    description: "Send files between your phone and any computer, with no login. Built on Cloudflare.",
    site: "https://dropkaro.pages.dev",
    image: "/images/projects/dropkaro.jpg",
    overview: {
      tagline: "Send files to any device, no login needed.",
      about: [
        "DropKaro moves files between your phone and any computer without a login, mail or a pendrive. Type any name for your page, open the same name on the other device, and download the file there.",
      ],
      highlights: [
        "Private drop: scan a code, and only that phone and computer see the files",
        "Files up to 50 MB over the internet, or 2 GB on the same Wi-Fi",
        "Files on a page are deleted after 48 hours",
        "Paste code, text or a screenshot, or send a whole folder as a ZIP",
        "View PDFs, pictures, code and videos before downloading",
      ],
      stack: ["Cloudflare"],
    },
  },
  {
    name: "Slot",
    description: "A browser extension that gives VIT students a simpler, unofficial view of VTOP, the student portal.",
    status: "In progress",
    image: "/images/projects/slot.jpg",
    overview: {
      tagline: "VTOP, sorted.",
      about: [
        "Slot is a browser extension that gives VIT students a simpler view of VTOP, the student portal. It is unofficial and still being built. The screenshot shows made-up data.",
      ],
      highlights: [
        "Home shows the next class, its room and what is left today",
        "Timetable by day or week",
        "Attendance for each course, with how many classes you can miss and stay at 75%",
        "Exams, grades, assignments and the academic calendar in one place",
        "One button brings back the original VTOP",
      ],
      stack: ["JavaScript", "Chrome extension"],
    },
  },
  {
    name: "FocusKaro",
    description: "A free study timer for students who put things off, with streaks, active recall and spaced repetition.",
    site: "https://focuskaro.pages.dev",
    image: "/images/projects/focuskaro.jpg",
    overview: {
      tagline: "Study a little every day.",
      about: [
        "FocusKaro is a free study timer for students who put things off. Press Start, study for as little as five minutes, then write what you remember. No account needed.",
      ],
      highlights: [
        "Focus timer from 5 minutes to 3 hours",
        "Active recall: every session ends on a blank page to write from memory",
        "Spaced repetition: topics come back after 1, 3, 7 and 21 days, then until the exam",
        "Five minutes a day keeps the streak going",
        "Exam countdown, with subjects ready for JEE, NEET and UPSC",
      ],
      stack: [],
    },
  },
];
export const allProjects = repos.filter((p) => SHOW_FOCUSKARO || p.name !== "FocusKaro");

export const contact = {
  email: "deepakdhewa26@gmail.com",
  copyright: "© 2027 Deepak Dhewa",
};

// The "message me" box, all in small letters
export const messages = {
  about: "ask about my work, suggest something, or just say hi. i read every message, and you can see my reply here.",
  closing: "built with ❤️ and plenty of caffeine! ☕",
  // the mail that a click on the address starts
  mailSubject: "Hello from your portfolio",
  mailDraft: "Hi Deepak,\n\nI saw your portfolio, and I am writing about:\n\n\nThanks,\n",
};

export const routes = {
  home: "/",
  projects: "/projects",
};
