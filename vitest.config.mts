import { fileURLToPath } from "node:url";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/**/*.test.ts"],
    // The tests use a real database, which is slow when the machine is busy.
    testTimeout: 20_000,
    hookTimeout: 20_000,
    env: loadEnv(mode, process.cwd(), "NEXT_PUBLIC_"),
  },
}));
