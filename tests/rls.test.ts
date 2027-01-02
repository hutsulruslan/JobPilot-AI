import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../src/lib/supabase/database.types";
import {
  addProfileItem,
  addVacancies,
  connect,
  connectAsAdmin,
  createUser,
  deleteUser,
  signIn,
  type TestUser,
} from "./support/local";

// Uses the fictional users from supabase/users.sql and the same public key as the app.
const tables = ["profile_items", "vacancies", "analyses", "runs", "search_criteria", "searches"] as const;
// The seed data of older tables. A database that was migrated has no seed rows in newer ones, as after a deploy.
const seededTables = ["profile_items", "vacancies", "analyses", "runs"] as const;
const permissionDenied = "42501";

const users = {
  john: {
    id: "a0000000-0000-4000-8000-000000000001",
    email: "john@example.test",
    rows: { profile_items: 6, vacancies: 6, analyses: 1, runs: 1 },
  },
  jane: {
    id: "b0000000-0000-4000-8000-000000000001",
    email: "jane@example.test",
    rows: { profile_items: 2, vacancies: 2, analyses: 1, runs: 1 },
  },
};

describe.each([
  { name: "john", me: users.john, other: users.jane },
  { name: "jane", me: users.jane, other: users.john },
])("signed in as $name", ({ me, other }) => {
  let client: SupabaseClient<Database>;

  beforeAll(async () => {
    ({ client } = await signIn(me.email));
  });

  it.each(seededTables)("sees all of their own rows and nothing else in %s", async (table) => {
    const { data, error } = await client.from(table).select("user_id");
    expect(error).toBeNull();
    expect(data).toHaveLength(me.rows[table]);
    expect(new Set(data?.map((row) => row.user_id))).toEqual(new Set([me.id]));
  });

  it.each(seededTables)("gets nothing when asking for the other user's rows in %s", async (table) => {
    const { data, error } = await client.from(table).select("user_id").eq("user_id", other.id);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});

// Temporary users, so that a mistake in the permissions cannot change the seed data.
describe("writing past the functions", () => {
  const admin = connectAsAdmin();
  let user: TestUser;
  let other: TestUser;
  let rows: Record<(typeof tables)[number], Record<string, unknown>>;

  const stored = async () => {
    const owners = [user.id, other.id];
    return Promise.all(
      tables.map((table) => admin`select * from ${admin(`public.${table}`)} as t where user_id = any (${owners}) order by t::text`),
    );
  };

  beforeAll(async () => {
    [user, other] = await Promise.all([createUser(admin), createUser(admin)]);
    for (const owner of [user, other]) {
      const item = await addProfileItem(admin, owner, "SQL");
      const [first, second] = await addVacancies(admin, owner, 2);
      await owner.client.rpc("save_search_criteria", { p_roles: ["QA"] });
      await owner.client.rpc("start_search", { p_trigger: "manual" });
      const run = await owner.client.rpc("claim_vacancies", { p_limit: 1, p_trigger: "manual" });
      const { run_id } = run.data as { run_id: string };
      const saved = await owner.client.rpc("save_analysis", {
        p_run_id: run_id,
        p_vacancy_id: first,
        p_recommendation: "apply",
        p_matches: [{ requirement: "SQL", explanation: "Daily use.", profile_item_ids: [item] }],
        p_gaps: [],
        p_uncertainties: [],
      });
      expect(saved.data).toEqual({ result: "saved" });
      if (owner === user) {
        rows = {
          profile_items: { user_id: user.id, kind: "skill", title: "Invented" },
          vacancies: { user_id: user.id, title: "New", description: "" },
          runs: { user_id: user.id, trigger: "manual" },
          analyses: { user_id: user.id, vacancy_id: second, run_id, recommendation: "apply" },
          search_criteria: { user_id: user.id, roles: ["Invented"] },
          searches: { user_id: user.id, trigger: "manual" },
        };
      }
    }
  });

  afterAll(async () => {
    await deleteUser(admin, user);
    await deleteUser(admin, other);
    await admin.end();
  });

  it.each(tables)("shows both users only their own rows in %s", async (table) => {
    for (const owner of [user, other]) {
      const { data, error } = await owner.client.from(table).select("user_id");
      expect(error).toBeNull();
      expect(data).not.toEqual([]);
      expect(new Set(data?.map((row) => row.user_id))).toEqual(new Set([owner.id]));
    }
  });

  it.each(tables)("cannot insert into %s", async (table) => {
    const before = await stored();
    const { error } = await user.client.from(table).insert(rows[table] as never);
    expect(error?.code).toBe(permissionDenied);
    expect(await stored()).toEqual(before);
  });

  // Includes the columns that the functions change, because a grant can cover a single column.
  it.each([
    ["profile_items", { title: "Changed" }],
    ["profile_items", { confirmed_at: "2026-01-01" }],
    ["vacancies", { title: "Changed" }],
    ["vacancies", { status: "done" }],
    ["vacancies", { attempts: 0 }],
    ["vacancies", { refused_saves: 0 }],
    ["vacancies", { decision: "applied", decided_at: "2026-01-01" }],
    ["vacancies", { decision_reason: "Invented" }],
    ["runs", { trigger: "scheduled" }],
    ["runs", { status: "failed" }],
    ["runs", { analyzed_count: 9 }],
    ["analyses", { recommendation: "skip" }],
    ["analyses", { matches: [] }],
    ["vacancies", { url: "https://jobs.example.test/" }],
    ["search_criteria", { roles: ["Changed"] }],
    ["search_criteria", { avoid: "Changed" }],
    ["searches", { added_count: 0 }],
    ["searches", { started_at: "2026-01-01" }],
  ] as const)("cannot update %s: %o", async (table, change) => {
    const before = await stored();
    for (const owner of [user, other]) {
      const { error } = await user.client.from(table).update(change as never).eq("user_id", owner.id);
      expect(error?.code).toBe(permissionDenied);
    }
    expect(await stored()).toEqual(before);
  });

  it.each(tables)("cannot delete from %s", async (table) => {
    const before = await stored();
    for (const owner of [user, other]) {
      const { error } = await user.client.from(table).delete().eq("user_id", owner.id);
      expect(error?.code).toBe(permissionDenied);
    }
    expect(await stored()).toEqual(before);
  });
});

describe("signed out", () => {
  it.each(tables)("cannot read %s", async (table) => {
    const { data, error } = await connect().from(table).select("user_id");
    expect(error?.code).toBe(permissionDenied);
    expect(data).toBeNull();
  });
});
