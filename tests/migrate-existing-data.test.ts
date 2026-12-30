import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// The refusals of the CI script, in a temporary repository and with a fake Supabase CLI.
// CI runs the script itself with a real database. On Windows `bash` may be WSL, so set BASH_FOR_TESTS there.
const bash = process.env.BASH_FOR_TESTS ?? "bash";
const script = resolve("scripts/migrate-existing-data.sh");
const applied = "20260101000000_applied.sql";
const failed = "20260102000000_failed.sql";
let folder: string;

const git = (...args: string[]) => execFileSync("git", args, { cwd: folder, encoding: "utf8" }).trim();
const write = (path: string, text: string) => writeFileSync(join(folder, path), text);
const migration = (name: string) => `supabase/migrations/${name}`;

function commit() {
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.test", "commit", "-qm", "Test");
  return git("rev-parse", "HEAD");
}

function run(base: string, env: Record<string, string> = {}) {
  const result = spawnSync(bash, [script.replaceAll("\\", "/"), base], {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, FAILED_MIGRATION: "", PATH: `${join(folder, "bin")}${delimiter}${process.env.PATH}`, ...env },
  });
  const calls = join(folder, "calls.log");
  return { status: result.status, output: result.stdout, calls: existsSync(calls) ? readFileSync(calls, "utf8") : "" };
}

describe.skipIf(process.platform === "win32" && !process.env.BASH_FOR_TESTS)("migrating existing data", () => {
  let base: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "jobpilot-"));
    git("init", "-q");
    mkdirSync(join(folder, "bin"));
    mkdirSync(join(folder, "supabase/migrations"), { recursive: true });
    write("bin/npx", '#!/usr/bin/env bash\necho "$*" >> calls.log\n[ -z "$FAIL_ON" ] || [[ "$*" != *"$FAIL_ON"* ]]\n');
    chmodSync(join(folder, "bin/npx"), 0o755);
    write(".gitignore", "calls.log\n");
    write("supabase/config.jsonc", "{}");
    write(migration(applied), "select 1;");
    write(migration(failed), "select broken;");
    base = commit();
  });

  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  it("applies a new migration", () => {
    write(migration("20260103000000_new.sql"), "select 3;");
    commit();
    const { status, calls } = run(base);
    expect(status).toBe(0);
    expect(calls).toContain("supabase migration up");
  });

  it.each([
    ["changed", () => write(migration(applied), "select 2;")],
    ["deleted", () => rmSync(join(folder, migration(applied)))],
  ])("refuses a %s migration before touching a database", (_, change) => {
    change();
    commit();
    expect(run(base)).toMatchObject({ status: 1, output: expect.stringContaining(applied), calls: "" });
  });

  it("lets only the named failed migration change", () => {
    write(migration(failed), "select 2;");
    commit();
    expect(run(base).status).toBe(1);
    expect(run(base, { FAILED_MIGRATION: failed }).status).toBe(0);

    write(migration(applied), "select 2;");
    commit();
    const { status, output } = run(base, { FAILED_MIGRATION: failed });
    expect(status).toBe(1);
    expect(output).toContain(applied);
    expect(output).not.toContain(failed);
  });

  it("refuses an unknown commit", () => {
    expect(run("c0ffee")).toMatchObject({ status: 1, calls: "" });
  });

  it("starts empty when the base has no database", () => {
    const { status, calls } = run("0".repeat(40));
    expect(status).toBe(0);
    expect(calls).not.toContain("migration up");
  });

  it("fails when a migration fails", () => {
    expect(run(base, { FAIL_ON: "migration up" }).status).not.toBe(0);
  });
});
