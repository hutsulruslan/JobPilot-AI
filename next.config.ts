import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // AGENTS.md is written by hand, so `next dev` must not add its own blocks to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
};

export default nextConfig;
