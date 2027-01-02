import type { TransactionSql } from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addProfileItem, addVacancies, addVacancy, connectAsAdmin, createUser, deleteUser, single, type TestUser } from "./support/local";

// The roles behind the writing functions. Their limits are what keeps security definer safe here.
const admin = connectAsAdmin();
const functionsOf = {
  analysis_writer: ["claim_vacancies", "refuse_analysis", "save_analysis"],
  profile_writer: ["delete_profile_item", "save_profile_item", "save_search_criteria"],
  vacancy_finder: ["add_vacancy", "count_djinni_call", "start_search"],
  vacancy_keeper: ["add_own_vacancy", "decide_vacancy", "request_analysis"],
};
type Writer = keyof typeof functionsOf;
const writers = Object.keys(functionsOf) as Writer[];
const everyone = ["anon", "authenticated", ...writers];

afterAll(() => admin.end());

describe("permissions", () => {
  it.each(writers)("gives %s no special powers", async (writer) => {
    const role = single(await admin`select * from pg_roles where rolname = ${writer}`);
    expect(role).toMatchObject({
      rolcanlogin: false,
      rolsuper: false,
      rolbypassrls: false,
      rolcreaterole: false,
      rolcreatedb: false,
      rolreplication: false,
    });
    const memberships = await admin`
      select roleid::regrole::text as role from pg_auth_members where member = ${writer}::regrole`;
    expect(memberships.map((row) => row.role)).toEqual(["authenticated"]);
    // Only the role that applies migrations may act as the writer.
    const members = await admin`
      select distinct member::regrole::text as role from pg_auth_members where roleid = ${writer}::regrole`;
    expect(members.map((row) => row.role)).toEqual(["postgres"]);
    const schema = single(await admin`select has_schema_privilege(${writer}, 'public', 'create') as allowed`);
    expect(schema.allowed).toBe(false);
  });

  // Checks columns too: a grant on one column is not visible as a grant on the table.
  it("lets only these roles write, and only the columns the functions change", async () => {
    const writable = await admin`
      select role.name || ' ' || lower(privilege.name) || ' ' || c.relname as grant,
        array_agg(a.attname::text order by a.attname) as columns
      from pg_class c
      join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
      cross join unnest(${everyone}::text[]) as role (name)
      cross join unnest(array['INSERT', 'UPDATE']) as privilege (name)
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
        and has_column_privilege(role.name, c.oid, a.attnum, privilege.name)
      group by 1`;
    expect(Object.fromEntries(writable.map((row) => [row.grant, row.columns]))).toEqual({
      "analysis_writer insert analyses": [
        "gaps", "matches", "recommendation", "run_id", "uncertainties", "user_id", "vacancy_id",
      ],
      "analysis_writer update analyses": [
        "created_at", "gaps", "matches", "recommendation", "run_id", "uncertainties",
      ],
      "analysis_writer insert runs": ["claimed_count", "finished_at", "status", "trigger", "user_id"],
      "analysis_writer update runs": ["analyzed_count", "failed_count", "finished_at", "status"],
      "analysis_writer update vacancies": [
        "attempts", "claim_expires_at", "claimed_by_run_id", "refused_saves", "status",
      ],
      "profile_writer insert profile_items": [
        "confirmed_at", "details", "ended_on", "kind", "started_on", "title", "user_id",
      ],
      "profile_writer update profile_items": ["confirmed_at", "details", "ended_on", "kind", "started_on", "title"],
      "profile_writer insert search_criteria": [
        "avoid", "location", "pay", "roles", "updated_at", "user_id", "work_formats",
      ],
      "profile_writer update search_criteria": ["avoid", "location", "pay", "roles", "updated_at", "work_formats"],
      "vacancy_finder insert searches": ["trigger", "user_id"],
      "vacancy_finder update searches": ["added_count", "djinni_calls"],
      "vacancy_finder insert vacancies": [
        "company", "description", "location", "pay", "search_id", "source", "title", "url", "user_id",
      ],
      "vacancy_keeper insert vacancies": [
        "company", "description", "location", "pay", "source", "title", "url", "user_id",
      ],
      "vacancy_keeper update vacancies": ["attempts", "decided_at", "decision", "decision_reason", "status"],
    });
  });

  // The Supabase advisors stay silent about a table without RLS until a role gets access to it.
  it("has row level security on every table, including ones added later", async () => {
    const tables = await admin`
      select relname as name, relrowsecurity as protected from pg_class
      where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`;
    expect(tables.length).toBeGreaterThanOrEqual(6);
    expect(tables.filter((table) => !table.protected).map((table) => table.name)).toEqual([]);
  });

  it("lets only profile_writer delete, only facts, and nobody truncate", async () => {
    const allowed = await admin`
      select role.name || ' ' || lower(privilege.name) || ' ' || c.relname as grant
      from pg_class c
      cross join unnest(${everyone}::text[]) as role (name)
      cross join unnest(array['DELETE', 'TRUNCATE']) as privilege (name)
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p', 'v', 'm', 'f')
        and has_table_privilege(role.name, c.oid, privilege.name)`;
    expect(allowed.map((row) => row.grant)).toEqual(["profile_writer delete profile_items"]);
  });

  // Covers functions added later. Supabase's own functions belong to its own roles.
  it("runs every privileged function as its role, with an empty search path, for signed-in users only", async () => {
    const functions = await admin`
      select p.proname as name, p.proowner::regrole::text as owner, p.proconfig as config,
        array(
          select role from unnest(array['anon', 'authenticated', 'service_role']) as role
          where has_function_privilege(role, p.oid, 'execute')
        ) as callers
      from pg_proc p
      where p.prosecdef
        and (p.pronamespace = 'public'::regnamespace or p.proowner::regrole::text = any (${['postgres', ...writers]}))
      order by p.proname`;
    const expected = writers.flatMap((owner) =>
      functionsOf[owner].map((name) => ({ name, owner, config: ['search_path=""'], callers: ["authenticated"] })),
    );
    expect([...functions]).toEqual(expected.sort((a, b) => a.name.localeCompare(b.name)));
  });
});

describe("row level security for the roles", () => {
  class Rollback extends Error {}
  let user: TestUser;
  let other: TestUser;

  beforeAll(async () => {
    [user, other] = await Promise.all([createUser(admin), createUser(admin)]);
    for (const owner of [user, other]) {
      await addVacancies(admin, owner, 2);
      await addVacancy(admin, owner, { title: "Analyzed", analysis: { recommendation: "apply" } });
      await addProfileItem(admin, owner, "SQL");
      await owner.client.rpc("claim_vacancies", { p_limit: 1, p_trigger: "manual" });
      await owner.client.rpc("save_search_criteria", { p_roles: ["QA"] });
      await owner.client.rpc("start_search", { p_trigger: "manual" });
    }
  });

  afterAll(async () => {
    await deleteUser(admin, user);
    await deleteUser(admin, other);
  });

  /** Acts as a role on behalf of a user, like the code inside the functions. Always rolled back. */
  async function asWriter<Result>(writer: Writer, claims: object, work: (tx: TransactionSql) => Promise<Result>) {
    let result: Result | undefined;
    await admin
      .begin(async (tx) => {
        await tx`select set_config('request.jwt.claims', ${JSON.stringify(claims)}, true)`;
        await tx`set local role ${tx(writer)}`;
        result = await work(tx);
        throw new Rollback();
      })
      .catch((error) => {
        if (!(error instanceof Rollback)) throw error;
      });
    return result as Result;
  }

  it("changes only the user's own rows when an update has no filter", async () => {
    const changed = await asWriter("analysis_writer", { sub: user.id }, async (tx) => [
      await tx`update public.vacancies set refused_saves = 1 returning user_id`,
      await tx`update public.runs set analyzed_count = 1 returning user_id`,
      await tx`update public.analyses set recommendation = 'skip' returning user_id`,
    ]);
    expect(changed.map((rows) => rows.map((row) => row.user_id))).toEqual([Array(3).fill(user.id), [user.id, user.id], [user.id]]);
  });

  /** What a change without any filter reaches. */
  const changeAllFacts = (claims: object) =>
    asWriter("profile_writer", claims, async (tx) => [
      await tx`update public.profile_items set title = 'Changed' returning user_id`,
      await tx`delete from public.profile_items returning user_id`,
    ]).then((changed) => changed.map((rows) => rows.map((row) => row.user_id)));

  it("changes and deletes only the user's own facts when there is no filter", async () => {
    expect(await changeAllFacts({ sub: user.id })).toEqual([[user.id], [user.id]]);
  });

  const changeAllCriteria = (claims: object) =>
    asWriter("profile_writer", claims, (tx) => tx`update public.search_criteria set avoid = 'Changed' returning user_id`).then(
      (rows) => rows.map((row) => row.user_id),
    );
  const changeAllSearches = (claims: object) =>
    asWriter("vacancy_finder", claims, (tx) => tx`update public.searches set added_count = 1 returning user_id`).then((rows) =>
      rows.map((row) => row.user_id),
    );

  it("changes only the user's own criteria and searches when there is no filter", async () => {
    expect(await changeAllCriteria({ sub: user.id })).toEqual([user.id]);
    expect(await changeAllSearches({ sub: user.id })).toEqual([user.id]);
    // Searching is what a connected application is for.
    expect(await changeAllSearches({ sub: user.id, client_id: "any" })).toEqual([user.id]);
  });

  const decideAll = (claims: object) =>
    asWriter("vacancy_keeper", claims, (tx) => tx`
      update public.vacancies set decision = 'applied', decided_at = now() returning user_id`).then((rows) => rows.map((row) => row.user_id));

  it("decides only about the user's own vacancies when there is no filter", async () => {
    expect(await decideAll({ sub: user.id })).toEqual(Array(3).fill(user.id));
  });

  it("changes nothing without a user", async () => {
    expect(await decideAll({})).toEqual([]);
    expect(await changeAllCriteria({})).toEqual([]);
    expect(await changeAllSearches({})).toEqual([]);
    const changed = await asWriter("analysis_writer", {}, (tx) => tx`update public.vacancies set refused_saves = 1 returning id`);
    expect([...changed]).toEqual([]);
    expect(await changeAllFacts({})).toEqual([[], []]);
  });

  // The functions refuse such a token first. This is for a later function that forgets to.
  it("changes no facts, criteria or decisions for a connected application", async () => {
    for (const client_id of ["c0000000-0000-4000-8000-000000000001", "", null]) {
      expect(await decideAll({ sub: user.id, client_id })).toEqual([]);
      await expect(
        asWriter("vacancy_keeper", { sub: user.id, client_id }, (tx) => tx`
          insert into public.vacancies (user_id, title, description) values (${user.id}, 'Invented', '')`),
      ).rejects.toMatchObject({ code: "42501", message: expect.stringContaining("row-level security") });
      expect(await changeAllFacts({ sub: user.id, client_id })).toEqual([[], []]);
      await expect(
        asWriter("profile_writer", { sub: user.id, client_id }, (tx) => tx`
          insert into public.profile_items (user_id, kind, title) values (${user.id}, 'skill', 'Invented')`),
      ).rejects.toMatchObject({ code: "42501", message: expect.stringContaining("row-level security") });
      expect(await changeAllCriteria({ sub: user.id, client_id })).toEqual([]);
      await expect(
        asWriter("profile_writer", { sub: user.id, client_id }, (tx) => tx`
          insert into public.search_criteria (user_id, roles) values (${user.id}, '{Invented}')`),
      ).rejects.toMatchObject({ code: "42501", message: expect.stringContaining("row-level security") });
    }
  });

  it("cannot create rows for another user", async () => {
    const vacancy = single(
      await admin`select id, claimed_by_run_id from public.vacancies where user_id = ${other.id} and status = 'analyzing'`,
    );
    const refused = { code: "42501", message: expect.stringContaining("row-level security") };
    await expect(
      asWriter("analysis_writer", { sub: user.id }, (tx) => tx`insert into public.runs (user_id, trigger) values (${other.id}, 'manual')`),
    ).rejects.toMatchObject(refused);
    await expect(
      asWriter("analysis_writer", { sub: user.id }, (tx) => tx`
        insert into public.analyses (user_id, vacancy_id, run_id, recommendation)
        values (${other.id}, ${vacancy.id}, ${vacancy.claimed_by_run_id}, 'apply')`),
    ).rejects.toMatchObject(refused);
    await expect(
      asWriter("profile_writer", { sub: user.id }, (tx) => tx`
        insert into public.profile_items (user_id, kind, title) values (${other.id}, 'skill', 'Invented')`),
    ).rejects.toMatchObject(refused);
    await expect(
      asWriter("profile_writer", { sub: user.id }, (tx) => tx`
        insert into public.search_criteria (user_id, roles) values (${other.id}, '{Invented}')`),
    ).rejects.toMatchObject(refused);
    await expect(
      asWriter("vacancy_finder", { sub: user.id }, (tx) => tx`insert into public.searches (user_id, trigger) values (${other.id}, 'manual')`),
    ).rejects.toMatchObject(refused);
    for (const writer of ["vacancy_finder", "vacancy_keeper"] as const) {
      await expect(
        asWriter(writer, { sub: user.id }, (tx) => tx`
          insert into public.vacancies (user_id, title, description) values (${other.id}, 'Invented', '')`),
      ).rejects.toMatchObject(refused);
    }
  });
});
