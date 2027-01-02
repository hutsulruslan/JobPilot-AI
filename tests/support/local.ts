import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import type { Database } from "../../src/lib/supabase/database.types";

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

const { hostname } = new URL(url);
if (hostname !== "127.0.0.1" && hostname !== "localhost") {
  throw new Error(`Tests run only against local Supabase, not ${hostname}`);
}

export const password = "jobpilot-local";

/** Same public key as the app, no privileges of its own. */
export function connect() {
  return createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function signIn(email: string) {
  const client = connect();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { client, token: data.session.access_token };
}

/** Superuser connection to prepare and inspect data. The address is the CLI's fixed local default. */
export function connectAsAdmin() {
  return postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres", { max: 3, onnotice: () => {} });
}

export type Admin = ReturnType<typeof connectAsAdmin>;

/** The only row of a result. Throws if there is none or more than one. */
export function single<Row>(rows: readonly Row[]): Row {
  const [row] = rows;
  if (row === undefined || rows.length > 1) throw new Error(`Expected one row, got ${rows.length}`);
  return row;
}

/** Temporary user, so that tests which write never touch the seed data. Delete it with deleteUser. */
export async function createUser(admin: Admin) {
  const id = randomUUID();
  const email = `${id}@example.test`;
  await admin`
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new
    ) values (
      '00000000-0000-0000-0000-000000000000', ${id}, 'authenticated', 'authenticated', ${email},
      extensions.crypt(${password}, extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
    )`;
  await admin`
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (${id}, ${id}, jsonb_build_object('sub', ${id}::text, 'email', ${email}::text, 'email_verified', true),
      'email', now(), now(), now())`;
  return { id, email, ...(await signIn(email)) };
}

export type TestUser = Awaited<ReturnType<typeof createUser>>;

export async function deleteUser(admin: Admin, user: TestUser | undefined) {
  if (user) await admin`delete from auth.users where id = ${user.id}`;
}

export async function clearData(admin: Admin, user: TestUser) {
  await admin`delete from public.vacancies where user_id = ${user.id}`;
  await admin`delete from public.runs where user_id = ${user.id}`;
  await admin`delete from public.searches where user_id = ${user.id}`;
  await admin`delete from public.search_criteria where user_id = ${user.id}`;
  await admin`delete from public.profile_items where user_id = ${user.id}`;
}

/** A list whose length the compiler knows, so `ids[1]` of two vacancies is never undefined. */
type ListOf<Item, Length extends number, List extends Item[] = []> = List["length"] extends Length
  ? List
  : ListOf<Item, Length, [...List, Item]>;

/** Adds queued vacancies, oldest first, and returns their ids in that order. */
export async function addVacancies<Count extends number>(admin: Admin, user: TestUser, count: Count) {
  const ids: string[] = [];
  for (let index = 0; index < count; index++) {
    const rows = await admin<{ id: string }[]>`
      insert into public.vacancies (user_id, title, description, created_at)
      values (${user.id}, ${`Vacancy ${index + 1}`}, 'Fictional.', now() - make_interval(hours => ${count - index}))
      returning id`;
    ids.push(single(rows).id);
  }
  return ids as ListOf<string, Count>;
}

/** Adds finished runs that started at the given time. */
export async function addRuns(admin: Admin, user: TestUser, count: number, startedAt: Date) {
  await admin`
    insert into public.runs (user_id, trigger, status, started_at, finished_at)
    select ${user.id}, 'manual', case when n % 2 = 0 then 'completed' else 'failed' end, ${startedAt}, ${startedAt}
    from generate_series(1, ${count}::integer) as n`;
}

/** Confirmed before every run of the tests, so an analysis that cites it does not call it changed. */
export async function addProfileItem(admin: Admin, user: TestUser, title: string, confirmed = true) {
  const rows = await admin<{ id: string }[]>`
    insert into public.profile_items (user_id, kind, title, confirmed_at)
    values (${user.id}, 'skill', ${title}, ${confirmed ? new Date("2025-12-01") : null})
    returning id`;
  return single(rows).id;
}

export type Match = { requirement: string; explanation: string; profile_item_ids: string[] };

type VacancyFields = {
  title: string;
  company?: string | null;
  location?: string;
  pay?: string;
  description?: string;
  url?: string;
  /** The search that added it. */
  searchId?: string;
  /** Together with an analysis, the state of a new one. Without it, "done". */
  status?: "queued" | "analyzing" | "failed";
  /** The run that holds the vacancy, and until when. Together with the status "analyzing". */
  claim?: { runId: string; expiresAt: Date };
  attempts?: number;
  refusedSaves?: number;
  /** "user" for a vacancy that the user added. */
  source?: string;
  decision?: "applied" | "later" | "declined";
  reason?: string;
  decidedAt?: Date;
  analysis?: { recommendation: "apply" | "consider" | "skip"; matches?: Match[]; gaps?: string[]; uncertainties?: string[] };
};

/** Adds one vacancy in any state that the functions in the database can leave it in. */
export async function addVacancy(admin: Admin, user: TestUser, fields: VacancyFields) {
  const { title, company = null, location = null, pay = null, description = "Fictional.", url = null, searchId = null, claim, analysis, decision = null } = fields;
  const rows = await admin<{ id: string }[]>`
    insert into public.vacancies (
      user_id, title, company, location, pay, description, url, search_id, status, claimed_by_run_id, claim_expires_at, attempts, refused_saves,
      source, decision, decision_reason, decided_at
    ) values (
      ${user.id}, ${title}, ${company}, ${location}, ${pay}, ${description}, ${url}, ${searchId}, ${fields.status ?? (analysis ? "done" : "queued")},
      ${claim?.runId ?? null}, ${claim?.expiresAt ?? null}, ${fields.attempts ?? 0}, ${fields.refusedSaves ?? 0},
      ${fields.source ?? "manual"}, ${decision}, ${fields.reason ?? null}, ${decision && (fields.decidedAt ?? new Date())}
    ) returning id`;
  const { id } = single(rows);
  if (analysis) {
    const { recommendation, matches = [], gaps = [], uncertainties = [] } = analysis;
    await admin`
      insert into public.analyses (user_id, vacancy_id, run_id, recommendation, matches, gaps, uncertainties)
      values (${user.id}, ${id}, ${await addRun(admin, user, { claimed: 1, analyzed: 1, startedAt: new Date("2026-01-01") })},
        ${recommendation}, ${admin.json(matches)}, ${admin.json(gaps)}, ${admin.json(uncertainties)})`;
  }
  return id;
}

type SearchFields = { trigger?: "manual" | "scheduled"; added?: number; startedAt?: Date };

export async function addSearch(admin: Admin, user: TestUser, { trigger = "manual", added = 0, startedAt = new Date() }: SearchFields = {}) {
  const rows = await admin<{ id: string }[]>`
    insert into public.searches (user_id, trigger, added_count, started_at)
    values (${user.id}, ${trigger}, ${added}, ${startedAt}) returning id`;
  return single(rows).id;
}

type RunFields = {
  trigger?: "manual" | "scheduled";
  status?: "running" | "completed" | "failed";
  claimed?: number;
  analyzed?: number;
  failed?: number;
  startedAt?: Date;
};

export async function addRun(admin: Admin, user: TestUser, fields: RunFields = {}) {
  const { trigger = "manual", status = "completed", claimed = 0, analyzed = 0, failed = 0, startedAt = new Date() } = fields;
  const rows = await admin<{ id: string }[]>`
    insert into public.runs (user_id, trigger, status, claimed_count, analyzed_count, failed_count, started_at, finished_at)
    values (${user.id}, ${trigger}, ${status}, ${claimed}, ${analyzed}, ${failed}, ${startedAt},
      ${status === "running" ? null : startedAt})
    returning id`;
  return single(rows).id;
}

/** Makes every read of this user's rows fail in the database. Returns a function that ends it. */
export const breakReading = (admin: Admin, user: TestUser, table: "vacancies" | "profile_items" = "vacancies") =>
  breakAccess(admin, user, table, "for select to authenticated using");

/** The same for every change that this user makes on the website. Reading still works. */
export const breakSaving = (admin: Admin, user: TestUser, table: "profile_items" | "search_criteria" | "vacancies" = "profile_items") =>
  breakAccess(admin, user, table, `for all to ${table === "vacancies" ? "vacancy_keeper" : "profile_writer"} using`);

/** For this user only: the length of the id is 36, so the policy divides by zero. */
async function breakAccess(admin: Admin, user: TestUser, table: string, scope: string) {
  const policy = admin(`Test: access fails for ${user.id.slice(0, 8)}`);
  await admin`
    create policy ${policy} on public.${admin(table)} as restrictive ${admin.unsafe(scope)}
    (user_id <> ${admin.unsafe(`'${user.id}'`)} or 1 / (length(user_id::text) - 36) = 1)`;
  return async () => void (await admin`drop policy if exists ${policy} on public.${admin(table)}`);
}
