import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { connection } from "next/server";
import { iconUrl } from "@/components/logo";
import "./globals.css";

// `subsets` only names what to load in advance. The browser loads Cyrillic when a page contains it.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  title: { default: "JobPilot AI", template: "%s, JobPilot AI" },
  description: "Open-source career workspace",
  icons: { icon: iconUrl },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page needs the nonce of its own request, so none can be built in advance.
  await connection();

  return (
    <html lang="en" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
