import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { workFormats } from "./schema";

// As in src/lib/vacancies/read.ts: RLS decides which rows exist, and every failure is thrown.

const criteria = z.object({
  roles: z.array(z.string()),
  work_formats: z.array(z.enum(workFormats)),
  location: z.string(),
  pay: z.string(),
  avoid: z.string(),
});

const search = z.object({
  trigger: z.enum(["manual", "scheduled"]),
  added_count: z.number(),
  started_at: z.string(),
});

export type Criteria = z.infer<typeof criteria>;
export type Search = z.infer<typeof search>;

/** Null until the user saves them for the first time. */
export async function readCriteria() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("search_criteria")
    .select("roles, work_formats, location, pay, avoid")
    .maybeSingle();
  if (error) throw new Error("Could not read the criteria", { cause: error });
  return data && criteria.parse(data);
}

export async function readLatestSearch() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("searches")
    .select("trigger, added_count, started_at")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not read the latest search", { cause: error });
  return data && search.parse(data);
}
