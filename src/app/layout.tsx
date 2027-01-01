import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { iconUrl } from "@/components/logo";
import { readAppearance } from "@/lib/appearance/read";
import "./globals.css";

// `subsets` only names what to load in advance. The browser loads Cyrillic when a page contains it.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: { default: "JobPilot AI", template: "%s, JobPilot AI" },
  description: "Open-source career workspace",
  icons: { icon: iconUrl },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Reading cookies also keeps every page from being built in advance: each needs the nonce of its own request.
  const { theme, motion } = await readAppearance();

  return (
    <html lang="en" className={geist.variable} data-theme={theme} data-motion={motion}>
      <body>{children}</body>
    </html>
  );
}
