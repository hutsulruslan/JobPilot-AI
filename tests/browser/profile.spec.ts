import AxeBuilder from "@axe-core/playwright";
import { test as plainTest, type Page } from "@playwright/test";
import { addProfileItem, breakReading, breakSaving, connectAsAdmin, createUser, deleteUser, password, single, type TestUser } from "../support/local";
import { expect, test } from "./fixtures";

const admin = connectAsAdmin();
const sizes = [{ width: 1280, height: 720 }, { width: 360, height: 740 }];
let user: TestUser;

// Hooks belong to the file, so they also run for plainTest.
test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

async function open(page: Page, address: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await page.goto(address);
}

const stored = (owner = user) => admin`
  select kind, title, details, started_on::text, ended_on::text, confirmed_at is not null as confirmed
  from public.profile_items where user_id = ${owner.id} order by created_at, title`;
const group = (page: Page, name: string) => page.getByRole("main").getByRole("region", { name, exact: true });
const save = (page: Page) => page.getByRole("button", { name: "Save" }).click();
/** Next.js has an alert of its own, for the name of a new page. */
const alert = (page: Page) => page.getByRole("main").getByRole("alert");

/** One fact of each kind, and one that is not confirmed. Returns their ids. */
async function addFacts() {
  await admin`
    insert into public.profile_items (user_id, kind, title, details, started_on, ended_on, confirmed_at) values
      (${user.id}, 'experience', 'Junior Developer at Sample Studio', '', '2021-06-01', '2023-01-31', '2025-12-01'),
      (${user.id}, 'experience', 'Developer at Example Corp', ${"Online store.\nNext.js."}, '2023-02-01', null, '2025-12-01'),
      (${user.id}, 'project', 'Recipe planner', '', null, null, '2025-12-01'),
      (${user.id}, 'skill', 'TypeScript', 'Daily use.', null, null, '2025-12-01'),
      (${user.id}, 'education', 'Example University', '', '2017-09-01', '2021-06-30', '2025-12-01'),
      (${user.id}, 'language', 'English', '', null, null, '2025-12-01'),
      (${user.id}, 'project', 'GraphQL server', ${"First line.\nSecond line."}, '2024-03-01', null, null)`;
  const rows = await admin`select id, title from public.profile_items where user_id = ${user.id}`;
  return (title: string) => single(rows.filter((row) => row.title === title)).id as string;
}

test.describe("the list", () => {
  test("shows the unconfirmed facts apart and the others by kind", async ({ page }) => {
    await addFacts();
    const stranger = await createUser(admin);
    await addProfileItem(admin, stranger, "Skill of a stranger");
    await open(page, "/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Profile" }).click();
    await expect(page).toHaveTitle("Profile, JobPilot AI");

    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText([
      "Not confirmed", "Confirmed",
    ]);
    await expect(group(page, "Confirmed").getByRole("heading", { level: 3 })).toHaveText([
      "Experience", "Projects", "Skills", "Education", "Languages",
    ]);
    await expect(group(page, "Not confirmed").getByRole("heading", { level: 3 })).toHaveText(["GraphQL server"]);
    await expect(main.getByRole("heading", { level: 4 })).toHaveText([
      "Developer at Example Corp", "Junior Developer at Sample Studio", "Recipe planner", "TypeScript",
      "Example University", "English",
    ]);
    await expect(group(page, "Not confirmed").getByRole("listitem")).toContainText("Project, Mar 2024 to now");
    await expect(group(page, "Experience").getByRole("listitem")).toContainText([/Feb 2023 to now/, /Jun 2021 to Jan 2023/]);
    await expect(main).toContainText("Connected assistants read confirmed facts only");
    await expect(page.getByText("Skill of a stranger")).toHaveCount(0);

    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Vacancies" }).click();
    await expect(page).toHaveURL("/");
    await deleteUser(admin, stranger);
  });

  test("the unconfirmed facts stand beside the others, and before them on a narrow screen", async ({ page }) => {
    await addFacts();
    await open(page, "/profile");
    const box = async (name: string) => (await group(page, name).boundingBox())!;
    await page.setViewportSize({ width: 1280, height: 720 });
    let [confirmed, unconfirmed] = [await box("Confirmed"), await box("Not confirmed")];
    expect(unconfirmed.y).toBe(confirmed.y);
    expect(unconfirmed.x).toBeGreaterThan(confirmed.x + confirmed.width);
    await page.setViewportSize({ width: 800, height: 720 });
    [confirmed, unconfirmed] = [await box("Confirmed"), await box("Not confirmed")];
    expect(unconfirmed.y + unconfirmed.height).toBeLessThan(confirmed.y);

    await admin`delete from public.profile_items where user_id = ${user.id} and confirmed_at is null`;
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.reload();
    const main = (await page.getByRole("main").boundingBox())!;
    expect((await box("Confirmed")).width).toBe(main.width - 64);
  });

  test("an empty profile says what it is for and offers the first fact", async ({ page }) => {
    await open(page, "/profile");
    await expect(page.getByText("Vacancies cannot be analyzed without confirmed facts.")).toBeVisible();
    await page.getByRole("link", { name: "Add a fact" }).click();
    await expect(page).toHaveURL("/profile/new");
  });

  test("confirming stores the text that the page shows", async ({ page }) => {
    await addFacts();
    await admin`delete from public.profile_items where user_id = ${user.id} and confirmed_at is not null`;
    await open(page, "/profile");
    // Meanwhile the stored text changes.
    await admin`update public.profile_items set title = 'Other', details = 'Other', started_on = null where user_id = ${user.id}`;
    await page.getByRole("button", { name: "Confirm GraphQL server" }).click();
    await expect(group(page, "Projects").getByRole("heading", { level: 4 })).toHaveText(["GraphQL server"]);
    await expect(group(page, "Not confirmed")).toHaveCount(0);
    expect(await stored()).toEqual([
      { kind: "project", title: "GraphQL server", details: "First line.\nSecond line.", started_on: "2024-03-01", ended_on: null, confirmed: true },
    ]);
  });

  test("a fact that cannot be confirmed says why and stays", async ({ page }) => {
    const id = await addProfileItem(admin, user, "a".repeat(201), false);
    const gone = await addProfileItem(admin, user, "Gone", false);
    await open(page, "/profile");
    await page.getByRole("button", { name: `Confirm ${"a".repeat(201)}` }).click();
    await expect(page.locator(`#fact-${id}`).getByRole("alert")).toContainText("Edit it first.");
    await admin`delete from public.profile_items where id = ${gone}`;
    await page.getByRole("button", { name: "Confirm Gone" }).click();
    await expect(page.locator(`#fact-${gone}`).getByRole("alert")).toContainText("it no longer exists");
    expect(await stored()).toMatchObject([{ confirmed: false }]);
  });
});

test.describe("the form", () => {
  test("adds a fact, which is confirmed at once", async ({ page }) => {
    await open(page, "/profile/new");
    await page.getByLabel("Kind").selectOption("Experience");
    await page.getByLabel("Title").fill("  Developer at Example Corp ");
    await page.getByLabel("Details").fill("Online store.\nNext.js.");
    await page.getByLabel("Start month").fill("2023-02");
    await save(page);
    await expect(page).toHaveURL(/\/profile#fact-/);
    await expect(group(page, "Experience").getByRole("listitem")).toContainText("Feb 2023 to now");
    expect(await stored()).toEqual([
      { kind: "experience", title: "Developer at Example Corp", details: "Online store.\nNext.js.", started_on: "2023-02-01", ended_on: null, confirmed: true },
    ]);
  });

  test("edits an unconfirmed fact and returns to it in the list", async ({ page }) => {
    const id = await addFacts();
    await open(page, "/profile");
    await page.getByRole("link", { name: "Edit GraphQL server" }).click();
    await expect(page.getByText("This fact is not confirmed yet")).toBeVisible();
    await expect(page.getByLabel("Kind")).toHaveValue("project");
    await expect(page.getByLabel("Details")).toHaveValue("First line.\nSecond line.");
    await expect(page.getByLabel("Start month")).toHaveValue("2024-03");
    await page.getByLabel("Title").fill("GraphQL client");
    await page.getByLabel("End month").fill("2024-05");
    await save(page);
    await expect(page).toHaveURL(`/profile#fact-${id("GraphQL server")}`);
    await expect(group(page, "Projects")).toContainText("GraphQL client");
    await expect(group(page, "Projects")).toContainText("Mar 2024 to May 2024");
    await expect(page.locator(`#fact-${id("GraphQL server")}`)).toBeInViewport();
  });

  test("saving without changes changes nothing, also with several lines", async ({ page }) => {
    const id = await addFacts();
    const read = () => admin`select * from public.profile_items where user_id = ${user.id} order by id`;
    const before = await read();
    await open(page, `/profile/${id("Developer at Example Corp")}`);
    await save(page);
    await expect(page).toHaveURL(/\/profile#fact-/);
    expect(await read()).toEqual(before);
  });

  test("hides the period of a skill and does not store what was typed there", async ({ page }) => {
    await open(page, "/profile/new");
    await page.getByLabel("Kind").selectOption("Project");
    await page.getByLabel("Title").fill("TypeScript");
    await page.getByLabel("Start month").fill("2021-01");
    for (const kind of ["Language", "Skill"]) {
      await page.getByLabel("Kind").selectOption(kind);
      await expect(page.getByLabel("Start month")).toBeHidden();
    }
    await save(page);
    await expect(group(page, "Skills")).toContainText("TypeScript");
    expect(await stored()).toMatchObject([{ kind: "skill", started_on: null }]);
  });

  for (const { name, kind = "Project", title = "Planner", details = "", start = "", end = "", field, message } of [
    { name: "no kind", kind: null, field: "Kind", message: "Choose a kind." },
    { name: "an empty title", title: "", field: "Title", message: "Enter a title." },
    { name: "a title of spaces", title: "   ", field: "Title", message: "Enter a title." },
    { name: "a long title", title: "a".repeat(201), field: "Title", message: "The title can have at most 200 characters." },
    { name: "long details", details: "a".repeat(2001), field: "Details", message: "The details can have at most 2000 characters." },
    { name: "an end before the start", start: "2023-02", end: "2023-01", field: "End month", message: "The end cannot be before the start." },
    { name: "an end without a start", end: "2023-01", field: "End month", message: "Enter a start month too, or remove the end." },
  ]) {
    test(`${name}: the message stands at the field and the input stays`, async ({ page }) => {
      await open(page, "/profile/new");
      if (kind) await page.getByLabel("Kind").selectOption(kind);
      await page.getByLabel("Title").fill(title);
      await page.getByLabel("Details").fill(details);
      await page.getByLabel("Start month").fill(start);
      await page.getByLabel("End month").fill(end);
      await save(page);

      await expect(alert(page)).toHaveText("The fact was not saved. Correct the marked fields.");
      const marked = page.locator("[aria-invalid=true]");
      await expect(marked).toHaveCount(1);
      await expect(page.getByLabel(field)).toHaveAttribute("aria-invalid", "true");
      await expect(page.getByLabel(field)).toBeFocused();
      await expect(page.getByLabel(field)).toHaveAccessibleDescription(new RegExp(message.replaceAll(".", "\\.")));
      await expect(page.getByLabel("Kind")).toHaveValue(kind ? "project" : "");
      await expect(page.getByLabel("Title")).toHaveValue(title);
      await expect(page.getByLabel("Details")).toHaveValue(details);
      await expect(page.getByLabel("Start month")).toHaveValue(start);
      await expect(page.getByLabel("End month")).toHaveValue(end);
      expect(await stored()).toEqual([]);
    });
  }

  /** Fills in the form, expects the message after saving, and the same input below it. */
  async function expectInputToStay(page: Page, message: string) {
    await page.getByLabel("Kind").selectOption("Education");
    await page.getByLabel("Title").fill("Typed title");
    await page.getByLabel("Details").fill("Typed details");
    await page.getByLabel("Start month").fill("2020-09");
    await save(page);
    await expect(alert(page)).toContainText(message);
    await expect(page.getByLabel("Kind")).toHaveValue("education");
    await expect(page.getByLabel("Title")).toHaveValue("Typed title");
    await expect(page.getByLabel("Details")).toHaveValue("Typed details");
    await expect(page.getByLabel("Start month")).toHaveValue("2020-09");
  }

  test("a technical failure keeps the input and reveals nothing", async ({ page }) => {
    await open(page, "/profile/new");
    const repair = await breakSaving(admin, user);
    try {
      await expectInputToStay(page, "The fact was not saved, because JobPilot has a problem.");
      await expect(page.locator("body")).not.toContainText(/division|22012|policy/i);
    } finally {
      await repair();
    }
    await save(page);
    await expect(group(page, "Education")).toContainText("Typed title");
  });

  test("a fact that was deleted in another window is not added again", async ({ page }) => {
    const id = await addProfileItem(admin, user, "SQL");
    await open(page, `/profile/${id}`);
    await admin`delete from public.profile_items where id = ${id}`;
    await expectInputToStay(page, "it no longer exists");
    expect(await stored()).toEqual([]);
  });

  test("the 101st fact is refused with a way out", async ({ page }) => {
    await admin`
      insert into public.profile_items (user_id, kind, title)
      select ${user.id}, 'skill', 'Skill ' || n from generate_series(1, 100) as n`;
    await open(page, "/profile/new");
    await expectInputToStay(page, "at most 100 facts, so delete one to make room");
    expect(await stored()).toHaveLength(100);
  });

  // Not the strict fixture: the browser itself reports the lost connection.
  plainTest("a lost connection or an ended session keeps the input", async ({ page, context }) => {
    await open(page, "/profile/new");
    await context.setOffline(true);
    await expectInputToStay(page, "JobPilot did not answer");
    await context.setOffline(false);
    await context.clearCookies();
    await expectInputToStay(page, "JobPilot did not answer");
    await expect(page).toHaveURL("/profile/new");
    expect(await stored()).toEqual([]);
  });
});

test.describe("deleting", () => {
  test("needs a second step that can be cancelled", async ({ page }) => {
    const id = await addProfileItem(admin, user, "SQL");
    await addProfileItem(admin, user, "TypeScript");
    await open(page, `/profile/${id}`);
    const opener = page.getByRole("button", { name: "Delete this fact" });
    const dialog = page.getByRole("dialog", { name: "Delete this fact?" });

    for (const cancel of [
      () => dialog.getByRole("button", { name: "Cancel" }).click(),
      () => page.keyboard.press("Escape"),
    ]) {
      await opener.click();
      await expect(dialog).toContainText("SQL");
      await expect(dialog).toContainText("This is final.");
      await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
      await cancel();
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    }
    expect(await stored()).toHaveLength(2);

    await opener.click();
    await dialog.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(page).toHaveURL("/profile");
    await expect(group(page, "Skills").getByRole("heading", { level: 4 })).toHaveText(["TypeScript"]);
    expect(await stored()).toMatchObject([{ title: "TypeScript" }]);
  });

  test("a failure is shown in the dialog", async ({ page }) => {
    const id = await addProfileItem(admin, user, "SQL");
    await open(page, `/profile/${id}`);
    await page.getByRole("button", { name: "Delete this fact" }).click();
    const repair = await breakSaving(admin, user);
    try {
      await page.getByRole("button", { name: "Delete", exact: true }).click();
      await expect(page.getByRole("dialog").getByRole("alert")).toContainText("The fact was not deleted");
    } finally {
      await repair();
    }
    expect(await stored()).toHaveLength(1);
  });
});

test("markup in a fact is shown as text", async ({ page }) => {
  const attack = `<img src="/none" onerror="window.injected = 1"><b>bold</b> [a](javascript:alert(1))`;
  const id = await addProfileItem(admin, user, attack, false);
  await admin`update public.profile_items set details = ${attack} where id = ${id}`;
  await open(page, "/profile");
  await expect(page.getByText(attack, { exact: true })).toHaveCount(2);
  await page.goto(`/profile/${id}`);
  await page.getByRole("button", { name: "Delete this fact" }).click();
  await expect(page.getByRole("dialog").getByText(attack, { exact: true })).toBeVisible();
  await expect(page.locator("main img, main b")).toHaveCount(0);
  expect(await page.evaluate("window.injected")).toBeUndefined();
});

// Not the strict fixture from here on: the browser itself reports the status 404 and 500.

plainTest("foreign, unknown and malformed addresses get the same answer", async ({ page }) => {
  const stranger = await createUser(admin);
  const foreign = await addProfileItem(admin, stranger, "Skill of a stranger");
  await open(page, "/profile");
  for (const id of [foreign, "00000000-0000-4000-8000-000000000000", "malformed"]) {
    const response = await page.goto(`/profile/${id}`);
    expect(response?.status()).toBe(404);
    expect(await response?.text()).not.toContain("stranger");
    expect(await page.getByRole("main").innerText()).toBe("Page not found\n\nGo to the home page");
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(4);
  }
  await deleteUser(admin, stranger);
});

plainTest("the change of a foreign fact is answered like that of an unknown one", async ({ page }) => {
  const own = await addProfileItem(admin, user, "SQL");
  const stranger = await createUser(admin);
  const foreign = await addProfileItem(admin, stranger, "Skill of a stranger");
  await open(page, `/profile/${own}`);
  // Sends another id than the one of the page, as someone with the developer tools could.
  let id = "";
  await page.route(`**/profile/${own}`, (route) =>
    route.request().method() === "POST"
      ? route.continue({ postData: route.request().postDataBuffer()?.toString("latin1").replaceAll(own, id) })
      : route.continue(),
  );
  const answers = [];
  for (id of [foreign, "00000000-0000-4000-8000-000000000000", "malformed"]) {
    await page.getByLabel("Title").fill(`Changed ${id}`);
    await save(page);
    await expect(page.getByRole("button", { name: "Save" })).toBeEnabled();
    await expect(alert(page)).toContainText("it no longer exists");
    answers.push(await alert(page).innerText());
  }
  expect(new Set(answers).size).toBe(1);
  expect(await stored()).toMatchObject([{ title: "SQL" }]);
  expect(await stored(stranger)).toMatchObject([{ title: "Skill of a stranger" }]);
  await deleteUser(admin, stranger);
});

plainTest("a failure does not look like an empty profile and can be tried again", async ({ page }) => {
  await addProfileItem(admin, user, "SQL");
  await open(page, "/");
  const repair = await breakReading(admin, user, "profile_items");
  try {
    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "JobPilot could not load this page" })).toBeVisible();
    await expect(page.getByText("No facts yet")).toHaveCount(0);
    await repair();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(group(page, "Skills")).toContainText("SQL");
  } finally {
    await repair();
  }
});

test.describe("usable for everyone", () => {
  for (const colorScheme of ["dark", "light"] as const) {
    test(`axe finds nothing and nothing scrolls sideways, ${colorScheme}`, async ({ page }) => {
      test.slow();
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      const check = async (state: string) => {
        for (const size of sizes) {
          await page.setViewportSize(size);
          expect((await new AxeBuilder({ page }).analyze()).violations, `${state} at ${size.width}`).toEqual([]);
          const overflowing = await page.evaluate(() =>
            [document.documentElement, ...document.querySelectorAll("header, main, main *:not(.sr-only)")]
              .filter((element) => element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 1)
              .filter((element) => !element.matches("input, select, option"))
              .map((element) => element.outerHTML.slice(0, 200)),
          );
          expect(overflowing, `${state} at ${size.width}`).toEqual([]);
        }
      };
      await open(page, "/profile");
      await check("empty list");

      await addFacts();
      const long = "Довгеслово".repeat(20);
      const id = await addProfileItem(admin, user, long, false);
      await admin`update public.profile_items set details = ${`https://example.test/${"a".repeat(400)}`} where id = ${id}`;
      await page.goto("/profile");
      await check("list");

      await page.goto("/profile/new");
      await check("new fact");
      await page.getByLabel("End month").fill("2023-01");
      await save(page);
      await expect(alert(page)).not.toBeEmpty();
      await check("messages");

      await page.goto(`/profile/${id}`);
      await check("unconfirmed fact");
      await page.getByRole("button", { name: "Delete this fact" }).click();
      await check("dialog");
    });
  }

  test("everything works with the keyboard alone", async ({ page }) => {
    await open(page, "/profile");
    /** Presses Tab until the element has the focus, which must be visible. */
    const tabTo = async (target: ReturnType<Page["locator"]>) => {
      for (let presses = 0; presses < 30; presses++) {
        await page.keyboard.press("Tab");
        const focused = page.locator(":focus");
        if ((await focused.count()) === 0) continue;
        await expect(focused).toHaveCSS("outline-style", "solid");
        if (await target.evaluate((element) => element === document.activeElement)) return expect(target).toBeInViewport();
      }
      throw new Error(`Tab never reached ${target}`);
    };

    await tabTo(page.getByRole("link", { name: "Add a fact" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/profile/new");
    await tabTo(page.getByLabel("Kind"));
    await page.keyboard.press("s");
    await tabTo(page.getByLabel("Title"));
    await page.keyboard.type("SQL");
    await tabTo(page.getByRole("button", { name: "Save" }));
    await page.keyboard.press("Enter");
    await expect(group(page, "Skills")).toContainText("SQL");

    await tabTo(page.getByRole("link", { name: "Edit SQL" }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/profile\/[\da-f-]{36}$/);
    await tabTo(page.getByLabel("Title"));
    await page.keyboard.press("End");
    await page.keyboard.type(" and Postgres");
    await page.keyboard.press("Enter");
    await expect(group(page, "Skills")).toContainText("SQL and Postgres");

    await tabTo(page.getByRole("link", { name: "Edit SQL and Postgres" }));
    await page.keyboard.press("Enter");
    const opener = page.getByRole("button", { name: "Delete this fact" });
    await tabTo(opener);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Cancel" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(opener).toBeFocused();
    await page.keyboard.press("Enter");
    await tabTo(page.getByRole("button", { name: "Delete", exact: true }));
    await page.keyboard.press("Enter");
    await expect(page.getByText("No facts yet")).toBeVisible();
  });
});
