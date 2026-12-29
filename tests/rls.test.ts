import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../src/lib/supabase/database.types";
import { connect, signIn } from "./support/local";

// Uses the fictional users from supabase/seed.sql and the same public key as the app.
const tables = ["profile_items", "vacancies", "analyses", "runs"] as const;
const permissionDenied = "42501";

const users = {
  olena: {
    id: "a0000000-0000-4000-8000-000000000001",
    runId: "a2000000-0000-4000-8000-000000000001",
    vacancyId: "a3000000-0000-4000-8000-000000000002",
    email: "olena@example.test",
    rows: { profile_items: 6, vacancies: 6, analyses: 1, runs: 1 },
  },
  marko: {
    id: "b0000000-0000-4000-8000-000000000001",
    runId: "b2000000-0000-4000-8000-000000000001",
    vacancyId: "b3000000-0000-4000-8000-000000000002",
    email: "marko@example.test",
    rows: { profile_items: 2, vacancies: 2, analyses: 1, runs: 1 },
  },
};

describe.each([
  { name: "olena", me: users.olena, other: users.marko },
  { name: "marko", me: users.marko, other: users.olena },
])("signed in as $name", ({ me, other }) => {
  let client: SupabaseClient<Database>;

  beforeAll(async () => {
    ({ client } = await signIn(me.email));
  });

  it.each(tables)("sees all of their own rows and nothing else in %s", async (table) => {
    const { data, error } = await client.from(table).select("user_id");
    expect(error).toBeNull();
    expect(data).toHaveLength(me.rows[table]);
    expect(new Set(data?.map((row) => row.user_id))).toEqual(new Set([me.id]));
  });

  it.each(tables)("gets nothing when asking for the other user's rows in %s", async (table) => {
    const { data, error } = await client.from(table).select("id").eq("user_id", other.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("cannot change their profile", async () => {
    const profile = client.from("profile_items");
    const inserted = await profile.insert({ user_id: me.id, kind: "skill", title: "Invented" });
    const updated = await profile.update({ confirmed_at: new Date().toISOString() }).eq("user_id", me.id);

    expect(inserted.error?.code).toBe(permissionDenied);
    expect(updated.error?.code).toBe(permissionDenied);
  });

  it.each(tables)("cannot delete from %s", async (table) => {
    const { error } = await client.from(table).delete().eq("user_id", me.id);
    expect(error?.code).toBe(permissionDenied);
  });

  // The analysis tools change the state of a vacancy or run, never its content or owner.
  it.each([
    ["vacancies", { user_id: other.id }],
    ["vacancies", { title: "Changed" }],
    ["vacancies", { description: "Changed" }],
    ["runs", { user_id: other.id }],
    ["runs", { trigger: "scheduled" }],
    ["runs", { claimed_count: 9 }],
    ["analyses", { recommendation: "apply" }],
  ] as const)("cannot update protected columns in %s: %o", async (table, change) => {
    const { error } = await client.from(table).update(change as never).eq("user_id", me.id);
    expect(error?.code).toBe(permissionDenied);
  });

  it("cannot add vacancies", async () => {
    const { error } = await client.from("vacancies").insert({ user_id: me.id, title: "New", description: "" });
    expect(error?.code).toBe(permissionDenied);
  });

  it.each(["vacancies", "runs"] as const)("changes nothing when updating the other user's %s", async (table) => {
    const { data, error } = await client.from(table).update({ status: "failed" }).eq("user_id", other.id).select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("cannot create runs or analyses for the other user", async () => {
    const run = await client.from("runs").insert({ user_id: other.id, trigger: "manual" });
    const analysis = await client.from("analyses").insert({
      user_id: other.id,
      vacancy_id: other.vacancyId,
      run_id: other.runId,
      recommendation: "apply",
    });
    expect(run.error?.code).toBe(permissionDenied);
    expect(analysis.error?.code).toBe(permissionDenied);
  });
});

describe("signed out", () => {
  it.each(tables)("cannot read %s", async (table) => {
    const { data, error } = await connect().from(table).select("id");
    expect(error?.code).toBe(permissionDenied);
    expect(data).toBeNull();
  });
});
