import type { Metadata } from "next";
import Script from "next/script";
import localFont from "next/font/local";
import { themeInitScript } from "@/lib/theme";
import ClickSound from "@/components/ClickSound";
import Butterfly from "@/components/Butterfly";
import { allProjects, analytics, contact, github, profile, skills, socials, work } from "@/data/content";
import "./globals.css";

// Schibsted Grotesk, kept in the repo so builds never depend on Google Fonts
const sans = localFont({
  src: "../fonts/SchibstedGrotesk.woff2",
  weight: "400 900",
  // same characters as the Google Fonts version; the rest (like arrows) use the system font
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(profile.site || "http://localhost:3000"),
  title: profile.name,
  description: profile.summary,
  // link previews (X, LinkedIn, WhatsApp, Slack, iMessage…); the image is app/opengraph-image.png
  openGraph: {
    title: profile.name,
    description: profile.summary,
    url: profile.site || undefined,
    siteName: profile.name,
    type: "profile",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: profile.name,
    description: profile.summary,
  },
  alternates: { types: { "text/plain": "/llms.txt" } },
  // the doodle; the ?v= makes browsers drop any favicon they cached before
  icons: {
    icon: [
      { url: "/icon.png?v=3", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico?v=3", sizes: "any" },
    ],
    // Home-screen icons. An iPhone picks one when the site is added and keeps it; ones that ignore
    // `media` take the first. The light one is see-through, with a white face so it survives dark mode.
    apple: [
      { url: "/apple-touch-icon.png?v=4", sizes: "180x180", media: "(prefers-color-scheme: dark)" },
      { url: "/apple-touch-icon-light.png?v=1", sizes: "180x180", media: "(prefers-color-scheme: light)" },
    ],
  },
};

// Structured data so search engines and AI agents know who this page is about
const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  url: profile.site || undefined,
  email: contact.email ? `mailto:${contact.email}` : undefined,
  description: profile.summary,
  homeLocation: profile.location ? { "@type": "Place", name: profile.location } : undefined,
  jobTitle: work[0]?.role,
  worksFor: work[0] && { "@type": "Organization", name: work[0].org, url: work[0].href },
  knowsAbout: skills.map((s) => s.name),
  sameAs: [github.url, ...socials.map((s) => s.href).filter((h) => h !== github.url)].filter((h) => h.startsWith("http")),
  owns: allProjects.map((p) => ({ "@type": "CreativeWork", name: p.name, url: p.site ?? p.repo })),
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personJsonLd) }} />
      </head>
      <body className={sans.variable}>
        {children}
        <ClickSound />
        {/* Visitor stats (no cookies, so no cookie banner) */}
        {analytics.goatcounter && (
          <Script
            data-goatcounter={analytics.goatcounter}
            src="https://gc.zgo.at/count.js"
            strategy="afterInteractive"
          />
        )}
        <Butterfly />
      </body>
    </html>
  );
}
