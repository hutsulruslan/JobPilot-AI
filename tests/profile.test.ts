import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { factInput, kinds, limits, toArguments, type FactInput } from "@/lib/profile/schema";
import { addProfileItem, clearData, connect, connectAsAdmin, createUser, deleteUser, single, url, publishableKey, type TestUser } from "./support/local";
import { callTool, connectClient } from "./support/mcp";
import { auth, connectApplication, refresh, registerClient, removeClient } from "./support/oauth";

const admin = connectAsAdmin();
const unknown = "c0000000-0000-4000-8000-000000000001";
let user: TestUser;
let other: TestUser;

beforeAll(async () => {
  [user, other] = await Promise.all([createUser(admin), createUser(admin)]);
});

beforeEach(async () => {
  await clearData(admin, user);
  await clearData(admin, other);
});

afterAll(async () => {
  await deleteUser(admin, user);
  await deleteUser(admin, other);
  await admin.end();
});

const job = {
  p_kind: "experience",
  p_title: "Frontend Developer at Example Corp",
  p_details: "Online store.\nNext.js.",
  p_started_on: "2023-02-01",
  p_ended_on: "2024-02-01",
};
const save = (fact: object) => user.client.rpc("save_profile_item", fact as never);
const remove = (id: string) => user.client.rpc("delete_profile_item", { p_id: id });
const stored = (owner = user) => admin`
  select id, kind, title, details, started_on::text, ended_on::text, confirmed_at
  from public.profile_items where user_id = ${owner.id} order by id`;

/** Adds the job and moves its confirmation into the past, where a change of it can be seen. */
async function addJob(confirmedAt: Date | null = new Date("2026-01-01")) {
  const { data } = await save(job);
  const { id } = data as { id: string };
  await admin`update public.profile_items set confirmed_at = ${confirmedAt} where id = ${id}`;
  return id;
}

describe("saving a fact", () => {
  it("adds a confirmed fact with whole months", async () => {
    const before = Date.now();
    const { data } = await save(job);
    const fact = single(await stored());
    expect(data).toEqual({ result: "saved", id: fact.id });
    expect(fact).toMatchObject({
      kind: "experience",
      title: "Frontend Developer at Example Corp",
      details: "Online store.\nNext.js.",
      started_on: "2023-02-01",
      ended_on: "2024-02-29",
    });
    expect(Math.abs(fact.confirmed_at.getTime() - before)).toBeLessThan(60_000);
  });

  it.each([
    ["kind", { p_kind: "project" }],
    ["title", { p_title: "Developer" }],
    ["details", { p_details: "" }],
    ["start", { p_started_on: "2023-03-01" }],
    ["end", { p_ended_on: null }],
  ])("replaces the content and confirms again when the %s changed", async (_, change) => {
    const id = await addJob();
    expect((await save({ ...job, ...change, p_id: id })).data).toEqual({ result: "saved", id });
    const fact = single(await stored());
    expect(fact.confirmed_at.getTime()).toBeGreaterThan(Date.now() - 60_000);
    const sent = { ...job, ...change };
    expect(fact).toMatchObject({ kind: sent.p_kind, title: sent.p_title, details: sent.p_details, started_on: sent.p_started_on });
    expect(fact.ended_on).toBe(sent.p_ended_on && "2024-02-29");
  });

  it("confirms an unconfirmed fact without other changes", async () => {
    const id = await addJob(null);
    await save({ ...job, p_id: id });
    expect(single(await stored()).confirmed_at).not.toBeNull();
  });

  it("keeps the time of confirmation when nothing changed, also for a date inside the month", async () => {
    const id = await addJob();
    await admin`update public.profile_items set started_on = '2023-02-14', ended_on = '2024-02-15' where id = ${id}`;
    await save({ ...job, p_id: id });
    expect(single(await stored()).confirmed_at).toEqual(new Date("2026-01-01"));

    const skill = await addProfileItem(admin, user, "SQL");
    const before = (await stored()).find((fact) => fact.id === skill);
    await save({ p_kind: "skill", p_title: "SQL", p_details: "", p_id: skill });
    expect((await stored()).find((fact) => fact.id === skill)).toEqual(before);
  });

  it("takes 100 facts and refuses the 101st, but still changes the others", async () => {
    for (const owner of [user, other]) {
      await admin`
        insert into public.profile_items (user_id, kind, title)
        select ${owner.id}, 'skill', 'Skill ' || n from generate_series(1, ${owner === user ? 99 : 100}::integer) as n`;
    }
    const skill = { p_kind: "skill", p_title: "One more", p_details: "" };
    const { data } = await save(skill);
    expect(data).toMatchObject({ result: "saved" });
    expect((await save(skill)).data).toEqual({ result: "limit_reached" });
    expect(await stored()).toHaveLength(100);

    const { id } = data as { id: string };
    expect((await save({ ...skill, p_title: "Changed", p_id: id })).data).toEqual({ result: "saved", id });
    await remove(id);
    expect((await save(skill)).data).toMatchObject({ result: "saved" });
  });
});

it("deletes one fact", async () => {
  const id = await addJob();
  const kept = await addProfileItem(admin, user, "SQL");
  expect((await remove(id)).data).toEqual({ result: "deleted" });
  expect((await stored()).map((fact) => fact.id)).toEqual([kept]);
});

it("answers for another user's fact as for an unknown one", async () => {
  const foreign = await addProfileItem(admin, other, "SQL");
  const before = await stored(other);
  for (const id of [foreign, unknown]) {
    expect(await save({ ...job, p_id: id })).toMatchObject({ data: { result: "not_found" }, error: null });
    expect(await remove(id)).toMatchObject({ data: { result: "not_found" }, error: null });
  }
  expect(await stored(other)).toEqual(before);
  expect(await stored()).toEqual([]);
});

describe("a fact that breaks the rules", () => {
  it.each<[string, object]>([
    ["an unknown kind", { p_kind: "hobby" }],
    ["no kind", { p_kind: null }],
    ["no title", { p_title: null }],
    ["an empty title", { p_title: "" }],
    ["a title of spaces", { p_title: "  " }],
    ["a title over 200 characters", { p_title: "😀".repeat(201) }],
    ["no details", { p_details: null }],
    ["details over 2000 characters", { p_details: "a".repeat(2001) }],
    ["an end before the start", { p_ended_on: "2023-01-31" }],
    ["an end without a start", { p_started_on: null }],
    ["a skill with a start", { p_kind: "skill", p_ended_on: null }],
    ["a skill with an end", { p_kind: "skill", p_started_on: null }],
    ["a language with a period", { p_kind: "language" }],
    ["a start that never was", { p_started_on: "-infinity" }],
    ["an end that never comes", { p_ended_on: "infinity" }],
    ["an end after the year 9999", { p_ended_on: "10000-01-01" }],
  ])("is refused by the database: %s", async (_, change) => {
    const id = await addJob();
    const before = await stored();
    for (const target of [{}, { p_id: id }]) {
      const { data, error } = await save({ ...job, ...change, ...target });
      expect({ data, code: error?.code }).toEqual({ data: null, code: "22023" });
    }
    expect(await stored()).toEqual(before);
  });

  it("is refused for whitespace around a text exactly where the form removes it", async () => {
    const characters = Array.from({ length: 0xffff }, (_, code) => String.fromCharCode(code + 1));
    const whitespace = characters.filter((character) => character.trim() === "");
    expect(whitespace).toHaveLength(25);
    for (const character of whitespace) {
      for (const change of [{ p_title: `${character}SQL` }, { p_title: `SQL${character}` }, { p_details: `SQL${character}` }]) {
        expect((await save({ ...job, ...change })).error?.code).toBe("22023");
      }
    }
  });
});

describe("the form and the database", () => {
  const form: FactInput = { kind: "project", title: "Recipe planner", details: "", start: "", end: "" };
  const messages = (change: Partial<FactInput>) => factInput.safeParse({ ...form, ...change }).error?.flatten().fieldErrors;

  it("accept the same largest fact", async () => {
    const largest = { kind: "education", title: "😀".repeat(limits.title), details: "ї\n".repeat(limits.details / 2 - 1) + "її", start: "0001-01", end: "9999-12" };
    // A browser sends each line break as two characters.
    const fact = factInput.parse({ ...largest, details: largest.details.replaceAll("\n", "\r\n") });
    expect((await save(toArguments(fact))).error).toBeNull();
    expect(single(await stored())).toMatchObject({
      title: largest.title,
      details: largest.details,
      started_on: "0001-01-01",
      ended_on: "9999-12-31",
    });

    for (const field of ["title", "details"] as const) {
      const tooLong = { ...fact, [field]: `${fact[field]}a` };
      expect(Object.keys(messages(tooLong) ?? {})).toEqual([field]);
      expect((await save(toArguments(tooLong))).error?.code).toBe("22023");
    }
  });

  it("know the same kinds, and only three of them have a period", async () => {
    for (const kind of kinds) {
      const fact = factInput.parse({ ...form, kind, start: "2023-02", end: "2023-02" });
      expect((await save(toArguments(fact))).error, kind).toBeNull();
    }
    const withPeriod = (await stored()).filter((fact) => fact.started_on).map((fact) => fact.kind);
    expect(withPeriod.sort()).toEqual(["education", "experience", "project"]);
  });

  it.each<[keyof FactInput, Partial<FactInput>]>([
    ["kind", { kind: "hobby" as never }],
    ["title", { title: " \n" }],
    ["title", { title: "a\0b" }],
    ["details", { details: "\ud83d" }],
    ["start", { start: "May 2023" }],
    ["start", { start: "0000-01" }],
    ["end", { start: "2023-02", end: "2023-13" }],
    ["end", { start: "2023-02", end: "2023-01" }],
    ["end", { end: "2023-01" }],
    ["start", { start: "May 2023", end: "2023-01" }],
  ])("the message stands at %s for %j", (field, change) => {
    expect(Object.keys(messages(change) ?? {})).toEqual([field]);
  });
});

it("every wrong field of the form gets its message at once", () => {
  const { error } = factInput.safeParse({ kind: "", title: " ", details: "a".repeat(2001), start: "", end: "2023-01" });
  expect(Object.keys(error?.flatten().fieldErrors ?? {})).toEqual(["kind", "title", "details", "end"]);
  for (const input of [null, "text", {}]) expect(factInput.safeParse(input).success).toBe(false);
});

describe("a connected application", () => {
  let application: string;

  beforeAll(async () => {
    application = await registerClient(admin, "Test application");
  });
  afterAll(() => removeClient(admin, application));

  /** Calls the database API as someone with the token would. */
  async function callDatabase(token: string, method: string, path: string, body?: object) {
    const response = await fetch(`${url}/rest/v1/${path}`, {
      method,
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, code: (await response.json()).code };
  }

  it("reads confirmed facts but cannot change any, also with a renewed token", async () => {
    const id = await addJob();
    const unconfirmed = await addProfileItem(admin, user, "GraphQL", false);
    const before = await stored();
    const { accessToken, refreshToken } = await connectApplication(user.client, application);
    const renewed = await refresh(application, refreshToken);
    expect(renewed.status).toBe(200);

    for (const token of [accessToken, renewed.body.access_token as string]) {
      const attempts: [string, string, object?][] = [
        ["POST", "rpc/save_profile_item", job],
        ["POST", "rpc/save_profile_item", { ...job, p_title: "Invented", p_id: id }],
        ["POST", "rpc/save_profile_item", { p_kind: "skill", p_title: "GraphQL", p_details: "", p_id: unconfirmed }],
        ["POST", "rpc/delete_profile_item", { p_id: id }],
        ["POST", "profile_items", { user_id: user.id, kind: "skill", title: "Invented" }],
        ["PATCH", `profile_items?id=eq.${id}`, { title: "Invented" }],
        ["DELETE", `profile_items?id=eq.${id}`],
      ];
      for (const [method, path, body] of attempts) {
        expect(await callDatabase(token, method, path, body), `${method} ${path}`).toEqual({ status: 403, code: "42501" });
      }
      expect(await stored()).toEqual(before);

      const readable = await fetch(`${url}/rest/v1/profile_items?select=id`, {
        headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
      });
      expect(await readable.json()).toEqual([{ id }]);

      const mcp = await connectClient(token);
      const { body } = await callTool(mcp, "get_profile");
      expect(body.items.map((item: { id: string }) => item.id)).toEqual([id]);
      await mcp.close();
    }
  });

  // Otherwise the renewed token would look like one of the website.
  it("cannot renew its token the way the website does", async () => {
    // The other user, because an approved application is not asked about again.
    const { refreshToken } = await connectApplication(other.client, application);
    const response = await fetch(`${auth}/token?grant_type=refresh_token`, {
      method: "POST",
      headers: { apikey: publishableKey, "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    const body = await response.json();
    expect({ status: response.status, token: body.access_token }).toEqual({ status: 400, token: undefined });
  });
});

it("does not let signed-out visitors call the functions", async () => {
  const visitor = connect();
  const results = await Promise.all([
    visitor.rpc("save_profile_item", job),
    visitor.rpc("delete_profile_item", { p_id: unknown }),
  ]);
  expect(results.map((result) => result.error?.code)).toEqual(["42501", "42501"]);
});
