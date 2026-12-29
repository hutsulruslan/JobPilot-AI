// Writes .env.local with the public values of the running local Supabase.
import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const file = ".env.local";
if (existsSync(file)) {
  console.log(`${file} already exists, left unchanged.`);
  process.exit(0);
}

const status = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8" }));
if (!status.API_URL || !status.PUBLISHABLE_KEY) {
  throw new Error("Supabase did not report its URL and publishable key. Is it running?");
}

writeFileSync(
  file,
  `NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}\n`,
);
console.log(`Wrote ${file}.`);
