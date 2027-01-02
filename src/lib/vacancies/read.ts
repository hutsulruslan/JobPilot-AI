import { cache } from "react";
import { z } from "zod";
import { kinds } from "@/lib/profile/schema";
import { createClient } from "@/lib/supabase/server";
import { decisions } from "./schema";

// Reads with the session of the signed-in user. There is no user filter on purpose: RLS decides
// which rows exist. Every failure is thrown, so that it never looks like an empty result.
// cache() lets the shared layout and the page of one request use the same answer.

const recommendation = z.enum(["apply", "consider", "skip"]);
const status = z.enum(["queued", "analyzing", "done", "failed"]);

const decision = z.enum(decisions).nullable();
const trigger = z.enum(["manual", "scheduled"]);

const listedVacancy = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string().nullable(),
  status,
  claim_expires_at: z.string().nullable(),
  created_at: z.string(),
  decision,
  decided_at: z.string().nullable(),
  analyses: z
    .object({
      recommendation,
      matches: z.array(z.unknown()),
      gaps: z.array(z.unknown()),
      uncertainties: z.array(z.unknown()),
    })
    .nullable(),
});

const fullVacancy = z.object({
  id: z.string(),
  title: z.string(),
  company: z.string().nullable(),
  location: z.string().nullable(),
  pay: z.string().nullable(),
  description: z.string(),
  url: z.string().nullable(),
  search_id: z.string().nullable(),
  source: z.string(),
  created_at: z.string(),
  decision,
  decision_reason: z.string().nullable(),
  decided_at: z.string().nullable(),
  status,
  claim_expires_at: z.string().nullable(),
  attempts: z.number(),
  refused_saves: z.number(),
  analyses: z
    .object({
      recommendation,
      created_at: z.string(),
      runs: z.object({ started_at: z.string(), trigger }),
      matches: z.array(
        z.object({ requirement: z.string(), explanation: z.string(), profile_item_ids: z.array(z.string()) }),
      ),
      gaps: z.array(z.string()),
      uncertainties: z.array(z.string()),
    })
    .nullable(),
});

const run = z.object({
  trigger,
  status: z.enum(["running", "completed", "failed"]),
  claimed_count: z.number(),
  analyzed_count: z.number(),
  failed_count: z.number(),
  started_at: z.string(),
  vacancies: z.array(z.object({ claim_expires_at: z.string() })),
});

const confirmedFact = z.object({
  id: z.string(),
  kind: z.enum(kinds),
  title: z.string(),
  started_on: z.string().nullable(),
  ended_on: z.string().nullable(),
  confirmed_at: z.string(),
});

export type ListedVacancy = z.infer<typeof listedVacancy>;
export type FullVacancy = z.infer<typeof fullVacancy>;
export type ConfirmedFact = z.infer<typeof confirmedFact>;
export type Run = z.infer<typeof run>;

export const readVacancies = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vacancies")
    .select("id, title, company, status, claim_expires_at, created_at, decision, decided_at, analyses(recommendation, matches, gaps, uncertainties)")
    .order("created_at", { ascending: false })
    .order("id")
    // shortcut: shows the newest 1000, the most that the API returns; add pages with the filters.
    .limit(1000);
  if (error) throw new Error("Could not read the vacancies", { cause: error });
  return z.array(listedVacancy).parse(data);
});

/** Returns null for an id that is malformed, unknown or belongs to someone else. */
export const readVacancy = cache(async (id: string) => {
  if (!z.uuid().safeParse(id).success) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vacancies")
    .select(
      "id, title, company, location, pay, description, url, search_id, source, created_at, decision, decision_reason, decided_at, status, claim_expires_at, attempts, refused_saves, analyses(recommendation, created_at, runs(started_at, trigger), matches, gaps, uncertainties)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Could not read the vacancy", { cause: error });
  return data && fullVacancy.parse(data);
});

/** The confirmed facts by id. An id that is missing here is no longer usable as evidence. */
export async function readConfirmedFacts() {
  // shortcut: the API returns at most 1000 rows, far more facts than one person has. Asking for the
  // cited ids instead could need an address of 8 KB, which servers refuse.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profile_items")
    .select("id, kind, title, started_on, ended_on, confirmed_at")
    .not("confirmed_at", "is", null);
  if (error) throw new Error("Could not read the profile", { cause: error });
  return new Map(z.array(confirmedFact).parse(data).map((item) => [item.id, item]));
}

export async function readLatestRun() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("runs")
    .select(
      "trigger, status, claimed_count, analyzed_count, failed_count, started_at, vacancies!vacancies_claimed_by_run_id_user_id_fkey(claim_expires_at)",
    )
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("Could not read the latest run", { cause: error });
  return data && run.parse(data);
}
