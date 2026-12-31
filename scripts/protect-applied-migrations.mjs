// Claude Code hook, see .claude/settings.json. Refuses edits of migrations that `staging` already has:
// they never run again, so a change would silently not arrive. It only stops an agent early. The real
// guard is scripts/migrate-existing-data.sh in CI, which also covers changes made through a shell.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

const file = JSON.parse(readFileSync(0, "utf8")).tool_input?.file_path ?? "";

if (/[\\/]supabase[\\/]migrations[\\/][^\\/]+$/.test(file)) {
  const applied = execFileSync("git", ["ls-tree", "--name-only", "origin/staging", "--", basename(file)], {
    cwd: dirname(file),
    encoding: "utf8",
  });
  if (applied.trim()) {
    console.error(
      `${basename(file)} is already in staging and never runs again. Add a new migration instead. ` +
        "If it failed on staging, ask the maintainer and follow docs/staging-setup.md.",
    );
    process.exit(2);
  }
}
