import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { addVacancyInput } from "@/lib/mcp/schemas";
import { criteriaInput, limits, toArguments, type CriteriaInput } from "@/lib/search/schema";
import { clearData, connect, connectAsAdmin, createUser, deleteUser, publishableKey, single, url, type TestUser } from "./support/local";
import { connectApplication, registerClient, removeClient } from "./support/oauth";

// Calls the functions directly, past the MCP server, as anyone with a token can.
const admin = connectAsAdmin();
let user: TestUser;
let other: TestUser;

beforeAll(async () => {
  [user, other] = await Promise.all([createUser(admin), createUser(admin)]);
});

beforeEach(async () => {
  await clearData(admin, user);
  await clearData(admin, other);
  for (const owner of [user, other]) await owner.client.rpc("save_search_criteria", criteria);
});

afterAll(async () => {
  await deleteUser(admin, user);
  await deleteUser(admin, other);
  await admin.end();
});

const criteria = {
  p_roles: ["Frontend Developer", "React Developer"],
  p_work_formats: ["remote"],
  p_location: "Ukraine",
  p_pay: "from 3000 USD a month",
  p_avoid: "Gambling.\nCrypto.",
};
const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

const saveCriteria = (change: object) => user.client.rpc("save_search_criteria", { ...criteria, ...change } as never);
const storedCriteria = async (owner = user) => single(await admin`select * from public.search_criteria where user_id = ${owner.id}`);

async function startSearch(owner = user) {
  const { data, error } = await owner.client.rpc("start_search", { p_trigger: "manual" });
  if (error) throw error;
  return data as { search_id: string; criteria: object; known_vacancies: { title: string; company: string | null; url: string | null }[] };
}

let counter = 0;
/** A vacancy that no other call of this function returns. */
function vacancy(searchId: string, change: object = {}) {
  counter += 1;
  return {
    p_search_id: searchId,
    p_title: `Developer ${counter}`,
    p_company: "Example Corp",
    p_description: "Fictional.",
    p_url: `https://jobs.example.test/${counter}`,
    ...change,
  };
}
const add = async (input: object, owner = user) => {
  const { data, error } = await owner.client.rpc("add_vacancy", input as never);
  return (error ? { code: error.code } : data) as { code?: string; result?: string; vacancy_id?: string };
};
const stored = (owner = user) => admin`select * from public.vacancies where user_id = ${owner.id} order by created_at, id`;
const searches = (owner = user) => admin`select * from public.searches where user_id = ${owner.id} order by started_at`;
const moveSearch = (id: string, age: number) => admin`update public.searches set started_at = ${new Date(Date.now() - age)} where id = ${id}`;
const moveVacancies = (age: number) => admin`update public.vacancies set created_at = ${new Date(Date.now() - age)} where user_id = ${user.id}`;

describe("the criteria", () => {
  it("are stored once per user, and a second save replaces the first", async () => {
    expect(await storedCriteria()).toMatchObject({ roles: criteria.p_roles, work_formats: ["remote"], avoid: criteria.p_avoid });
    const { data } = await saveCriteria({ p_roles: ["QA"], p_work_formats: [], p_location: "", p_pay: "", p_avoid: "" });
    expect(data).toEqual({ result: "saved" });
    expect(await storedCriteria()).toMatchObject({ roles: ["QA"], work_formats: [], location: "", pay: "", avoid: "" });
    expect(await storedCriteria(other)).toMatchObject({ roles: criteria.p_roles });
  });

  it("can have the largest size that the rules allow", async () => {
    const largest = {
      p_roles: Array(5).fill("😀".repeat(100)),
      p_work_formats: ["remote", "hybrid", "onsite"],
      p_location: "ї".repeat(200),
      p_pay: "a".repeat(200),
      p_avoid: "a".repeat(1000),
    };
    expect((await saveCriteria(largest)).error).toBeNull();
    expect(await storedCriteria()).toMatchObject({ roles: largest.p_roles, location: largest.p_location });
  });

  it.each<[string, object]>([
    ["no roles", { p_roles: null }],
    ["an empty list of roles", { p_roles: [] }],
    ["six roles", { p_roles: Array(6).fill("QA") }],
    ["a role that is null", { p_roles: ["QA", null] }],
    ["an empty role", { p_roles: [""] }],
    ["a role with a space around it", { p_roles: ["QA\u00a0"] }],
    ["a role over 100 characters", { p_roles: ["a".repeat(101)] }],
    ["nested roles", { p_roles: [["QA"], ["Tester"]] }],
    ["an unknown work format", { p_work_formats: ["remote", "office"] }],
    ["a work format that is null", { p_work_formats: [null] }],
    ["four work formats", { p_work_formats: Array(4).fill("remote") }],
    ["no list of work formats", { p_work_formats: null }],
    ["no place", { p_location: null }],
    ["a place over 200 characters", { p_location: "a".repeat(201) }],
    ["a place of spaces", { p_location: " " }],
    ["no pay", { p_pay: null }],
    ["a pay over 200 characters", { p_pay: "a".repeat(201) }],
    ["a pay that is not trimmed", { p_pay: "\n1" }],
    ["nothing said about what to avoid", { p_avoid: null }],
    ["too much to avoid", { p_avoid: "a".repeat(1001) }],
    ["an untrimmed text about what to avoid", { p_avoid: "a\u3000" }],
  ])("are refused with %s", async (_, change) => {
    const before = await storedCriteria();
    expect((await saveCriteria(change)).error?.code).toBe("22023");
    expect(await storedCriteria()).toEqual(before);
  });
});

describe("the criteria form and the database", () => {
  const form: CriteriaInput = { roles: "QA", work_formats: [], location: "", pay: "", avoid: "" };
  const problems = (change: object) => criteriaInput.safeParse({ ...form, ...change }).error?.flatten().fieldErrors;
  /** The same content past the form. */
  const direct = async (change: object) => (await saveCriteria({ p_roles: ["QA"], ...change })).error?.code;

  it("accept the same largest criteria, written as a browser sends them", async () => {
    const role = "😀".repeat(limits.role);
    const parsed = criteriaInput.parse({
      roles: `\r\n ${Array(limits.roles).fill(role).join(" \r\n\r\n\u00a0")}\r\n`,
      work_formats: ["remote", "hybrid", "onsite"],
      location: ` ${"ї".repeat(limits.location)}\u2003`,
      pay: "a".repeat(limits.pay),
      avoid: "a\r\n".repeat(limits.avoid / 2 - 1) + "aa",
    });
    expect((await user.client.rpc("save_search_criteria", toArguments(parsed))).error).toBeNull();
    expect(await storedCriteria()).toMatchObject({
      roles: Array(limits.roles).fill(role),
      work_formats: ["remote", "hybrid", "onsite"],
      location: "ї".repeat(limits.location),
      avoid: "a\n".repeat(limits.avoid / 2 - 1) + "aa",
    });
  });

  it.each<[string, object, object]>([
    ["roles", { roles: " \n " }, { p_roles: [] }],
    ["roles", { roles: "QA\n".repeat(limits.roles + 1) }, { p_roles: Array(limits.roles + 1).fill("QA") }],
    ["roles", { roles: `QA\n${"a".repeat(limits.role + 1)}` }, { p_roles: ["QA", "a".repeat(limits.role + 1)] }],
    ["work_formats", { work_formats: ["office"] }, { p_work_formats: ["office"] }],
    ["work_formats", { work_formats: Array(4).fill("remote") }, { p_work_formats: Array(4).fill("remote") }],
    ["location", { location: "a".repeat(limits.location + 1) }, { p_location: "a".repeat(limits.location + 1) }],
    ["pay", { pay: "a".repeat(limits.pay + 1) }, { p_pay: "a".repeat(limits.pay + 1) }],
    ["avoid", { avoid: "a".repeat(limits.avoid + 1) }, { p_avoid: "a".repeat(limits.avoid + 1) }],
  ])("refuse the same wrong %s (%#)", async (name, input, args) => {
    expect(Object.keys(problems(input) ?? {})).toEqual([name]);
    expect(await direct(args)).toBe("22023");
  });

  it("names every wrong field at once", () => {
    expect(problems({ roles: "", pay: "a".repeat(limits.pay + 1), avoid: "a\0" })).toEqual({
      roles: ["Enter at least one role."],
      pay: ["The pay can have at most 200 characters."],
      avoid: ["Remove the characters that cannot be shown."],
    });
  });
});

describe("starting a search", () => {
  it("records it and returns the criteria and the known vacancies, but no facts", async () => {
    const first = await startSearch();
    await add(vacancy(first.search_id, { p_title: "Known", p_url: "https://jobs.example.test/known" }));
    await add(vacancy((await startSearch(other)).search_id), other);

    const second = await startSearch();
    expect(second).toEqual({
      result: "started",
      search_id: expect.any(String),
      criteria: { roles: criteria.p_roles, work_formats: ["remote"], location: "Ukraine", pay: criteria.p_pay, avoid: criteria.p_avoid },
      known_vacancies: [{ title: "Known", company: "Example Corp", url: "https://jobs.example.test/known" }],
      decisions: [],
    });
    expect((await searches()).map((search) => [search.id, search.trigger, search.added_count])).toEqual([
      [first.search_id, "manual", 1],
      [second.search_id, "manual", 0],
    ]);
  });

  it("records nothing without criteria", async () => {
    await admin`delete from public.search_criteria where user_id = ${user.id}`;
    expect(await startSearch()).toEqual({ result: "no_criteria" });
    expect(await searches()).toHaveLength(0);
  });

  it("refuses an unknown trigger", async () => {
    for (const p_trigger of ["nightly", null]) {
      const { error } = await user.client.rpc("start_search", { p_trigger } as never);
      expect(error?.code).toMatch(/^23/);
    }
    expect(await searches()).toHaveLength(0);
  });

  it("returns the newest 200 vacancies of the last 30 days", async () => {
    await admin`
      insert into public.vacancies (user_id, title, description, created_at)
      select ${user.id}, 'Vacancy ' || n, '', now() - make_interval(hours => n) from generate_series(1, 201) as n`;
    const { known_vacancies: known } = await startSearch();
    expect(known.map((entry) => entry.title)).toEqual(Array.from({ length: 200 }, (_, index) => `Vacancy ${index + 1}`));

    await clearData(admin, user);
    await saveCriteria({});
    await admin`
      insert into public.vacancies (user_id, title, description, created_at) values
        (${user.id}, 'Inside', '', now() - interval '29 days 23 hours'), (${user.id}, 'Outside', '', now() - interval '30 days 1 hour')`;
    expect((await startSearch()).known_vacancies.map((entry) => entry.title)).toEqual(["Inside"]);
  });

  it("works five times within 24 hours, and again when the first leaves that time", async () => {
    const { search_id: oldest } = await startSearch();
    for (let count = 2; count <= 5; count++) await startSearch();
    await moveSearch(oldest, day - minute);
    expect(await startSearch()).toEqual({ result: "search_limit_reached", max_searches: 5, next_search_at: expect.any(String) });
    expect(await searches()).toHaveLength(5);
    // The other user has a limit of their own.
    expect(await startSearch(other)).toMatchObject({ result: "started" });

    await moveSearch(oldest, day + minute);
    expect(await startSearch()).toMatchObject({ result: "started" });
  });
});

describe("adding a vacancy", () => {
  it("stores it for the next analysis, with the host as its source", async () => {
    const { search_id } = await startSearch();
    const input = vacancy(search_id, { p_url: "https://jobs.example.test:8443/a?id=1&utm_source=x#top" });
    const added = await add(input);
    expect(added).toEqual({ result: "added", vacancy_id: expect.any(String), places_left: 4 });
    expect(single(await stored())).toMatchObject({
      id: added.vacancy_id,
      title: input.p_title,
      company: input.p_company,
      description: input.p_description,
      // The user can open exactly what the assistant reported. Only the comparison ignores parts of it.
      url: input.p_url,
      source: "jobs.example.test",
      status: "queued",
      search_id,
    });
    const { data } = await user.client.rpc("claim_vacancies", { p_limit: 5, p_trigger: "manual" });
    expect(data).toMatchObject({ vacancies: [{ id: added.vacancy_id }] });
  });

  it.each([
    { p_location: "Remote, EMEA", p_pay: "$60,000-80,000 a year" },
    { p_location: "Remote, EMEA" },
    { p_pay: "$60,000-80,000 a year" },
    {},
  ])("keeps the place and the pay that the source names, and hands them to the analysis: %j", async (named) => {
    const { search_id } = await startSearch();
    expect(await add(vacancy(search_id, named))).toMatchObject({ result: "added" });
    const expected = { location: named.p_location ?? null, pay: named.p_pay ?? null };
    expect(single(await stored())).toMatchObject(expected);
    const { data } = await user.client.rpc("claim_vacancies", { p_limit: 5, p_trigger: "manual" });
    expect(data).toMatchObject({ vacancies: [expected] });
  });

  it.each([
    "https://jobs.example.test/Job?id=5&utm_source=mail&UTM_Campaign=x",
    "https://jobs.example.test/Job/?gclid=1&id=5&fbclid=2",
    "https://jobs.example.test:443/Job?id=5#apply",
    "https://jobs.example.test/Job?&id=5&",
  ])("knows the same address again: %s", async (p_url) => {
    const { search_id } = await startSearch();
    await add(vacancy(search_id, { p_url: "https://jobs.example.test/Job?id=5" }));
    await moveVacancies(400 * day);
    expect(await add(vacancy(search_id, { p_url }))).toEqual({ result: "already_known" });
    expect(await stored()).toHaveLength(1);
    expect(single(await searches()).added_count).toBe(1);
  });

  it.each([
    "https://jobs.example.test/Job?id=6",
    "https://jobs.example.test/job?id=5",
    "https://jobs.example.test/Job",
    "https://jobs.example.test/Job?id=5&ref=7",
    "https://other.example.test/Job?id=5",
  ])("does not confuse it with another address: %s", async (p_url) => {
    const { search_id } = await startSearch();
    await add(vacancy(search_id, { p_url: "https://jobs.example.test/Job?id=5" }));
    expect(await add(vacancy(search_id, { p_url }))).toMatchObject({ result: "added" });
  });

  it("knows an address that was stored with http before the search existed", async () => {
    await admin`
      insert into public.vacancies (user_id, title, description, url)
      values (${user.id}, 'Old', '', 'http://Jobs.example.test/old/')`;
    const { search_id } = await startSearch();
    expect(await add(vacancy(search_id, { p_url: "https://jobs.example.test/old" }))).toEqual({ result: "already_known" });
  });

  it("knows the same title and company from another source for 60 days", async () => {
    const { search_id } = await startSearch();
    await add(vacancy(search_id, { p_title: "Розробник  Її-Інтерфейсів", p_company: "Example Corp" }));
    const again = { p_title: "РОЗРОБНИК її-\u00a0інтерфейсів", p_company: "example CORP" };
    expect(await add(vacancy(search_id, again))).toEqual({ result: "already_known" });
    expect(await add(vacancy(search_id, { ...again, p_company: "Sample Corp" }))).toMatchObject({ result: "added" });
    await admin`delete from public.vacancies where user_id = ${user.id} and company = 'Sample Corp'`;

    await moveVacancies(60 * day - hour);
    expect(await add(vacancy(search_id, again))).toEqual({ result: "already_known" });
    await moveVacancies(60 * day + hour);
    expect(await add(vacancy(search_id, again))).toMatchObject({ result: "added" });
  });

  it("compares a vacancy without a company by its address only", async () => {
    const { search_id } = await startSearch();
    const unnamed = (change: object = {}) => vacancy(search_id, { p_title: "Frontend Developer", p_company: undefined, ...change });
    const first = unnamed();
    expect(await add(first)).toMatchObject({ result: "added" });
    expect(await add(unnamed())).toMatchObject({ result: "added" });
    expect(await add(unnamed({ p_company: null }))).toMatchObject({ result: "added" });
    expect(await add(unnamed({ p_company: "Example Corp" }))).toMatchObject({ result: "added" });
    expect(await add({ ...first, p_url: `${first.p_url}/?utm_source=feed` })).toEqual({ result: "already_known" });
    expect((await stored()).map((entry) => entry.company)).toEqual([null, null, null, "Example Corp"]);
    expect((await startSearch()).known_vacancies.map((entry) => entry.company).filter((name) => name === null)).toHaveLength(3);
    const { data } = await user.client.rpc("claim_vacancies", { p_limit: 1, p_trigger: "manual" });
    expect(data).toMatchObject({ vacancies: [{ company: null }] });
  });

  it("does not know what only another user has", async () => {
    const input = vacancy((await startSearch()).search_id);
    await add(input);
    const { search_id } = await startSearch(other);
    expect(await add({ ...input, p_search_id: search_id }, other)).toMatchObject({ result: "added" });
  });

  it("takes five per search, and repeating the last call stays harmless", async () => {
    const { search_id } = await startSearch();
    let last = vacancy(search_id);
    for (let left = 4; left >= 0; left--) {
      last = vacancy(search_id);
      expect(await add(last)).toMatchObject({ result: "added", places_left: left });
    }
    expect(await add(last)).toEqual({ result: "already_known" });
    expect(await add(vacancy(search_id))).toEqual({ result: "search_full", max_vacancies: 5 });
    expect(await stored()).toHaveLength(5);
    expect(single(await searches()).added_count).toBe(5);
  });

  it("refuses an unknown, foreign or old search in the same way", async () => {
    const refused = { result: "search_not_found" };
    const { search_id: foreign } = await startSearch(other);
    for (const id of [randomUUID(), foreign, null]) expect(await add(vacancy(id as string))).toEqual(refused);

    const { search_id: own } = await startSearch();
    await moveSearch(own, 2 * hour + minute);
    expect(await add(vacancy(own))).toEqual(refused);
    expect(await stored()).toHaveLength(0);
    await moveSearch(own, 2 * hour - minute);
    expect(await add(vacancy(own))).toMatchObject({ result: "added" });
    expect(single(await searches(other)).added_count).toBe(0);
  });
});

describe("counting the calls to Djinni", () => {
  const count = async (id: string | null, owner = user) => {
    const { data, error } = await owner.client.rpc("count_djinni_call", { p_search_id: id as string });
    if (error) throw error;
    return data;
  };
  const counted = async (owner = user) => (await searches(owner)).map((search) => search.djinni_calls);

  it("allows five in a search, and five more in the next one", async () => {
    const { search_id } = await startSearch();
    for (let left = 4; left >= 0; left--) expect(await count(search_id)).toEqual({ result: "counted", calls_left: left });
    for (let repeat = 1; repeat <= 2; repeat++) expect(await count(search_id)).toEqual({ result: "call_limit_reached", max_calls: 5 });
    expect(await counted()).toEqual([5]);
    expect(await count((await startSearch()).search_id)).toEqual({ result: "counted", calls_left: 4 });
  });

  it("does not exceed the limit when calls arrive at the same moment", async () => {
    const { search_id } = await startSearch();
    const results = (await Promise.all(Array.from({ length: 8 }, () => count(search_id)))) as { result: string }[];
    expect(results.filter((entry) => entry.result === "counted")).toHaveLength(5);
    expect(await counted()).toEqual([5]);
  });

  it("refuses an unknown, foreign or old search in the same way, and changes nothing", async () => {
    const refused = { result: "search_not_found" };
    const { search_id: foreign } = await startSearch(other);
    const { search_id: own } = await startSearch();
    await moveSearch(own, 2 * hour + minute);
    for (const id of [randomUUID(), foreign, own, null]) expect(await count(id)).toEqual(refused);
    expect([await counted(), await counted(other)]).toEqual([[0], [0]]);
    await moveSearch(own, 2 * hour - minute);
    expect(await count(own)).toMatchObject({ result: "counted" });
  });

  it("cannot be reset by the user, and is refused without one", async () => {
    const { search_id } = await startSearch();
    await count(search_id);
    expect((await user.client.from("searches").update({ djinni_calls: 0 }).eq("id", search_id)).error?.code).toBe("42501");
    expect((await connect().rpc("count_djinni_call", { p_search_id: search_id })).error?.code).toBe("42501");
    expect(await counted()).toEqual([1]);
  });
});

describe("calls at the same moment", () => {
  // Several rounds, because one round could be lucky.
  it("store the same address once, also from two searches", async () => {
    const ids = [(await startSearch()).search_id, (await startSearch()).search_id];
    for (let round = 1; round <= 4; round++) {
      const p_url = `https://jobs.example.test/same-${round}`;
      const results = await Promise.all([...ids, ...ids].map((id) => add(vacancy(id, { p_url }))));
      expect(results.map((entry) => entry.result).sort()).toEqual(["added", "already_known", "already_known", "already_known"]);
    }
    expect(await stored()).toHaveLength(4);
  });

  it("store the same title and company once", async () => {
    const { search_id } = await startSearch();
    const results = await Promise.all(Array.from({ length: 4 }, () => add(vacancy(search_id, { p_title: "Same" }))));
    expect(results.filter((entry) => entry.result === "added")).toHaveLength(1);
    expect(await stored()).toHaveLength(1);
  });

  it("do not exceed the limit of a search", async () => {
    const { search_id } = await startSearch();
    const results = await Promise.all(Array.from({ length: 8 }, () => add(vacancy(search_id))));
    expect(results.filter((entry) => entry.result === "added")).toHaveLength(5);
    expect(results.filter((entry) => entry.result === "search_full")).toHaveLength(3);
    expect(await stored()).toHaveLength(5);
  });
});

describe("the tool and the database", () => {
  const input = {
    search_id: "c0000000-0000-4000-8000-000000000001",
    title: "Developer",
    company: "Example Corp",
    description: "Fictional.",
    url: "https://jobs.example.test/1",
  };
  const fields = (change: object) => addVacancyInput.safeParse({ ...input, ...change }).error?.issues.map((issue) => issue.path[0]);
  const limits = { title: 200, description: 30_000 };

  it.each(Object.entries(limits))("accept the same longest %s", async (field, length) => {
    const { search_id } = await startSearch();
    const longest = "😀".repeat(length);
    expect(fields({ [field]: longest })).toBeUndefined();
    expect(await add(vacancy(search_id, { [`p_${field}`]: longest }))).toMatchObject({ result: "added" });
    expect(fields({ [field]: `${longest}a` })).toEqual([field]);
    expect(await add(vacancy(search_id, { [`p_${field}`]: `${longest}a` }))).toEqual({ code: "22023" });
  });

  it.each(Object.keys(limits))("refuse a missing or empty %s", async (field) => {
    const { search_id } = await startSearch();
    for (const value of [null, "", " \n"]) {
      expect(fields({ [field]: value })).toEqual([field]);
      expect(await add(vacancy(search_id, { [`p_${field}`]: value }))).toEqual({ code: "22023" });
    }
    // The tool removes spaces around a text. The database expects that this has happened.
    expect(await add(vacancy(search_id, { [`p_${field}`]: "a\u2003" }))).toEqual({ code: "22023" });
    expect(await stored()).toHaveLength(0);
  });

  it.each(["company", "location", "pay"] as const)("agree on the %s, which a source may leave out", async (field) => {
    const { search_id } = await startSearch();
    const parsed = (value: unknown) => addVacancyInput.parse({ ...input, [field]: value })[field];
    const longest = "😀".repeat(200);
    expect(parsed(` ${longest}\n`)).toBe(longest);
    expect(await add(vacancy(search_id, { [`p_${field}`]: longest }))).toMatchObject({ result: "added" });
    expect(single(await stored())).toMatchObject({ company: "Example Corp", location: null, pay: null, [field]: longest });

    // An empty text from the assistant means the same as none. The database knows only the second.
    for (const value of [undefined, null, "", " \n"]) expect(parsed(value)).toBeUndefined();
    expect(fields({ [field]: `${longest}a` })).toEqual([field]);
    for (const value of [`${longest}a`, "", "a\u2003"]) {
      expect(await add(vacancy(search_id, { [`p_${field}`]: value }))).toEqual({ code: "22023" });
    }
    expect(await stored()).toHaveLength(1);
  });

  it.each([
    ["nothing", null],
    ["an empty text", ""],
    ["no scheme", "jobs.example.test/1"],
    ["http", "http://jobs.example.test/1"],
    ["a script", "javascript:alert(1)//https://jobs.example.test/"],
    ["a user name", "https://john@jobs.example.test/1"],
    ["a password", "https://john:secret@jobs.example.test/1"],
    ["a host that looks like a user name", "https://jobs.example.test@evil.example/1"],
    ["an IP address", "https://192.168.1.1/admin"],
    ["an IP address in another notation", "https://0x7f.1/"],
    ["an IPv6 address", "https://[::1]/"],
    ["a local name", "https://localhost/1"],
    ["a dot at the end of the host", "https://jobs.example.test./1"],
    ["more than 2000 characters", `https://jobs.example.test/${"a".repeat(1975)}`],
  ])("refuse the address with %s", async (_, address) => {
    const { search_id } = await startSearch();
    expect(fields({ url: address })).toEqual(["url"]);
    expect(await add(vacancy(search_id, { p_url: address }))).toEqual({ code: "22023" });
    expect(await stored()).toHaveLength(0);
  });

  it.each([
    ["https://jobs.example.test", "https://jobs.example.test/"],
    [" HTTPS://Jobs.Example.TEST:443/A b?q=ї#x ", "https://jobs.example.test/A%20b?q=%D1%97#x"],
    ["https:\\\\jobs.example.test\\1", "https://jobs.example.test/1"],
    ["https://jobs.example.test/\n1", "https://jobs.example.test/1"],
    ["https://їжак.example.test/1", "https://xn--80ak6aa.example.test/1"],
    ["https://jobs.example.test:8443/1?a=\\@b|c", "https://jobs.example.test:8443/1?a=\\@b|c"],
    [`https://jobs.example.test/${"a".repeat(1974)}`, `https://jobs.example.test/${"a".repeat(1974)}`],
  ])("agree on %s", async (address, normal) => {
    const { search_id } = await startSearch();
    const parsed = addVacancyInput.parse({ ...input, url: address }).url;
    if (!address.includes("їжак")) expect(parsed).toBe(normal);
    expect(parsed).toMatch(/^https:\/\/[!-~]+$/);
    expect(await add(vacancy(search_id, { p_url: parsed }))).toMatchObject({ result: "added" });
    expect(single(await stored()).url).toBe(parsed);
  });

  it("refuses in the database what the tool would have put into its normal form", async () => {
    const { search_id } = await startSearch();
    for (const p_url of ["https:\\\\jobs.example.test\\1", "https://Jobs.example.test/1", "https://jobs.example.test", "https://jobs.example.test/a b", "https://jobs.example.test/\u202e"]) {
      expect(await add(vacancy(search_id, { p_url }))).toEqual({ code: "22023" });
    }
  });
});

describe("a connected application", () => {
  let application: string;
  beforeAll(async () => {
    application = await registerClient(admin, "Test application");
  });
  afterAll(() => removeClient(admin, application));

  it("searches and adds, but cannot change the criteria", async () => {
    const { accessToken } = await connectApplication(user.client, application);
    const callDatabase = async (method: string, path: string, body?: object) => {
      const response = await fetch(`${url}/rest/v1/${path}`, {
        method,
        headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      return { status: response.status, body: await response.json() };
    };
    const before = await storedCriteria();
    const attempts: [string, string, object?][] = [
      ["POST", "rpc/save_search_criteria", { p_roles: ["Invented"] }],
      // The refusal comes before the check of the contents.
      ["POST", "rpc/save_search_criteria", { p_roles: [] }],
      ["POST", "search_criteria", { user_id: user.id, roles: ["Invented"] }],
      ["PATCH", `search_criteria?user_id=eq.${user.id}`, { roles: ["Invented"] }],
      ["DELETE", `search_criteria?user_id=eq.${user.id}`],
    ];
    for (const [method, path, body] of attempts) {
      expect(await callDatabase(method, path, body), `${method} ${path}`).toMatchObject({ status: 403, body: { code: "42501" } });
    }
    expect(await storedCriteria()).toEqual(before);

    const started = await callDatabase("POST", "rpc/start_search", { p_trigger: "scheduled" });
    expect(started.body).toMatchObject({ result: "started" });
    const added = await callDatabase("POST", "rpc/add_vacancy", vacancy(started.body.search_id));
    expect(added.body).toMatchObject({ result: "added" });
  });
});

it("does not let signed-out visitors call the functions, or anyone the helper", async () => {
  const visitor = connect();
  const results = await Promise.all([
    visitor.rpc("save_search_criteria", criteria),
    visitor.rpc("start_search", { p_trigger: "manual" }),
    visitor.rpc("add_vacancy", vacancy(randomUUID())),
    visitor.rpc("vacancy_address_key", { url: "https://jobs.example.test/" }),
    user.client.rpc("vacancy_address_key", { url: "https://jobs.example.test/" }),
  ]);
  expect(results.map((result) => result.error?.code)).toEqual(Array(5).fill("42501"));
});
