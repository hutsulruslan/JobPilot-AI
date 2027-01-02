import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { decisionInput, limits, ownVacancyInput, toDecisionArguments, toVacancyArguments } from "@/lib/vacancies/schema";
import {
  addProfileItem,
  addSearch,
  addVacancy,
  clearData,
  connect,
  connectAsAdmin,
  createUser,
  deleteUser,
  publishableKey,
  single,
  url,
  type TestUser,
} from "./support/local";
import { connectApplication, refresh, registerClient, removeClient } from "./support/oauth";

// Calls the functions directly, past the website, as anyone with a token can.
const admin = connectAsAdmin();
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

const hour = 3_600_000;
const day = 24 * hour;
const ago = (age: number) => new Date(Date.now() - age);

type Answer = { code?: string; result?: string; vacancy_id?: string; max_vacancies?: number };
const answer = ({ data, error }: { data: unknown; error: { code: string } | null }) => (error ? { code: error.code } : data) as Answer;

const decide = async (p_id: string | null, decision?: string | null, reason?: string | null, owner = user) =>
  answer(await owner.client.rpc("decide_vacancy", { p_id, p_decision: decision, p_reason: reason } as never));
const request = async (p_id: string | null, owner = user) => answer(await owner.client.rpc("request_analysis", { p_id } as never));
const addOwn = async (change: object = {}, owner = user) =>
  answer(await owner.client.rpc("add_own_vacancy", { p_title: "Developer", p_description: "Fictional.", ...change } as never));
async function claim(owner = user) {
  const { data, error } = await owner.client.rpc("claim_vacancies", { p_limit: 5, p_trigger: "manual" });
  if (error) throw error;
  const { run_id, vacancies } = data as { run_id: string; vacancies: { id: string }[] };
  return { runId: run_id, ids: vacancies.map(({ id }) => id) };
}
const save = async (runId: string, id: string, change: object = {}) =>
  answer(await user.client.rpc("save_analysis", {
    p_run_id: runId, p_vacancy_id: id, p_recommendation: "skip", p_matches: [], p_gaps: ["New gap"], p_uncertainties: [], ...change,
  }));

const row = async (id: string) => single(await admin`select * from public.vacancies where id = ${id}`);
const stored = (owner = user) => admin`select * from public.vacancies where user_id = ${owner.id} order by created_at, id`;
const analyses = (id: string) => admin`select * from public.analyses where vacancy_id = ${id}`;
const undecided = { decision: null, decision_reason: null, decided_at: null };
const analyzed = { title: "Analyzed", analysis: { recommendation: "apply" as const, gaps: ["Old gap"] } };

describe("a decision", () => {
  it("is stored, changed and taken back, and never touches the analysis", async () => {
    const id = await addVacancy(admin, user, analyzed);
    const before = single(await analyses(id));
    for (const decision of ["applied", "later", "declined"]) {
      expect(await decide(id, decision)).toEqual({ result: "saved" });
      const now = await row(id);
      expect(now).toMatchObject({ decision, decision_reason: null, status: "done" });
      expect(Date.now() - now.decided_at.getTime()).toBeLessThan(hour);
    }
    expect(await decide(id, "declined", "Too much travel.")).toEqual({ result: "saved" });
    expect(await row(id)).toMatchObject({ decision: "declined", decision_reason: "Too much travel." });
    expect(await decide(id)).toEqual({ result: "saved" });
    expect(await row(id)).toMatchObject(undecided);
    expect(single(await analyses(id))).toEqual(before);
  });

  it("loses its reason when it changes, and keeps its date when only the reason changes", async () => {
    const decidedAt = ago(5 * day);
    const id = await addVacancy(admin, user, { title: "Developer", decision: "declined", reason: "Old", decidedAt });
    await decide(id, "declined", "New");
    expect(await row(id)).toMatchObject({ decision_reason: "New", decided_at: decidedAt });
    await decide(id, "declined");
    expect(await row(id)).toMatchObject({ decision: "declined", decision_reason: null, decided_at: decidedAt });
    await decide(id, "declined", "Again");
    await decide(id, "later");
    expect(await row(id)).toMatchObject({ decision: "later", decision_reason: null });
    expect((await row(id)).decided_at.getTime()).toBeGreaterThan(decidedAt.getTime());
  });

  it.each<[string, string | null, string | null]>([
    ["an unknown decision", "rejected", null],
    ["an empty decision", "", null],
    ["a decision in capitals", "Applied", null],
    ["a reason for applying", "applied", "Good team"],
    ["a reason for later", "later", "Tired"],
    ["a reason without a decision", null, "Tired"],
    ["an empty reason", "declined", ""],
    ["a reason with a space around it", "declined", "Travel\u00a0"],
    ["a reason over its limit", "declined", "a".repeat(limits.reason + 1)],
  ])("is refused with %s", async (_, decision, reason) => {
    const id = await addVacancy(admin, user, { title: "Developer", decision: "later" });
    const before = await row(id);
    expect(await decide(id, decision, reason)).toEqual({ code: "22023" });
    expect(await row(id)).toEqual(before);
  });

  it("has the same limits on the website", async () => {
    const id = await addVacancy(admin, user, { title: "Developer" });
    const longest = "😀".repeat(limits.reason);
    const parsed = decisionInput.parse({ decision: "declined", reason: ` ${longest}\r\n` });
    expect((await user.client.rpc("decide_vacancy", toDecisionArguments(id, parsed))).data).toEqual({ result: "saved" });
    expect((await row(id)).decision_reason).toBe(longest);
    expect(decisionInput.safeParse({ decision: "declined", reason: `${longest}a` }).success).toBe(false);
    expect(decisionInput.safeParse({ decision: "rejected" }).success).toBe(false);
    for (const [decision, reason, expected] of [
      ["declined", " ", { decision: "declined", decision_reason: null }],
      ["applied", "Left over", { decision: "applied", decision_reason: null }],
      ["", "Left over", undecided],
    ] as const) {
      await user.client.rpc("decide_vacancy", toDecisionArguments(id, decisionInput.parse({ decision, reason })));
      expect(await row(id)).toMatchObject(expected);
    }
  });

  it("about a foreign vacancy answers like one about an unknown vacancy", async () => {
    const foreign = await addVacancy(admin, other, analyzed);
    const before = await row(foreign);
    for (const id of [foreign, randomUUID(), null]) {
      expect(await decide(id, "declined", "Mine")).toEqual({ result: "not_found" });
      expect(await decide(id)).toEqual({ result: "not_found" });
      expect(await request(id)).toEqual({ result: "not_found" });
    }
    expect(await row(foreign)).toEqual(before);
  });

  // For a later function that forgets a rule.
  it.each([
    ["a decision without a date", { decision: "applied" }],
    ["a date without a decision", { decided_at: new Date() }],
    ["a reason without a decision", { decision_reason: "Travel" }],
    ["a reason for applying", { decision: "applied", decided_at: new Date(), decision_reason: "Travel" }],
  ])("cannot be stored as %s", async (_, change) => {
    const id = await addVacancy(admin, user, { title: "Developer" });
    await expect(admin`update public.vacancies set ${admin(change as Record<string, string>)} where id = ${id}`).rejects.toMatchObject({ code: "23514" });
  });
});

describe("claiming after a decision", () => {
  it("leaves out what is applied or declined, until it is taken back", async () => {
    const ids = [];
    for (const decision of ["applied", "declined", "later", undefined] as const) {
      ids.push(await addVacancy(admin, user, { title: `Vacancy ${decision}`, decision }));
    }
    const [applied, declined, later, open] = ids as [string, string, string, string];
    expect((await claim()).ids.sort()).toEqual([later, open].sort());
    expect((await claim()).ids).toEqual([]);

    await decide(declined);
    expect((await claim()).ids).toEqual([declined]);
    await decide(applied, "later");
    expect((await claim()).ids).toEqual([applied]);
  });

  it("finishes an analysis that has already begun", async () => {
    const id = await addVacancy(admin, user, { title: "Developer" });
    const { runId } = await claim();
    await decide(id, "declined");
    expect(await save(runId, id)).toEqual({ result: "saved" });
    expect(await row(id)).toMatchObject({ status: "done", decision: "declined" });
  });

  it("does not take a vacancy again whose claim expired after the decision", async () => {
    const id = await addVacancy(admin, user, { title: "Developer" });
    await claim();
    await decide(id, "applied");
    await admin`update public.vacancies set claim_expires_at = now() where id = ${id}`;
    expect((await claim()).ids).toEqual([]);
    expect(await row(id)).toMatchObject({ status: "queued", decision: "applied" });
  });
});

describe("a new analysis", () => {
  it("replaces the old one only when it is saved", async () => {
    const fact = await addProfileItem(admin, user, "SQL");
    const id = await addVacancy(admin, user, { ...analyzed, attempts: 2 });
    const old = single(await analyses(id));
    expect(await request(id)).toEqual({ result: "planned" });
    expect(await row(id)).toMatchObject({ status: "queued", attempts: 0 });
    expect(await request(id)).toEqual({ result: "already_planned" });

    const { runId, ids } = await claim();
    expect(ids).toEqual([id]);
    expect(await request(id)).toEqual({ result: "being_analyzed" });
    expect(single(await analyses(id))).toEqual(old);

    const matches = [{ requirement: "SQL", explanation: "Daily use.", profile_item_ids: [fact] }];
    expect(await save(runId, id, { p_recommendation: "consider", p_matches: matches })).toEqual({ result: "saved" });
    const replaced = single(await analyses(id));
    expect(replaced).toMatchObject({ run_id: runId, recommendation: "consider", matches, gaps: ["New gap"], uncertainties: [] });
    expect(replaced.created_at.getTime()).toBeGreaterThan(old.created_at.getTime());

    // Repeating the call changes nothing.
    expect(await save(runId, id, { p_gaps: ["Other"] })).toEqual({ result: "already_saved" });
    expect(single(await analyses(id))).toEqual(replaced);
    expect(single(await admin`select * from public.runs where id = ${runId}`)).toMatchObject({ status: "completed", analyzed_count: 1 });
  });

  it("leaves the old one unchanged when it fails, and can be asked for again", async () => {
    const id = await addVacancy(admin, user, analyzed);
    const old = single(await analyses(id));
    await request(id);
    const { runId } = await claim();
    for (const tries_left of [2, 1, 0]) {
      const matches = [{ requirement: "SQL", explanation: "Daily use.", profile_item_ids: [randomUUID()] }];
      expect(await save(runId, id, { p_matches: matches })).toMatchObject({ result: "invalid_evidence", tries_left });
    }
    expect((await row(id)).status).toBe("failed");
    expect(single(await analyses(id))).toEqual(old);
    expect(await request(id)).toEqual({ result: "planned" });
    expect((await claim()).ids).toEqual([id]);
  });

  it("gives a vacancy that failed three times three new tries", async () => {
    const id = await addVacancy(admin, user, { title: "Failed", status: "failed", attempts: 3 });
    expect(await request(id)).toEqual({ result: "planned" });
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect((await claim()).ids).toEqual([id]);
      await admin`update public.vacancies set claim_expires_at = now() where id = ${id}`;
    }
    expect((await claim()).ids).toEqual([]);
    expect(await row(id)).toMatchObject({ status: "failed", attempts: 3 });
  });

  it("is not planned for what is applied or declined", async () => {
    for (const decision of ["applied", "declined"] as const) {
      const id = await addVacancy(admin, user, { ...analyzed, decision });
      expect(await request(id)).toEqual({ result: "decided" });
      expect((await row(id)).status).toBe("done");
    }
    expect(await request(await addVacancy(admin, user, { ...analyzed, decision: "later" }))).toEqual({ result: "planned" });
  });
});

describe("adding an own vacancy", () => {
  const address = "https://jobs.example.test/1";

  it("stores it for the next analysis, without a search", async () => {
    const added = await addOwn({ p_company: "Example Corp", p_location: "Remote, Ukraine", p_pay: "3000 USD", p_url: address });
    expect(added).toEqual({ result: "added", vacancy_id: expect.any(String) });
    expect(single(await stored())).toMatchObject({
      id: added.vacancy_id, title: "Developer", description: "Fictional.", company: "Example Corp", location: "Remote, Ukraine",
      pay: "3000 USD", url: address, source: "user", search_id: null, status: "queued", ...undecided,
    });
    const smallest = await addOwn();
    expect(await row(smallest.vacancy_id ?? "")).toMatchObject({ company: null, location: null, pay: null, url: null });
    expect((await claim()).ids).toEqual([added.vacancy_id, smallest.vacancy_id]);
  });

  it("names the known vacancy, by its address first", async () => {
    const same = await addVacancy(admin, user, { title: "developer", company: "EXAMPLE Corp" });
    const linked = await addVacancy(admin, user, { title: "Other", url: "http://jobs.example.test/1/?utm_source=x" });
    expect(await addOwn({ p_company: "Example Corp" })).toEqual({ result: "already_known", vacancy_id: same });
    expect(await addOwn({ p_company: "Example Corp", p_url: address })).toEqual({ result: "already_known", vacancy_id: linked });
    // The same title alone does not make the same vacancy.
    expect(await addOwn()).toMatchObject({ result: "added" });
    expect(await addOwn()).toMatchObject({ result: "added" });
    // What only another user has is unknown.
    expect(await addOwn({ p_company: "Example Corp", p_url: address }, other)).toMatchObject({ result: "added" });
  });

  it("stops at 50 within 24 hours, and does not count what an assistant added", async () => {
    await admin`
      insert into public.vacancies (user_id, title, description, source, created_at)
      select ${user.id}, 'Own ' || n, '', 'user', now() - interval '23 hours' from generate_series(1, 49) as n`;
    await admin`
      insert into public.vacancies (user_id, title, description, source, created_at) values
        (${user.id}, 'Old', '', 'user', now() - interval '25 hours'), (${user.id}, 'Found', '', 'jobs.example.test', now())`;
    const last = { p_title: "Last", p_url: address };
    const { vacancy_id } = await addOwn(last);
    expect(vacancy_id).toEqual(expect.any(String));
    expect(await addOwn()).toEqual({ result: "limit_reached", max_vacancies: 50 });
    expect(await addOwn(last)).toEqual({ result: "already_known", vacancy_id });
    expect(await addOwn({}, other)).toMatchObject({ result: "added" });
    expect(await stored()).toHaveLength(52);
  });

  it("stores the same vacancy once when the user and an assistant add it at the same moment", async () => {
    const p_search_id = await addSearch(admin, user);
    for (let round = 1; round <= 4; round++) {
      const p_url = `https://jobs.example.test/same-${round}`;
      const byAssistant = () => user.client.rpc("add_vacancy", { p_search_id, p_title: "Found", p_description: "Fictional.", p_url });
      const answers = await Promise.all([addOwn({ p_url }), byAssistant().then(answer), addOwn({ p_url }), byAssistant().then(answer)]);
      expect(answers.map(({ result }) => result).sort()).toEqual(["added", "already_known", "already_known", "already_known"]);
    }
    expect(await stored()).toHaveLength(4);
  });

  const form = { title: "Developer", description: "Fictional.", company: "", location: "", pay: "", url: "" };
  const wrong = (change: object) => Object.keys(ownVacancyInput.safeParse({ ...form, ...change }).error?.flatten().fieldErrors ?? {});

  it("accepts the same largest vacancy on the website and directly", async () => {
    const long = (length: number) => "😀".repeat(length);
    const largest = {
      title: long(limits.title), description: long(limits.description), company: long(limits.company),
      location: long(limits.location), pay: long(limits.pay), url: `${address}/${"a".repeat(limits.url - address.length - 1)}`,
    };
    const parsed = ownVacancyInput.parse(Object.fromEntries(Object.entries(largest).map(([name, value]) => [name, ` ${value}\r\n`])));
    expect((await user.client.rpc("add_own_vacancy", toVacancyArguments(parsed))).data).toMatchObject({ result: "added" });
    expect(single(await stored())).toMatchObject(largest);
  });

  it.each(Object.keys(form) as (keyof typeof form)[])("refuses a %s over its limit in both places", async (name) => {
    const tooLong = name === "url" ? `${address}/${"a".repeat(limits.url - address.length)}` : "a".repeat(limits[name] + 1);
    expect(wrong({ [name]: tooLong })).toEqual([name]);
    for (const value of [tooLong, "", "a\u2003"]) expect(await addOwn({ [`p_${name}`]: value })).toEqual({ code: "22023" });
    expect(await stored()).toHaveLength(0);
  });

  it.each(["title", "description"])("refuses a missing %s in both places", async (name) => {
    expect(wrong({ [name]: " \n" })).toEqual([name]);
    expect(await addOwn({ [`p_${name}`]: null })).toEqual({ code: "22023" });
    expect(await stored()).toHaveLength(0);
  });

  it.each([
    "jobs.example.test/1", "http://jobs.example.test/1", "javascript:alert(1)//https://jobs.example.test/", "data:text/html,x",
    "https://john@jobs.example.test/1", "https://jobs.example.test@evil.example/1", "https://127.0.0.1/", "https://0x7f.1/",
    "https://[::1]/", "https://localhost/1",
  ])("refuses the unsafe address %s in both places", async (unsafe) => {
    expect(wrong({ url: unsafe })).toEqual(["url"]);
    expect(await addOwn({ p_url: unsafe })).toEqual({ code: "22023" });
    expect(await stored()).toHaveLength(0);
  });
});

describe("a later search", () => {
  const start = async () => {
    await user.client.rpc("save_search_criteria", { p_roles: ["Frontend Developer"] });
    const { data } = await user.client.rpc("start_search", { p_trigger: "manual" });
    return data as { search_id: string; decisions: { title: string; company: string | null; decision: string; reason: string | null }[] };
  };
  const found = async (change: object = {}) => {
    const { search_id } = await start();
    return answer(await user.client.rpc("add_vacancy", {
      p_search_id: search_id, p_title: "Developer", p_description: "Fictional.", p_company: "Example Corp", p_url: "https://jobs.example.test/new", ...change,
    }));
  };

  it("receives the newest decision first, and nothing of another user", async () => {
    await addVacancy(admin, other, { title: "Foreign", decision: "declined", reason: "Secret" });
    await addVacancy(admin, user, { title: "Undecided" });
    await addVacancy(admin, user, { title: "Bets", company: "Example Bets", decision: "declined", reason: "Gambling.", decidedAt: ago(2 * hour) });
    await addVacancy(admin, user, { title: "Sent", decision: "applied", decidedAt: ago(hour) });
    await addVacancy(admin, user, { title: "Maybe", decision: "later", decidedAt: ago(3 * hour) });
    expect((await start()).decisions).toEqual([
      { title: "Sent", company: null, decision: "applied", reason: null },
      { title: "Bets", company: "Example Bets", decision: "declined", reason: "Gambling." },
      { title: "Maybe", company: null, decision: "later", reason: null },
    ]);
  });

  it("receives no decisions when there are none", async () => {
    await addVacancy(admin, user, { title: "Undecided" });
    expect(await start()).toMatchObject({ result: "started", decisions: [] });
  });

  it("receives at most 20, and none older than 60 days", async () => {
    await admin`
      insert into public.vacancies (user_id, title, description, decision, decided_at)
      select ${user.id}, 'Decision ' || n, '', 'applied', now() - make_interval(hours => n) from generate_series(1, 21) as n`;
    expect((await start()).decisions.map(({ title }) => title)).toEqual(Array.from({ length: 20 }, (_, index) => `Decision ${index + 1}`));
    await admin`delete from public.vacancies where user_id = ${user.id}`;
    await addVacancy(admin, user, { title: "Inside", decision: "applied", decidedAt: ago(60 * day - hour) });
    await addVacancy(admin, user, { title: "Outside", decision: "applied", decidedAt: ago(60 * day + hour) });
    expect((await start()).decisions.map(({ title }) => title)).toEqual(["Inside"]);
  });

  it("does not add again what was declined 90 days ago, unlike other old vacancies", async () => {
    const id = await addVacancy(admin, user, { title: "Developer", company: "Example Corp", decision: "declined" });
    await admin`update public.vacancies set created_at = now() - interval '90 days', decided_at = now() - interval '90 days' where id = ${id}`;
    expect(await found()).toEqual({ result: "already_known" });
    expect(await addOwn({ p_company: "Example Corp" })).toEqual({ result: "already_known", vacancy_id: id });
    for (const decision of ["applied", "later", undefined]) {
      await decide(id, decision);
      expect(await found()).toMatchObject({ result: "added" });
      await admin`delete from public.vacancies where user_id = ${user.id} and id <> ${id}`;
      await admin`delete from public.searches where user_id = ${user.id}`;
    }
  });

  it("knows a declined vacancy without a company by its address only", async () => {
    await addVacancy(admin, user, { title: "Developer", url: "https://jobs.example.test/old", decision: "declined" });
    await admin`update public.vacancies set created_at = now() - interval '90 days' where user_id = ${user.id}`;
    expect(await found({ p_company: undefined, p_url: "https://jobs.example.test/old?utm_source=x" })).toEqual({ result: "already_known" });
    expect(await found({ p_company: undefined })).toMatchObject({ result: "added" });
  });
});

describe("a connected application", () => {
  let application: string;
  let accessToken: string;
  let renewed: string;
  beforeAll(async () => {
    application = await registerClient(admin, "Test application");
    const tokens = await connectApplication(user.client, application);
    accessToken = tokens.accessToken;
    renewed = (await refresh(application, tokens.refreshToken)).body.access_token;
    expect(renewed).toEqual(expect.any(String));
    expect(renewed).not.toBe(accessToken);
  });
  afterAll(() => removeClient(admin, application));

  it("cannot decide, add as the user or ask for an analysis, also with a renewed token", async () => {
    const open = await addVacancy(admin, user, analyzed);
    const declined = await addVacancy(admin, user, { title: "Declined", decision: "declined", reason: "Travel" });
    const before = await stored();
    const attempts: [string, string, object][] = [
      ["POST", "rpc/decide_vacancy", { p_id: open, p_decision: "applied" }],
      ["POST", "rpc/decide_vacancy", { p_id: open, p_decision: "declined", p_reason: "Invented" }],
      ["POST", "rpc/decide_vacancy", { p_id: declined }],
      // The refusal comes before the check of the contents.
      ["POST", "rpc/decide_vacancy", { p_id: randomUUID(), p_decision: "invented" }],
      ["POST", "rpc/request_analysis", { p_id: open }],
      ["POST", "rpc/add_own_vacancy", { p_title: "Invented", p_description: "Invented" }],
      ["POST", "rpc/find_known_vacancy", { p_title: "Declined", p_company: "", p_url: "" }],
      ["POST", "vacancies", { user_id: user.id, title: "Invented", description: "", source: "user" }],
      ["PATCH", `vacancies?id=eq.${open}`, { decision: "applied", decided_at: new Date() }],
      ["PATCH", `vacancies?id=eq.${open}`, { status: "queued" }],
    ];
    for (const token of [accessToken, renewed]) {
      for (const [method, path, body] of attempts) {
        const response = await fetch(`${url}/rest/v1/${path}`, {
          method,
          headers: { apikey: publishableKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        expect({ status: response.status, body: await response.json() }, `${method} ${path}`).toMatchObject({ status: 403, body: { code: "42501" } });
      }
    }
    expect(await stored()).toEqual(before);
    // The website still can.
    expect(await decide(open, "applied")).toEqual({ result: "saved" });
  });

  it("still saves the new analysis that the user asked for", async () => {
    const id = await addVacancy(admin, user, analyzed);
    await request(id);
    const call = async (name: string, body: object) =>
      (await fetch(`${url}/rest/v1/rpc/${name}`, {
        method: "POST",
        headers: { apikey: publishableKey, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })).json();
    const { run_id } = await call("claim_vacancies", { p_limit: 1, p_trigger: "manual" });
    const result = { p_run_id: run_id, p_vacancy_id: id, p_recommendation: "skip", p_matches: [], p_gaps: ["New gap"], p_uncertainties: [] };
    expect(await call("save_analysis", result)).toEqual({ result: "saved" });
    expect(single(await analyses(id))).toMatchObject({ run_id, recommendation: "skip" });
    // Only a claimed vacancy can get a new analysis, so an application cannot replace others.
    const untouched = await addVacancy(admin, user, analyzed);
    expect(await call("save_analysis", { ...result, p_vacancy_id: untouched })).toEqual({ result: "not_claimed" });
    expect(single(await analyses(untouched))).toMatchObject({ gaps: ["Old gap"] });
  });
});

it("does not let signed-out visitors call the functions, or users the helper", async () => {
  const visitor = connect();
  const some = randomUUID();
  const known = { p_title: "Developer", p_company: "Example Corp", p_url: "https://jobs.example.test/1" };
  const results = await Promise.all([
    visitor.rpc("decide_vacancy", { p_id: some, p_decision: "applied" }),
    visitor.rpc("request_analysis", { p_id: some }),
    visitor.rpc("add_own_vacancy", { p_title: "Developer", p_description: "Fictional." }),
    visitor.rpc("find_known_vacancy", known),
    user.client.rpc("find_known_vacancy", known),
  ]);
  expect(results.map((result) => result.error?.code)).toEqual(Array(5).fill("42501"));
});
