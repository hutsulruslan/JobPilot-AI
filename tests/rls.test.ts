import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "../src/lib/supabase/database.types";

// Uses the fictional users from supabase/seed.sql and the same public key as the app.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const tables = ["profile_items", "vacancies", "analyses", "runs"] as const;
const permissionDenied = "42501";

const users = {
  olena: {
    id: "a0000000-0000-4000-8000-000000000001",
    email: "olena@example.test",
    rows: { profile_items: 6, vacancies: 6, analyses: 1, runs: 1 },
  },
  marko: {
    id: "b0000000-0000-4000-8000-000000000001",
    email: "marko@example.test",
    rows: { profile_items: 2, vacancies: 2, analyses: 1, runs: 1 },
  },
};

function connect() {
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(email: string) {
  const client = connect();
  const { error } = await client.auth.signInWithPassword({ email, password: "jobpilot-local" });
  if (error) throw error;
  return client;
}

beforeAll(() => {
  const { hostname } = new URL(url);
  if (hostname !== "127.0.0.1" && hostname !== "localhost") {
    throw new Error(`Isolation tests run only against local Supabase, not ${hostname}`);
  }
});

describe.each([
  { name: "olena", me: users.olena, other: users.marko },
  { name: "marko", me: users.marko, other: users.olena },
])("signed in as $name", ({ me, other }) => {
  let client: SupabaseClient<Database>;

  beforeAll(async () => {
    client = await signIn(me.email);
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

  // Even their own rows are read-only until a tool needs to write.
  it.each(tables)("cannot write to %s", async (table) => {
    const inserted = await client.from(table).insert({ user_id: me.id } as never);
    const updated = await client.from(table).update({ user_id: other.id } as never).eq("user_id", me.id);
    const deleted = await client.from(table).delete().eq("user_id", me.id);
    expect(inserted.error?.code).toBe(permissionDenied);
    expect(updated.error?.code).toBe(permissionDenied);
    expect(deleted.error?.code).toBe(permissionDenied);
  });
});

describe("signed out", () => {
  it.each(tables)("cannot read %s", async (table) => {
    const { data, error } = await connect().from(table).select("id");
    expect(error?.code).toBe(permissionDenied);
    expect(data).toBeNull();
  });
});
