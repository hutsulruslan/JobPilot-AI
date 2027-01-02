import AxeBuilder from "@axe-core/playwright";
import { test as plainTest, type Page } from "@playwright/test";
import {
  addProfileItem,
  addRun,
  addSearch,
  addVacancy,
  breakSaving,
  connectAsAdmin,
  createUser,
  deleteUser,
  single,
  type TestUser,
} from "../support/local";
import { expect, test } from "./fixtures";
import { open, sizes } from "./pages";

const admin = connectAsAdmin();
let user: TestUser;

// Hooks belong to the file, so they also run for plainTest.
test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

const add = (fields: Parameters<typeof addVacancy>[2]) => addVacancy(admin, user, fields);
const stored = async (id: string) =>
  single(await admin`select decision, decision_reason, status, attempts from public.vacancies where id = ${id}`);
const undecided = { decision: null, decision_reason: null };

const list = (page: Page) => page.getByRole("navigation", { name: "Vacancies" });
const group = (page: Page, name: string) => list(page).getByRole("region", { name, exact: true });
const article = (page: Page) => page.getByRole("article");
const card = (page: Page) => page.getByRole("region", { name: "Your decision" });
const choice = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
const pressed = (page: Page) => card(page).locator("[aria-pressed=true]");
const button = (page: Page, name: string) => page.getByRole("main").getByRole("button", { name, exact: true });
const toast = (page: Page, text: string) => page.getByRole("status").filter({ hasText: text });
/** Next.js has an alert of its own, for the name of a new page. */
const alert = (page: Page) => page.getByRole("main").getByRole("alert").filter({ hasText: /./ });
const isOpen = (page: Page, name: string) => group(page, name).locator("details").evaluate((element: HTMLDetailsElement) => element.open);

const analysis = (recommendation: "apply" | "consider" | "skip", gaps: string[] = []) => ({ analysis: { recommendation, gaps } });

/** Presses Tab until the element has the focus, which must be visible. */
async function tabTo(page: Page, target: ReturnType<Page["locator"]>) {
  for (let presses = 0; presses < 40; presses++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((element) => element === document.activeElement)) {
      await expect(target).toHaveCSS("outline-style", "solid");
      return expect(target).toBeInViewport();
    }
  }
  throw new Error(`Tab never reached ${target}`);
}

test.describe("the decision", () => {
  test("each one is stored with its date, and the recommendation stays", async ({ page }) => {
    const id = await add({ title: "Embedded Engineer", ...analysis("skip") });
    await open(page, user, `/vacancies/${id}`);
    await expect(card(page)).toContainText("JobPilot sends nothing to the employer.");
    await expect(pressed(page)).toHaveCount(0);
    for (const [name, decision, says] of [
      ["I applied", "applied", "You marked this as applied, today."],
      ["Later", "later", "You put this off, today."],
      ["Not for me", "declined", "You marked this as not for you, today. Searches will not add it again."],
    ] as const) {
      await choice(page, name).click();
      await expect(pressed(page)).toHaveText(name);
      await expect(card(page)).toContainText(says);
      await expect(toast(page, `Saved: ${name}`)).toBeVisible();
      await expect(choice(page, name)).toBeFocused();
      await expect(article(page).getByText("Skip", { exact: true })).toBeVisible();
      await expect(page).toHaveURL(`/vacancies/${id}`);
      expect(await stored(id)).toMatchObject({ decision, decision_reason: null });
    }
    // The current one again changes nothing.
    await choice(page, "Not for me").click();
    await page.reload();
    await expect(pressed(page)).toHaveText("Not for me");
  });

  test("taken back, the vacancy needs a decision again and the reason is gone", async ({ page }) => {
    const id = await add({ title: "Developer", decision: "declined", reason: "Too much travel.", ...analysis("apply") });
    await open(page, user, `/vacancies/${id}`);
    await expect(card(page)).toContainText("Too much travel.");
    await choice(page, "Take back").click();
    await expect(toast(page, "Decision taken back")).toBeVisible();
    await expect(pressed(page)).toHaveCount(0);
    await expect(choice(page, "I applied")).toBeFocused();
    await expect(card(page)).not.toContainText("Too much travel.");
    await expect(group(page, "Apply").getByRole("link", { name: "Developer" })).toBeVisible();
    await expect(group(page, "Not for me")).toHaveCount(0);
    expect(await stored(id)).toMatchObject(undecided);
  });

  test("a reason can be added, changed and removed, and is shown as text", async ({ page }) => {
    const id = await add({ title: "Developer" });
    await open(page, user, `/vacancies/${id}`);
    await choice(page, "Not for me").click();
    const field = page.getByLabel("Why not? (optional)");
    await expect(field).toHaveAccessibleDescription("Your Claude reads this in the next search. At most 300 characters.");
    // Without a reason, the decision is stored already.
    expect(await stored(id)).toMatchObject({ decision: "declined", decision_reason: null });

    const reason = `<b>Travel</b>\n<img src="/none" onerror="window.injected = 1">`;
    await field.fill(`  ${reason} `);
    await button(page, "Save the reason").click();
    await expect(toast(page, "Reason saved")).toBeVisible();
    await expect(card(page).getByText(reason)).toBeVisible();
    await expect(choice(page, "Not for me")).toBeFocused();
    expect(await stored(id)).toMatchObject({ decision: "declined", decision_reason: reason });
    expect(await page.evaluate("window.injected")).toBeUndefined();

    await button(page, "Edit the reason").click();
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(reason);
    await field.fill("Not saved");
    await button(page, "Cancel").click();
    await expect(card(page).getByText(reason)).toBeVisible();

    await button(page, "Edit the reason").click();
    await field.fill("");
    await button(page, "Save the reason").click();
    await expect(field).toHaveValue("");
    await expect.poll(() => stored(id)).toMatchObject({ decision: "declined", decision_reason: null });
  });

  test("a reason that is too long is not stored, and the message stands at the field", async ({ page }) => {
    const id = await add({ title: "Developer", decision: "declined" });
    await open(page, user, `/vacancies/${id}`);
    const field = page.getByLabel("Why not?");
    await field.fill("a".repeat(301));
    await button(page, "Save the reason").click();
    await expect(field).toHaveAccessibleDescription(/The reason can have at most 300 characters\./);
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(field).toBeFocused();
    await expect(field).toHaveValue("a".repeat(301));
    expect(await stored(id)).toMatchObject({ decision_reason: null });
    await field.fill("a".repeat(300));
    await button(page, "Save the reason").click();
    await expect(button(page, "Edit the reason")).toBeVisible();
    expect(await stored(id)).toMatchObject({ decision_reason: "a".repeat(300) });
  });

  test("a failed save says so, shows the previous state and reveals nothing", async ({ page }) => {
    const id = await add({ title: "Developer" });
    await open(page, user, `/vacancies/${id}`);
    let repair = await breakSaving(admin, user, "vacancies");
    try {
      await choice(page, "I applied").click();
      await expect(alert(page)).toHaveText("Your decision was not saved. Try again.");
      await expect(pressed(page)).toHaveCount(0);
      expect(await stored(id)).toMatchObject(undecided);
      await repair();
      await choice(page, "Not for me").click();
      await expect(pressed(page)).toHaveText("Not for me");
      await expect(alert(page)).toHaveCount(0);

      repair = await breakSaving(admin, user, "vacancies");
      await choice(page, "Later").click();
      await expect(alert(page)).toHaveText("Your decision was not saved. Try again. The previous one is still shown.");
      await expect(pressed(page)).toHaveText("Not for me");
      await page.getByLabel("Why not?").fill("Typed reason");
      await button(page, "Save the reason").click();
      await expect(alert(page)).toHaveCount(2);
      await expect(page.getByLabel("Why not?")).toHaveValue("Typed reason");
      await expect(page.locator("body")).not.toContainText(/division|22012|policy/i);
      expect(await stored(id)).toMatchObject({ decision: "declined", decision_reason: null });
    } finally {
      await repair();
    }
  });

  // Not the strict fixture: the browser itself reports the lost connection.
  plainTest("a lost connection or an ended session changes nothing", async ({ page, context }) => {
    const id = await add({ title: "Developer", decision: "later" });
    await open(page, user, `/vacancies/${id}`);
    await context.setOffline(true);
    await choice(page, "I applied").click();
    await expect(alert(page)).toContainText("JobPilot did not answer");
    await expect(pressed(page)).toHaveText("Later");
    await context.setOffline(false);
    await context.clearCookies();
    await choice(page, "I applied").click();
    await expect(alert(page)).toContainText("JobPilot did not answer");
    await expect(pressed(page)).toHaveText("Later");
    expect(await stored(id)).toMatchObject({ decision: "later" });
  });

  test("two tabs: the last one wins, and both show what is stored", async ({ page, context }) => {
    const id = await add({ title: "Developer" });
    await open(page, user, `/vacancies/${id}`);
    const second = await context.newPage();
    await second.goto(`/vacancies/${id}`);
    await choice(page, "I applied").click();
    await expect(pressed(page)).toHaveText("I applied");
    await choice(second, "Later").click();
    await expect(pressed(second)).toHaveText("Later");
    await choice(page, "Take back").click();
    await expect(pressed(page)).toHaveCount(0);
    await expect.poll(() => stored(id)).toMatchObject(undecided);
  });

  test("works with the keyboard alone", async ({ page }) => {
    const id = await add({ title: "Developer" });
    await open(page, user, `/vacancies/${id}`);
    await tabTo(page, choice(page, "Not for me"));
    await page.keyboard.press("Enter");
    await expect(pressed(page)).toHaveText("Not for me");
    await tabTo(page, page.getByLabel("Why not?"));
    await page.keyboard.type("Travel");
    await tabTo(page, button(page, "Save the reason"));
    await page.keyboard.press("Enter");
    await expect(card(page).getByText("Travel", { exact: true })).toBeVisible();
    await tabTo(page, choice(page, "Take back"));
    await page.keyboard.press("Space");
    await expect(pressed(page)).toHaveCount(0);
    // The focus is not lost with the button.
    await expect(choice(page, "I applied")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(pressed(page)).toHaveText("I applied");
    await expect.poll(() => stored(id)).toMatchObject({ decision: "applied" });
  });
});

test.describe("the list by decisions", () => {
  async function addAll() {
    return {
      later: await add({ title: "Later one", decision: "later", decidedAt: new Date(Date.now() - 86_400_000), ...analysis("consider") }),
      applied: await add({ title: "Applied one", decision: "applied", ...analysis("apply") }),
      declined: await add({ title: "Declined one", decision: "declined" }),
      declinedToo: await add({ title: "Declined two", decision: "declined", ...analysis("apply") }),
      skip: await add({ title: "Skipped one", ...analysis("skip") }),
      queued: await add({ title: "Waiting one" }),
      second: await add({ title: "Second one", ...analysis("apply", ["Vue"]) }),
      first: await add({ title: "First one", ...analysis("apply") }),
    };
  }

  test("what needs a decision comes first, and the last two groups are closed with their number", async ({ page }) => {
    await addAll();
    await open(page, user, "/");
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveText(["Apply", "Skip", "Not analyzed", "Later", "Applied", "Not for me"]);
    await expect(group(page, "Later").getByRole("link")).toHaveText(["Later oneCompany not named, added todayClaude: Consider. None supported, no gaps. Marked yesterday"]);
    await expect(group(page, "Applied").getByRole("link")).toHaveCount(0);
    await expect(group(page, "Applied").locator("summary")).toHaveText("Applied1 in this group");
    await expect(group(page, "Not for me").locator("summary")).toHaveText("Not for me2 in this group");
    await group(page, "Not for me").locator("summary").click();
    await expect(group(page, "Not for me").getByRole("link")).toHaveText([
      "Declined twoCompany not named, added todayClaude: Apply. None supported, no gaps. Marked today",
      "Declined oneCompany not named, added todayNot analyzed. Marked today",
    ]);
  });

  test("a decision on the home page moves the vacancy, and its page stays open", async ({ page }) => {
    const ids = await addAll();
    await open(page, user, "/");
    await expect(article(page).getByRole("heading", { name: "First one" })).toBeVisible();
    await choice(page, "Not for me").click();
    await expect(page).toHaveURL(`/vacancies/${ids.first}`);
    await expect(article(page).getByRole("heading", { name: "First one" })).toBeVisible();
    await expect(toast(page, "Saved: Not for me")).toBeVisible();
    await expect(choice(page, "Not for me")).toBeFocused();
    await expect(group(page, "Apply").getByRole("link")).toHaveCount(1);
    await expect(group(page, "Not for me").locator("[aria-current=page]")).toContainText("First one");

    // The next one is now the first. Back leads to it.
    await page.goto("/");
    await expect(article(page).getByRole("heading", { name: "Second one" })).toBeVisible();
    expect(await isOpen(page, "Not for me")).toBe(false);
  });

  test("a decision on a page moves the vacancy without loading the page again", async ({ page }) => {
    const ids = await addAll();
    await open(page, user, `/vacancies/${ids.queued}`);
    await page.evaluate("window.same = true");
    await choice(page, "I applied").click();
    await expect(group(page, "Applied").getByRole("link")).toHaveCount(2);
    await expect(group(page, "Applied").locator("[aria-current=page]")).toContainText("Waiting one");
    await expect(group(page, "Not analyzed")).toHaveCount(0);
    await choice(page, "Later").click();
    await expect(group(page, "Later").locator("[aria-current=page]")).toContainText("Waiting one");
    await expect.poll(() => isOpen(page, "Applied")).toBe(false);
    expect(await page.evaluate("window.same")).toBe(true);
  });

  test("the address of a vacancy in a closed group opens the group and marks it", async ({ page }) => {
    const ids = await addAll();
    await open(page, user, `/vacancies/${ids.applied.toUpperCase()}`);
    await expect(group(page, "Applied").locator("[aria-current=page]")).toContainText("Applied one");
    expect(await isOpen(page, "Not for me")).toBe(false);

    // The user may close it. A vacancy that moves into a group opens it again, also one that was closed by hand.
    await list(page).getByRole("link", { name: "Second one" }).click();
    await expect(article(page).getByRole("heading", { name: "Second one" })).toBeVisible();
    for (const expected of [true, false]) {
      await group(page, "Applied").locator("summary").click();
      await expect.poll(() => isOpen(page, "Applied")).toBe(expected);
    }
    await choice(page, "I applied").click();
    await expect(group(page, "Applied").locator("[aria-current=page]")).toContainText("Second one");
    expect(await isOpen(page, "Applied")).toBe(true);

    // The user may close it. Another vacancy of the group opens it again, and what was opened by hand stays open.
    await group(page, "Applied").locator("summary").click();
    await expect.poll(() => isOpen(page, "Applied")).toBe(false);
    await group(page, "Not for me").locator("summary").click();
    await group(page, "Not for me").getByRole("link", { name: "Declined one" }).click();
    await expect(article(page).getByRole("heading", { name: "Declined one" })).toBeVisible();
    await list(page).getByRole("link", { name: "First one" }).click();
    await expect(article(page).getByRole("heading", { name: "First one" })).toBeVisible();
    expect(await isOpen(page, "Not for me")).toBe(true);
    await page.goto(`/vacancies/${ids.later}`);
    expect(await isOpen(page, "Applied")).toBe(false);
  });

  test("works with the keyboard", async ({ page }) => {
    await addAll();
    await open(page, user, "/");
    await tabTo(page, group(page, "Applied").locator("summary"));
    await page.keyboard.press("Enter");
    await tabTo(page, group(page, "Applied").getByRole("link"));
    await page.keyboard.press("Enter");
    await expect(article(page).getByRole("heading", { name: "Applied one" })).toBeVisible();
  });

  test("says that nothing needs a decision, and still offers the other groups", async ({ page }) => {
    await add({ title: "Applied one", decision: "applied" });
    await add({ title: "Declined one", decision: "declined" });
    await open(page, user, "/");
    await expect(list(page)).toContainText("Nothing needs a decision New vacancies appear after the next search.");
    await expect(list(page).getByRole("heading", { level: 3 })).toHaveText(["Applied", "Not for me"]);
    // The home page shows the first one, so its group is open.
    await expect(article(page).getByRole("heading", { name: "Applied one" })).toBeVisible();
    await expect(group(page, "Applied").locator("[aria-current=page]")).toHaveCount(1);
    await expect(group(page, "Not for me").getByRole("link")).toHaveCount(0);
  });
});

test.describe("adding a vacancy", () => {
  const save = (page: Page) => button(page, "Add the vacancy").click();
  const all = () => admin`select title, company, location, pay, url, description, source, status from public.vacancies where user_id = ${user.id} order by created_at`;

  test("the first one is stored, opened and waits for an analysis, and nobody opens its address", async ({ page }) => {
    await open(page, user, "/");
    await expect(list(page)).toContainText("No vacancies yet. JobPilot shows vacancies here when your Claude finds them.");
    await list(page).getByRole("link", { name: "Add a vacancy" }).click();
    await expect(page).toHaveURL("/vacancies/new");
    await expect(page).toHaveTitle("Add a vacancy, JobPilot AI");

    const requests: string[] = [];
    page.on("request", (request) => requests.push(new URL(request.url()).host));
    await page.getByLabel("Title").fill(" Frontend Developer ");
    await page.getByLabel("Text of the vacancy").fill("We build a travel app.\n\n<b>You know</b> React.");
    await page.getByLabel("Company").fill("Demo Travel");
    await page.getByLabel("Place").fill("Remote, Ukraine");
    await page.getByLabel("Address").fill("HTTPS://jobs.example.test/21");
    await save(page);
    await expect(page).toHaveURL(/\/vacancies\/[\da-f-]{36}$/);
    await expect(toast(page, "Vacancy added")).toBeVisible();
    await expect(article(page).getByRole("heading", { name: "Frontend Developer" })).toBeVisible();
    await expect(article(page)).toContainText("Demo Travel. Added by you today");
    await expect(article(page)).toContainText("You added this text.");
    await expect(article(page)).not.toContainText("copied");
    await expect(article(page)).toContainText("This vacancy waits for a run.");
    await expect(article(page).getByRole("link", { name: "Open the vacancy at jobs.example.test" })).toHaveCount(2);
    await expect(group(page, "Not analyzed").locator("[aria-current=page]")).toContainText("Frontend Developer");
    expect(new Set(requests)).toEqual(new Set(["localhost:3100"]));
    expect(await all()).toEqual([{
      title: "Frontend Developer", company: "Demo Travel", location: "Remote, Ukraine", pay: null, url: "https://jobs.example.test/21",
      description: "We build a travel app.\n\n<b>You know</b> React.", source: "user", status: "queued",
    }]);
    const { data } = await user.client.rpc("claim_vacancies", { p_limit: 5, p_trigger: "manual" });
    expect(data).toMatchObject({ vacancies: [{ title: "Frontend Developer" }] });
  });

  test("without an address, the page names no source", async ({ page }) => {
    await open(page, user, "/vacancies/new");
    await page.getByLabel("Title").fill("Developer");
    await page.getByLabel("Text of the vacancy").fill("Fictional.");
    await save(page);
    await expect(article(page)).toContainText("You added this text.");
    await expect(article(page)).toContainText("Company not named. Added by you today");
    await expect(article(page).getByRole("link")).toHaveCount(0);
    // The short button of the list leads to the form again.
    await list(page).getByRole("link", { name: "Add a vacancy" }).click();
    await expect(page.getByLabel("Title")).toHaveValue("");
  });

  for (const { name, label, value, message } of [
    { name: "no title", label: "Title", value: " ", message: "Enter the title." },
    { name: "a long title", label: "Title", value: "a".repeat(201), message: "The title can have at most 200 characters." },
    { name: "no text", label: "Text of the vacancy", value: " \n", message: "Paste the text of the vacancy." },
    { name: "a long text", label: "Text of the vacancy", value: "a".repeat(30_001), message: "The text can have at most 30000 characters." },
    { name: "a long company", label: "Company", value: "a".repeat(201), message: "The company can have at most 200 characters." },
    { name: "a long place", label: "Place", value: "a".repeat(201), message: "The place can have at most 200 characters." },
    { name: "a long pay", label: "Pay", value: "a".repeat(201), message: "The pay can have at most 200 characters." },
    { name: "an http address", label: "Address", value: "http://jobs.example.test/20", message: "Enter an address that starts with https://." },
    { name: "a script", label: "Address", value: "javascript:alert(1)", message: "Enter an address that starts with https://." },
    { name: "a password in the address", label: "Address", value: "https://john:secret@jobs.example.test/", message: "The address must not contain a user name or password." },
    { name: "a local address", label: "Address", value: "https://127.0.0.1/", message: "The address must name a public website." },
    { name: "a long address", label: "Address", value: `https://jobs.example.test/${"a".repeat(2000)}`, message: "The address can have at most 2000 characters." },
  ]) {
    test(`${name}: the message stands at the field and the input stays`, async ({ page }) => {
      await open(page, user, "/vacancies/new");
      await page.getByLabel("Title").fill("Typed title");
      await page.getByLabel("Text of the vacancy").fill("Typed text");
      await page.getByLabel(label).fill(value);
      await save(page);
      await expect(page.locator("[aria-invalid=true]")).toHaveCount(1);
      await expect(page.getByLabel(label)).toBeFocused();
      await expect(page.getByLabel(label)).toHaveAccessibleDescription(new RegExp(message.replaceAll(".", "\\.")));
      await expect(page.getByLabel(label)).toHaveValue(value);
      if (label !== "Title") await expect(page.getByLabel("Title")).toHaveValue("Typed title");
      expect(await all()).toEqual([]);
    });
  }

  test("a known vacancy is not stored again, and the page links it", async ({ page }) => {
    const markup = `<img src="/none" onerror="window.injected = 1">`;
    const id = await add({ title: `React ${markup}`, company: "Acme Inc", decision: "declined" });
    await add({ title: "Other", url: "https://jobs.example.test/1" });
    await open(page, user, "/vacancies/new");
    await page.getByLabel("Title").fill(`react ${markup}`);
    await page.getByLabel("Text of the vacancy").fill("Typed text");
    await page.getByLabel("Address").fill("https://jobs.example.test/1?utm_source=mail");
    await save(page);
    await expect(alert(page)).toContainText("You already have this vacancy Nothing was added.");
    // Without a company there is only the title.
    await expect(alert(page).getByRole("link")).toHaveText("Open Other");

    await page.getByLabel("Address").fill("");
    await page.getByLabel("Company").fill("ACME inc");
    await save(page);
    await expect(alert(page).getByRole("link")).toHaveText(`Open React ${markup}, Acme Inc`);
    await expect(page.getByLabel("Text of the vacancy")).toHaveValue("Typed text");
    expect(await page.evaluate("window.injected")).toBeUndefined();
    expect(await all()).toHaveLength(2);
    await alert(page).getByRole("link").click();
    await expect(page).toHaveURL(`/vacancies/${id}`);
    await expect(group(page, "Not for me").locator("[aria-current=page]")).toContainText("Acme Inc");
  });

  test("a failed save and the limit keep everything typed", async ({ page }) => {
    await open(page, user, "/vacancies/new");
    await page.getByLabel("Title").fill("Typed title");
    await page.getByLabel("Text of the vacancy").fill("Typed text");
    const repair = await breakSaving(admin, user, "vacancies");
    try {
      await save(page);
      await expect(alert(page)).toHaveText("The vacancy was not saved Everything you typed is still here. Try again.");
      await expect(page.locator("body")).not.toContainText(/division|22012|policy/i);
    } finally {
      await repair();
    }
    await admin`
      insert into public.vacancies (user_id, title, description, source)
      select ${user.id}, 'Own ' || n, '', 'user' from generate_series(1, 50) as n`;
    await save(page);
    await expect(alert(page)).toContainText("You can add at most 50 vacancies within 24 hours.");
    await expect(page.getByLabel("Title")).toHaveValue("Typed title");
    await expect(page.getByLabel("Text of the vacancy")).toHaveValue("Typed text");
    expect(await all()).toHaveLength(50);
  });

  // Not the strict fixture: the browser itself reports the lost connection.
  plainTest("a lost connection keeps everything typed", async ({ page, context }) => {
    await open(page, user, "/vacancies/new");
    await page.getByLabel("Title").fill("Typed title");
    await page.getByLabel("Text of the vacancy").fill("Typed text");
    await context.setOffline(true);
    await save(page);
    await expect(alert(page)).toContainText("The vacancy may not be saved JobPilot did not answer");
    await expect(page.getByLabel("Title")).toHaveValue("Typed title");
    await context.setOffline(false);
    await save(page);
    await expect(article(page).getByRole("heading", { name: "Typed title" })).toBeVisible();
  });
});

test.describe("a new analysis", () => {
  const ask = (page: Page) => button(page, "Ask for a new analysis");
  const analyzed = { title: "Developer", ...analysis("apply", ["Old gap"]) };
  const inOneHour = () => new Date(Date.now() + 3_600_000);

  test("is planned, the old one stays, and the new one replaces it", async ({ page }) => {
    const id = await add({ ...analyzed, attempts: 2 });
    await open(page, user, `/vacancies/${id}`);
    await ask(page).click();
    await expect(toast(page, "New analysis planned")).toBeVisible();
    await expect(article(page)).toContainText("A new analysis is planned Claude does it in the next run. Until then you see the previous one.");
    await expect(ask(page)).toHaveCount(0);
    await expect(article(page).getByRole("heading", { name: "Your decision" })).toBeFocused();
    await expect(article(page).getByText("Old gap").first()).toBeVisible();
    await expect(group(page, "Apply").getByRole("link")).toContainText("1 gap. New analysis planned");
    expect(await stored(id)).toMatchObject({ status: "queued", attempts: 0 });

    const { data } = await user.client.rpc("claim_vacancies", { p_limit: 1, p_trigger: "manual" });
    await page.reload();
    await expect(article(page)).toContainText("Claude is analyzing it again The new analysis replaces this one when Claude saves it.");
    await expect(ask(page)).toHaveCount(0);
    await expect(article(page).getByText("Old gap").first()).toBeVisible();

    const { run_id } = data as { run_id: string };
    await user.client.rpc("save_analysis", {
      p_run_id: run_id, p_vacancy_id: id, p_recommendation: "skip", p_matches: [], p_gaps: ["New gap"], p_uncertainties: [],
    });
    await page.reload();
    await expect(article(page).getByText("New gap").first()).toBeVisible();
    await expect(article(page).getByText("Old gap")).toHaveCount(0);
    await expect(article(page).getByText("Skip", { exact: true })).toBeVisible();
    await expect(ask(page)).toBeVisible();
  });

  test("that stopped or failed says so, and the old one stays", async ({ page }) => {
    const runId = await addRun(admin, user, { status: "running", claimed: 1 });
    const stalled = await add({ ...analyzed, status: "analyzing", claim: { runId, expiresAt: new Date(Date.now() - 60_000) }, attempts: 1 });
    const failed = await add({ ...analyzed, status: "failed", refusedSaves: 3 });
    await open(page, user, `/vacancies/${stalled}`);
    await expect(article(page)).toContainText("The run stopped before it saved the new analysis");
    await expect(ask(page)).toHaveCount(0);
    await page.goto(`/vacancies/${failed}`);
    await expect(article(page)).toContainText("The new analysis failed You see the previous one. You can ask again.");
    await expect(article(page).getByText("Old gap").first()).toBeVisible();
    await ask(page).click();
    await expect(article(page)).toContainText("A new analysis is planned");
  });

  test("can be asked for when there never was one", async ({ page }) => {
    const id = await add({ title: "Developer", status: "failed", attempts: 3 });
    await open(page, user, `/vacancies/${id}`);
    await expect(article(page)).toContainText("You can still decide, or ask for another try.");
    await ask(page).click();
    await expect(article(page)).toContainText("This vacancy waits for a run.");
    await expect(ask(page)).toHaveCount(0);
  });

  test("is not offered while the vacancy waits or is analyzed, or after a final decision", async ({ page }) => {
    const runId = await addRun(admin, user, { status: "running", claimed: 1 });
    await open(page, user, "/");
    for (const [fields, offered, says] of [
      [{ title: "Developer" }, false, "This vacancy waits for a run."],
      [{ title: "Developer", status: "analyzing", claim: { runId, expiresAt: inOneHour() } }, false, "Claude is working on it"],
      [{ ...analyzed, decision: "applied" }, false, "You marked this as applied"],
      [{ ...analyzed, decision: "declined" }, false, "You marked this as not for you"],
      [{ ...analyzed, decision: "later" }, true, "You put this off"],
      [{ title: "Developer", status: "failed", attempts: 3, decision: "declined" }, false, "No run takes this vacancy again."],
      [{ title: "Developer", decision: "applied" }, false, "Claude does not spend time on vacancies that you have decided."],
      [{ ...analyzed, status: "queued", decision: "applied" }, false, "No new analysis for now"],
    ] as const) {
      await page.goto(`/vacancies/${await add(fields)}`);
      await expect(article(page)).toContainText(says);
      await expect(ask(page)).toHaveCount(offered ? 1 : 0);
    }
  });

  test("an old page does not claim that one is planned", async ({ page }) => {
    const id = await add(analyzed);
    await open(page, user, `/vacancies/${id}`);
    // Meanwhile, in another tab.
    await user.client.rpc("decide_vacancy", { p_id: id, p_decision: "applied" });
    await ask(page).click();
    await expect(pressed(page)).toHaveText("I applied");
    await expect(ask(page)).toHaveCount(0);
    await expect(toast(page, "New analysis planned")).toHaveCount(0);
    expect(await stored(id)).toMatchObject({ status: "done" });
  });

  test("a failure stands at the button", async ({ page }) => {
    const id = await add(analyzed);
    await open(page, user, `/vacancies/${id}`);
    const repair = await breakSaving(admin, user, "vacancies");
    try {
      await ask(page).click();
      await expect(alert(page)).toContainText("No new analysis was planned, because JobPilot has a problem.");
      await expect(ask(page)).toBeVisible();
      expect(await stored(id)).toMatchObject({ status: "done" });
    } finally {
      await repair();
    }
  });
});

for (const colorScheme of ["dark", "light"] as const) {
  test(`axe finds nothing and nothing scrolls sideways, ${colorScheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    const long = "Довгеслово".repeat(20);
    const fact = await addProfileItem(admin, user, "TypeScript");
    const searchId = await addSearch(admin, user, { added: 1 });
    const matches = [{ requirement: "Types", explanation: "Daily use.", profile_item_ids: [fact] }];
    const url = `https://${"sub.".repeat(20)}example.test/`;
    const declined = await add({ title: long, company: long, url, searchId, decision: "declined", reason: "Слово".repeat(60), analysis: { recommendation: "apply", matches } });
    const planned = await add({ title: "Planned", status: "queued", decision: "later", analysis: { recommendation: "consider", matches } });
    const failed = await add({ title: "Failed", status: "failed", attempts: 3 });
    const check = async (state: string) => {
      for (const size of sizes) {
        await page.setViewportSize(size);
        expect((await new AxeBuilder({ page }).analyze()).violations, `${state} at ${size.width}`).toEqual([]);
        // Also inside elements that scroll by themselves, such as the list.
        const overflowing = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll("main, main div, main section, main form, main button")]
            .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 1)
            .map((element) => element.outerHTML.slice(0, 200)),
        );
        expect(overflowing, `${state} at ${size.width}`).toEqual([]);
      }
    };
    await open(page, user, `/vacancies/${declined}`);
    await check("declined");
    await button(page, "Edit the reason").click();
    await page.getByLabel("Why not?").fill("a".repeat(301));
    await button(page, "Save the reason").click();
    await expect(page.locator("[aria-invalid=true]")).toHaveCount(1);
    const repair = await breakSaving(admin, user, "vacancies");
    await choice(page, "I applied").click();
    await expect(alert(page)).toHaveCount(1);
    await repair();
    await check("messages");
    for (const id of [planned, failed]) {
      await page.goto(`/vacancies/${id}`);
      await check(id);
    }
    await page.goto("/");
    await admin`update public.vacancies set decision = 'applied', decided_at = now() where user_id = ${user.id} and decision is null`;
    await page.goto("/");
    await expect(list(page)).toContainText("Nothing needs a decision");
    await check("everything decided");

    await page.goto("/vacancies/new");
    await page.getByLabel("Address").fill("http://jobs.example.test/");
    await button(page, "Add the vacancy").click();
    await expect(page.locator("[aria-invalid=true]")).toHaveCount(3);
    await check("wrong fields");
    await page.getByLabel("Title").fill("Failed");
    await page.getByLabel("Text of the vacancy").fill("Fictional.");
    await page.getByLabel("Address").fill(url);
    await button(page, "Add the vacancy").click();
    await expect(alert(page)).toContainText("You already have this vacancy");
    await check("known vacancy");
  });
}
