import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "SkillForge — Learn. Build. Get Hired.",
    template: "%s | SkillForge",
  },
  description:
    "SkillForge is an LMS and Talent Portal that connects skilled learners with top companies.",
  keywords: ["LMS", "e-learning", "talent", "placement", "courses", "skills"],
  authors: [{ name: "SkillForge" }],
  openGraph: {
    type: "website",
    title: "SkillForge",
    description: "Learn. Build. Get Hired.",
    siteName: "SkillForge",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen bg-[#0a0a0f] text-[#e2e8f0] antialiased">
        {children}
      </body>
    </html>
  );
}
