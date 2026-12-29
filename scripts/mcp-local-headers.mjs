// Prints the Authorization header for the local MCP endpoint. Claude Code runs this
// script through `headersHelper` in .mcp.json on every connection and reads its stdout.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";

// The fictional user from supabase/seed.sql, where this password is already public.
const seededUser = { email: "olena@example.test", password: "jobpilot-local" };

function readEnv() {
  try {
    return parseEnv(readFileSync(".env.local", "utf8"));
  } catch {
    throw new Error("Cannot read .env.local. Run `npm run env:local`.");
  }
}

async function signIn() {
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key } = readEnv();
  if (!url || !key) throw new Error(".env.local has no Supabase URL or key. See .env.example.");

  const { hostname } = new URL(url);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") {
    throw new Error(`This script signs in only to local Supabase, not ${hostname}.`);
  }

  // Claude Code gives up after 10 seconds, so fail earlier with a reason.
  const response = await fetch(new URL("/auth/v1/token?grant_type=password", url), {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(seededUser),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  }).catch(() => {
    throw new Error(`Local Supabase does not answer at ${url}. Run \`npm run db:start\`.`);
  });
  if (!response.ok) {
    throw new Error(`Sign-in as ${seededUser.email} failed with ${response.status}. Try \`npm run db:reset\`.`);
  }
  const { access_token: token } = await response.json();
  return token;
}

try {
  console.log(JSON.stringify({ Authorization: `Bearer ${await signIn()}` }));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
