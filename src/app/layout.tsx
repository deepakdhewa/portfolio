import type { Metadata } from "next";
import Script from "next/script";
import { Schibsted_Grotesk } from "next/font/google";
import { themeInitScript } from "@/lib/theme";
import ClickSound from "@/components/ClickSound";
import Bee from "@/components/Bee";
import { allProjects, analytics, contact, github, profile, skills, socials, work } from "@/data/content";
import "./globals.css";

const sans = Schibsted_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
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
  // profile photo; the ?v= makes browsers drop any favicon they cached before
  icons: {
    icon: [
      { url: "/icon.png?v=2", type: "image/png", sizes: "192x192" },
      { url: "/favicon.ico?v=2", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png?v=2",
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
        <Bee />
      </body>
    </html>
  );
}
