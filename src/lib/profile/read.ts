import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { kinds } from "./schema";

// As in src/lib/vacancies/read.ts: RLS decides which rows exist, and every failure is thrown.

const fact = z.object({
  id: z.string(),
  kind: z.enum(kinds),
  title: z.string(),
  details: z.string(),
  started_on: z.string().nullable(),
  ended_on: z.string().nullable(),
  confirmed_at: z.string().nullable(),
});
const columns = "id, kind, title, details, started_on, ended_on, confirmed_at";

export type Fact = z.infer<typeof fact>;

/** All facts, the latest start first. */
export async function readFacts() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_items")
    .select(columns)
    .order("started_on", { ascending: false, nullsFirst: false })
    .order("created_at")
    .order("id");
  if (error) throw new Error("Could not read the facts", { cause: error });
  return z.array(fact).parse(data);
}

/** Returns null for an id that is malformed, unknown or belongs to someone else. */
export async function readFact(id: string) {
  if (!z.uuid().safeParse(id).success) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.from("profile_items").select(columns).eq("id", id).maybeSingle();
  if (error) throw new Error("Could not read the fact", { cause: error });
  return data && fact.parse(data);
}
