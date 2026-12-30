import type { Metadata } from "next";
import { connection } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "JobPilot AI",
  description: "Open-source career workspace",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Every page needs the nonce of its own request, so none can be built in advance.
  await connection();

  return (
    <html lang="en">
      <body className="mx-auto max-w-xl p-6">{children}</body>
    </html>
  );
}
