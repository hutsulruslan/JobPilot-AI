import AxeBuilder from "@axe-core/playwright";
import { test as plainTest } from "@playwright/test";
import { addRun, addVacancy, breakReading, connectAsAdmin, createUser, deleteUser, type TestUser } from "../support/local";
import { registerClient, removeClient, startConnection } from "../support/oauth";
import { expect, test } from "./fixtures";
import { addAnalysis, entry, menu, open, pages, sizes } from "./pages";

const admin = connectAsAdmin();
let user: TestUser;

// Hooks belong to the file, so they also run for plainTest.
test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

test.describe("the menu", () => {
  test("marks the part that the user is in", async ({ page }) => {
    const { vacancy, fact } = await addAnalysis(admin, user);
    await open(page, user, "/");
    for (const [address, name] of [
      ["/", "Vacancies"], [vacancy, "Vacancies"], ["/vacancies/criteria", "Vacancies"], ["/vacancies/new", "Vacancies"], ["/profile", "Profile"], [fact, "Profile"], ["/profile/new", "Profile"],
      ["/connections", "Connections"], ["/settings", "Settings"],
    ] as const) {
      await page.goto(address);
      await expect(menu(page).getByRole("link")).toHaveText(["Vacancies", "Profile", "Connections", "Settings"]);
      await expect(menu(page).locator("[aria-current]")).toHaveText([name]);
    }
    // Also without loading the whole page again.
    await entry(page, "Profile").click();
    await expect(page).toHaveURL("/profile");
    await expect(menu(page).locator("[aria-current]")).toHaveText(["Profile"]);
  });

  test("stands at the side with names, then as icons with a hint", async ({ page }) => {
    await open(page, user, "/profile");
    await page.setViewportSize({ width: 1140, height: 720 });
    expect(await menu(page).boundingBox()).toEqual({ x: 0, y: 0, width: 216, height: 720 });
    await expect(entry(page, "Settings").locator("span")).toHaveCSS("opacity", "1");

    for (const width of [1139, 700]) {
      await page.setViewportSize({ width, height: 720 });
      expect(await menu(page).boundingBox()).toEqual({ x: 0, y: 0, width: 64, height: 720 });
      const hint = entry(page, "Settings").locator("span");
      await expect(hint).toHaveCSS("opacity", "0");
      await entry(page, "Settings").hover();
      await expect(hint).toHaveCSS("opacity", "1");
      await page.mouse.move(600, 600);
      await expect(hint).toHaveCSS("opacity", "0");
      await entry(page, "Connections").focus();
      await page.keyboard.press("Tab");
      await expect(entry(page, "Settings")).toBeFocused();
      await expect(hint).toHaveCSS("opacity", "1");
      await page.getByRole("heading", { level: 1 }).click();
    }
  });

  test("is a bar at the bottom of a phone and covers nothing", async ({ page }) => {
    const addresses = pages(await addAnalysis(admin, user));
    await open(page, user, "/");
    await page.setViewportSize({ width: 360, height: 740 });
    for (const address of addresses) {
      await page.goto(address);
      expect(await menu(page).boundingBox()).toEqual({ x: 0, y: 676, width: 360, height: 64 });
      await expect(entry(page, "Connections").getByText("Connections")).toBeVisible();
      const { end, overflow } = await page.evaluate(() => {
        window.scrollTo(0, document.documentElement.scrollHeight);
        // The lowest visible thing of the page, with everything scrolled to its end.
        const inside = [...document.querySelectorAll("main *")].map((element) => element.getBoundingClientRect().bottom);
        return { end: Math.max(...inside), overflow: document.documentElement.scrollWidth - innerWidth };
      });
      expect(end, address).toBeLessThan(677);
      expect(overflow, address).toBe(0);
    }
  });

  for (const size of sizes) {
    test(`can be skipped and used with the keyboard at ${size.width}`, async ({ page }) => {
      await open(page, user, "/profile");
      await page.setViewportSize(size);
      await page.reload();
      await page.keyboard.press("Tab");
      const skip = page.getByRole("link", { name: "Skip the menu" });
      await expect(skip).toBeFocused();
      await expect(skip).toBeInViewport({ ratio: 1 });
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await expect(page.getByRole("main").getByRole("link", { name: "Add a fact" })).toBeFocused();

      await page.reload();
      await page.keyboard.press("Tab");
      for (const name of ["Vacancies", "Profile", "Connections", "Settings"]) {
        await page.keyboard.press("Tab");
        await expect(entry(page, name)).toBeFocused();
        await expect(entry(page, name)).toHaveCSS("outline-style", "solid");
      }
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL("/settings");
    });
  }

  // Not the strict fixture: the browser itself reports the status 404 and 500.
  plainTest("stays when a page is not found or cannot be loaded", async ({ page }) => {
    await addVacancy(admin, user, { title: "Saved Vacancy" });
    await open(page, user, "/");
    for (const address of ["/unknown", "/unknown/page", "/vacancies/unknown", "/profile/unknown"]) {
      expect((await page.goto(address))?.status()).toBe(404);
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(menu(page).getByRole("link")).toHaveCount(4);
    }
    const repair = await breakReading(admin, user);
    try {
      expect((await page.goto("/"))?.status()).toBe(500);
      await expect(page.getByRole("heading", { name: "JobPilot could not load this page" })).toBeVisible();
      await entry(page, "Settings").click();
      await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
    } finally {
      await repair();
    }
  });
});

test.describe("connections", () => {
  let clientId: string;
  test.beforeEach(async () => void (clientId = await registerClient(admin, "Test application")));
  test.afterEach(() => removeClient(admin, clientId));

  async function connectApplication() {
    const { oauth } = user.client.auth;
    const { requestId } = await startConnection(clientId);
    await oauth.getAuthorizationDetails(requestId);
    const { error } = await oauth.approveAuthorization(requestId, { skipBrowserRedirect: true });
    if (error) throw error;
  }

  test("nothing is connected and nothing was requested", async ({ page }) => {
    await open(page, user, "/connections");
    await expect(page.getByText("No application is connected.")).toBeVisible();
    await expect(page.getByText("Vacancies are analyzed only after you connect one.")).toBeVisible();
    await expect(page.getByText("Vacancies have never been requested.")).toBeVisible();
    await expect(page.getByText("Connected", { exact: true })).toHaveCount(0);
  });

  test.describe("in another time zone", () => {
    test.use({ timezoneId: "Asia/Tokyo" });

    test("an application is named with its approval and the latest run, and can be disconnected", async ({ page }) => {
      await connectApplication();
      await admin`update auth.oauth_consents set granted_at = '2026-03-01T20:00:00Z' where client_id = ${clientId}`;
      await addRun(admin, user, { trigger: "scheduled", startedAt: new Date("2026-03-02T20:04:00Z") });
      await open(page, user, "/connections");
      await expect(page.getByText("Test application, connected on 2 Mar 2026, 05:00")).toBeVisible();
      await expect(page.getByText("Vacancies were last requested 3 Mar 2026, 05:04.")).toBeVisible();
      await expect(page.getByText("Reported by Claude as scheduled")).toBeVisible();

      await page.getByRole("button", { name: "Disconnect Test application" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Disconnect" }).click();
      await expect(page.getByText("No application is connected.")).toBeVisible();
      await expect(page.getByText("Vacancies were last requested")).toBeVisible();
      await page.goto("/");
      await expect(page.getByText("No application is connected.")).toHaveCount(0);
    });
  });

  test("disconnecting needs a second step that can be cancelled", async ({ page }) => {
    await connectApplication();
    await open(page, user, "/connections");
    const opener = page.getByRole("button", { name: "Disconnect Test application" });
    const dialog = page.getByRole("dialog", { name: "Disconnect Test application?" });
    const keep = dialog.getByRole("button", { name: "Keep connected" });
    const approvals = () => admin`select id from auth.oauth_consents where client_id = ${clientId} and revoked_at is null`;

    for (const cancel of [() => keep.click(), () => page.keyboard.press("Escape"), () => page.keyboard.press("Enter")]) {
      await opener.focus();
      await page.keyboard.press("Enter");
      await expect(dialog).toContainText("Its searches and analysis runs stop. Access that is already open ends within one hour.");
      await expect(keep).toBeFocused();
      await cancel();
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    }
    await page.reload();
    await expect(opener).toBeVisible();
    expect(await approvals()).toHaveLength(1);

    await opener.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("button", { name: "Disconnect" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText("No application is connected.")).toBeVisible();
    expect(await approvals()).toHaveLength(0);
  });

  test("the question before disconnecting is accessible in both themes", async ({ page }) => {
    await connectApplication();
    await open(page, user, "/connections");
    await page.getByRole("button", { name: "Disconnect Test application" }).click();
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      for (const size of sizes) {
        await page.setViewportSize(size);
        expect((await new AxeBuilder({ page }).analyze()).violations, `${colorScheme} at ${size.width}`).toEqual([]);
        const box = (await page.getByRole("dialog").boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(16);
        expect(box.x + box.width).toBeLessThanOrEqual(size.width - 16);
      }
    }
  });

  // Not the strict fixture: the browser itself reports the lost connection.
  plainTest("a failure to disconnect is shown in the dialog", async ({ page, context }) => {
    await connectApplication();
    await open(page, user, "/connections");
    await page.getByRole("button", { name: "Disconnect Test application" }).click();
    await context.setOffline(true);
    await page.getByRole("dialog").getByRole("button", { name: "Disconnect" }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toContainText("JobPilot did not answer");
  });

  test("a failure does not look like no connection", async ({ page }) => {
    await connectApplication();
    await open(page, user, "/connections");
    // The token is still valid for the database, but the sign-in service refuses it.
    await admin`delete from auth.sessions where user_id = ${user.id}`;
    await page.reload();
    await expect(page.getByText("JobPilot could not load your connections.")).toBeVisible();
    await expect(page.getByText("No application is connected.")).toHaveCount(0);
    await expect(page.getByText("Connected", { exact: true })).toHaveCount(0);
  });
});
