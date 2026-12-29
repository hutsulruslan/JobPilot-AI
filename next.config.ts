import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Agent instructions live only in CLAUDE.md, so `next dev` must not generate AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
