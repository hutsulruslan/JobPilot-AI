import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { POST } from "../src/app/api/mcp/route";

// The script that gives Claude Code its header for the local endpoint.
const script = resolve("scripts/mcp-local-headers.mjs");
let folder: string;

function runScript(cwd: string) {
  return new Promise<{ code: unknown; stdout: string; stderr: string }>((done) => {
    execFile(process.execPath, [script], { cwd }, (error, stdout, stderr) =>
      done({ code: error?.code ?? 0, stdout, stderr }),
    );
  });
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "jobpilot-"));
});

afterAll(() => rm(folder, { recursive: true }));

it("prints only a header that the endpoint accepts", async () => {
  const { code, stdout } = await runScript(process.cwd());
  expect(code).toBe(0);
  const headers = JSON.parse(stdout);
  expect(Object.keys(headers)).toEqual(["Authorization"]);

  const response = await POST(
    new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    }),
  );
  expect(response.status).toBe(200);
});

it.each([
  ["https://project.supabase.example", "project.supabase.example"],
  ["http://127.0.0.1@supabase.example", "supabase.example"],
  ["http://localhost.supabase.example", "localhost.supabase.example"],
])("refuses to sign in to %s", async (url, host) => {
  await writeFile(
    join(folder, ".env.local"),
    `NEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=placeholder\n`,
  );
  const { code, stdout, stderr } = await runScript(folder);
  expect(code).toBe(1);
  expect(stdout).toBe("");
  expect(stderr).toContain(`only to local Supabase, not ${host}`);
});
