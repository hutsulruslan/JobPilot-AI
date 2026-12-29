import type { TransactionSql } from "postgres";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addProfileItem,
  addVacancies,
  clearData,
  connect,
  connectAsAdmin,
  createUser,
  deleteUser,
  single,
  type TestUser,
} from "./support/local";

// The database functions behind get_pending_vacancies and save_analysis.
const janesItem = "b1000000-0000-4000-8000-000000000002";

type Claim = { run_id: string; vacancies: { id: string }[]; claimed_by_other_runs: number };

const admin = connectAsAdmin();
let user: TestUser;

beforeAll(async () => {
  user = await createUser(admin);
});

beforeEach(() => clearData(admin, user));

afterAll(async () => {
  await deleteUser(admin, user);
  await admin.end();
});

async function claim(limit = 5) {
  const { data, error } = await user.client.rpc("claim_vacancies", { p_limit: limit, p_trigger: "manual" });
  if (error) throw error;
  return data as Claim;
}

function analysis(runId: string, vacancyId: string, evidence: string[] = []) {
  const matches = evidence.length
    ? [{ requirement: "SQL", explanation: "Daily use.", profile_item_ids: evidence }]
    : [];
  return {
    p_run_id: runId,
    p_vacancy_id: vacancyId,
    p_recommendation: "skip",
    p_matches: matches,
    p_gaps: ["Embedded C"],
    p_uncertainties: [],
  };
}

async function save(...args: Parameters<typeof analysis>) {
  const { data, error } = await user.client.rpc("save_analysis", analysis(...args));
  if (error) throw error;
  return data;
}

async function run(id: string) {
  return single(await admin`select * from public.runs where id = ${id}`);
}

async function vacancy(id: string) {
  return single(await admin`select * from public.vacancies where id = ${id}`);
}

const expireClaims = () =>
  admin`update public.vacancies set claim_expires_at = now() - interval '1 second'
    where user_id = ${user.id} and status = 'analyzing'`;

const ids = (result: Claim) => result.vacancies.map((item) => item.id);

/** Lets a raw transaction act as the test user, to hold it open at a chosen moment. */
async function actAsUser(tx: TransactionSql) {
  await tx`select set_config('request.jwt.claims', ${JSON.stringify({ sub: user.id, role: "authenticated" })}, true)`;
  await tx`set local role authenticated`;
}

describe("claiming", () => {
  it("claims the oldest vacancies up to the limit", async () => {
    const queued = await addVacancies(admin, user, 6);
    const result = await claim();

    expect(ids(result)).toEqual(queued.slice(0, 5));
    expect(await run(result.run_id)).toMatchObject({ status: "running", claimed_count: 5 });
    expect(await vacancy(queued[5])).toMatchObject({ status: "queued", attempts: 0 });
  });

  it("holds a claim for 30 minutes", async () => {
    const [queued] = await addVacancies(admin, user, 1);
    const { run_id } = await claim();
    const { started_at } = await run(run_id);
    const { claim_expires_at } = await vacancy(queued);
    expect(claim_expires_at - started_at).toBe(30 * 60 * 1000);
  });

  it.each([0, 6])("refuses a limit of %i and claims nothing", async (limit) => {
    const [queued] = await addVacancies(admin, user, 1);
    await expect(claim(limit)).rejects.toMatchObject({ code: "22023" });
    expect((await vacancy(queued)).status).toBe("queued");
  });

  it("records a completed run when the queue is empty", async () => {
    const result = await claim();
    expect(result).toMatchObject({ vacancies: [], claimed_by_other_runs: 0 });
    expect(await run(result.run_id)).toMatchObject({ status: "completed", claimed_count: 0 });
  });

  it("gives overlapping runs different vacancies without waiting", async () => {
    const queued = await addVacancies(admin, user, 4);
    await admin.begin(async (tx) => {
      await actAsUser(tx);
      const { first } = single(await tx`select public.claim_vacancies(2, 'scheduled') as first`);
      // The first claim is not committed yet.
      const second = await claim();

      expect(ids(first as Claim)).toEqual(queued.slice(0, 2));
      expect(ids(second)).toEqual(queued.slice(2));
    });
  });

  it("says how many vacancies another run holds", async () => {
    await addVacancies(admin, user, 3);
    await claim();
    expect(await claim()).toMatchObject({ vacancies: [], claimed_by_other_runs: 3 });
  });

  it("returns expired vacancies to the queue and keeps saved results", async () => {
    const queued = await addVacancies(admin, user, 5);
    const first = await claim();
    await save(first.run_id, queued[0]);
    await save(first.run_id, queued[1]);
    const before = await admin`select * from public.analyses where user_id = ${user.id} order by id`;
    await expireClaims();
    const second = await claim();

    expect(ids(second)).toEqual(queued.slice(2));
    expect(await run(first.run_id)).toMatchObject({ status: "failed", analyzed_count: 2, failed_count: 3 });
    expect([...(await admin`select * from public.analyses where user_id = ${user.id} order by id`)]).toEqual([...before]);
  });

  it("gives up on a vacancy when its claim expires for the third time", async () => {
    const [queued] = await addVacancies(admin, user, 1);
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect(ids(await claim())).toEqual([queued]);
      await expireClaims();
    }
    expect(ids(await claim())).toEqual([]);
    expect(await vacancy(queued)).toMatchObject({ status: "failed", attempts: 3 });
  });
});

describe("saving", () => {
  it("stores the analysis and completes the run with its last vacancy", async () => {
    const item = await addProfileItem(admin, user, "SQL");
    const queued = await addVacancies(admin, user, 2);
    const { run_id } = await claim();

    expect(await save(run_id, queued[0], [item])).toEqual({ result: "saved" });
    expect(await run(run_id)).toMatchObject({ status: "running", analyzed_count: 1 });
    expect(await save(run_id, queued[1])).toEqual({ result: "saved" });
    expect(await run(run_id)).toMatchObject({ status: "completed", claimed_count: 2, analyzed_count: 2 });
    expect((await run(run_id)).finished_at).not.toBeNull();
    expect((await vacancy(queued[0])).status).toBe("done");
  });

  it("completes the run when its last two vacancies are saved in parallel", async () => {
    const queued = await addVacancies(admin, user, 2);
    const { run_id } = await claim();
    let second: Promise<unknown> | undefined;
    await admin.begin(async (tx) => {
      await actAsUser(tx);
      const { pid } = single(await tx`select pg_backend_pid() as pid`);
      await tx`select public.save_analysis(${run_id}, ${queued[0]}, 'skip', '[]', '[]', '[]')`;
      second = save(run_id, queued[1]);
      // Commit the first save only when the second one really waits for its lock.
      await vi.waitUntil(
        async () => (await admin`select 1 from pg_stat_activity where ${pid} = any (pg_blocking_pids(pid))`).length > 0,
        { timeout: 10_000 },
      );
    });
    expect(await second).toEqual({ result: "saved" });
    expect(await run(run_id)).toMatchObject({ status: "completed", analyzed_count: 2 });
  });

  it("refuses unknown, unconfirmed and foreign evidence and lists it", async () => {
    const good = await addProfileItem(admin, user, "SQL");
    const unconfirmed = await addProfileItem(admin, user, "GraphQL", false);
    const unknown = "c0000000-0000-4000-8000-000000000001";
    const [queued] = await addVacancies(admin, user, 1);
    const { run_id } = await claim();
    const result = (await save(run_id, queued, [good, unconfirmed, unknown, janesItem])) as { unusable_ids: string[] };

    expect(result).toMatchObject({ result: "invalid_evidence", tries_left: 2 });
    expect(new Set(result.unusable_ids)).toEqual(new Set([unconfirmed, unknown, janesItem]));
    expect((await vacancy(queued)).status).toBe("analyzing");
    expect(await admin`select id from public.analyses where user_id = ${user.id}`).toEqual([]);
    expect(await save(run_id, queued, [good])).toEqual({ result: "saved" });
  });

  it("marks the vacancy as failed on the third refusal", async () => {
    const queued = await addVacancies(admin, user, 2);
    const { run_id } = await claim();
    for (const tries_left of [2, 1, 0]) {
      expect(await save(run_id, queued[0], [janesItem])).toMatchObject({ result: "invalid_evidence", tries_left });
    }
    expect((await vacancy(queued[0])).status).toBe("failed");
    expect(await save(run_id, queued[0])).toEqual({ result: "not_claimed" });

    await save(run_id, queued[1]);
    expect(await run(run_id)).toMatchObject({ status: "completed", analyzed_count: 1, failed_count: 1 });
    expect(ids(await claim())).toEqual([]);
  });

  it("starts counting refusals again in a new run", async () => {
    const [queued] = await addVacancies(admin, user, 1);
    const first = await claim();
    await save(first.run_id, queued, [janesItem]);
    await expireClaims();
    const second = await claim();
    expect(await save(second.run_id, queued, [janesItem])).toMatchObject({ tries_left: 2 });
  });

  it("refuses a run that lost its claim and does not count it", async () => {
    const [queued] = await addVacancies(admin, user, 1);
    const first = await claim();
    await expireClaims();
    const second = await claim();

    expect(await save(first.run_id, queued)).toEqual({ result: "not_claimed" });
    const { data } = await user.client.rpc("refuse_analysis", { p_run_id: first.run_id, p_vacancy_id: queued });
    expect(data).toBeNull();
    expect((await vacancy(queued)).refused_saves).toBe(0);
    expect(await save(second.run_id, queued)).toEqual({ result: "saved" });
  });

  it("refuses a vacancy that has returned to the queue", async () => {
    const queued = await addVacancies(admin, user, 2);
    const first = await claim();
    await expireClaims();
    await claim(1);

    expect(await vacancy(queued[1])).toMatchObject({ status: "queued" });
    expect(await save(first.run_id, queued[1])).toEqual({ result: "not_claimed" });
  });

  it("accepts a late result while no other run has started", async () => {
    const [queued] = await addVacancies(admin, user, 1);
    const { run_id } = await claim();
    await expireClaims();
    expect(await save(run_id, queued)).toEqual({ result: "saved" });
  });

  it("can be repeated without a second analysis, a changed first one or a changed count", async () => {
    const item = await addProfileItem(admin, user, "SQL");
    const [queued] = await addVacancies(admin, user, 1);
    const { run_id } = await claim();
    await save(run_id, queued);
    const stored = () => admin`select * from public.analyses where user_id = ${user.id}`;
    const before = single(await stored());

    expect(await save(run_id, queued, [item])).toEqual({ result: "already_saved" });
    expect(single(await stored())).toEqual(before);
    expect(await run(run_id)).toMatchObject({ analyzed_count: 1 });
  });

  it("treats another user's run and vacancy as missing", async () => {
    const jane = { run: "b2000000-0000-4000-8000-000000000001", vacancy: "b3000000-0000-4000-8000-000000000001" };
    expect(await save(jane.run, jane.vacancy)).toEqual({ result: "not_claimed" });
  });
});

it("does not let signed-out visitors call the functions", async () => {
  const visitor = connect();
  const some = "c0000000-0000-4000-8000-000000000001";
  const results = await Promise.all([
    visitor.rpc("claim_vacancies", { p_limit: 1, p_trigger: "manual" }),
    visitor.rpc("refuse_analysis", { p_run_id: some, p_vacancy_id: some }),
    visitor.rpc("save_analysis", analysis(some, some)),
  ]);
  expect(results.map((result) => result.error?.code)).toEqual(["42501", "42501", "42501"]);
});
