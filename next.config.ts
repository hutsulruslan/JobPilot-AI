import type { NextConfig } from "next";

// The content security policy is not here: it needs a new nonce for each page, see src/proxy.ts.
const securityHeaders = [
  // "no-referrer" would also remove the origin from form posts, and Next.js then refuses Server Actions.
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // For browsers that do not know frame-ancestors.
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()" },
];

if (process.env.VERCEL) {
  securityHeaders.push({ key: "Strict-Transport-Security", value: "max-age=63072000" });
}

const nextConfig: NextConfig = {
  // AGENTS.md is written by hand, so `next dev` must not add its own blocks to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default nextConfig;
