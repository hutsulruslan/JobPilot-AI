import type { Page } from "@playwright/test";
import { addVacancy, connectAsAdmin, createUser, deleteUser, type TestUser } from "../support/local";
import { expect, test } from "./fixtures";
import { addAnalysis, entry, open, pages } from "./pages";

const admin = connectAsAdmin();
let user: TestUser;

test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

test.describe("appearance", () => {
  const choose = async (page: Page, group: string, name: string) => {
    const choice = page.getByRole("group", { name: group }).getByRole("button", { name, exact: true });
    await choice.click();
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("group", { name: group }).locator("[aria-pressed=true]")).toHaveCount(1);
  };
  const canvas = { light: "rgb(251, 251, 250)", dark: "rgb(15, 15, 16)" };

  for (const [device, other] of [["dark", "light"], ["light", "dark"]] as const) {
    test(`the theme ${other} wins over a ${device} device, also in the first paint`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: device });
      const addresses = pages(await addAnalysis(admin, user));
      await open(page, user, "/settings");
      const body = page.locator("body");
      await expect(body).toHaveCSS("background-color", canvas[device]);
      await choose(page, "Theme", other === "light" ? "Light" : "Dark");
      await expect(body).toHaveCSS("background-color", canvas[other]);

      for (const address of [...addresses, "/oauth/consent"]) {
        // The server already sends the choice, so nothing has to change after the first paint.
        expect(await (await page.request.get(address)).text()).toMatch(new RegExp(`<html[^>]* data-theme="${other}"`));
        await page.goto(address, { waitUntil: "commit" });
        await expect(body).toHaveCSS("background-color", canvas[other]);
      }
      await page.goto("/settings");
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL("/login");
      await expect(body).toHaveCSS("background-color", canvas[other]);

      await open(page, user, "/settings");
      await choose(page, "Theme", "System");
      await expect(body).toHaveCSS("background-color", canvas[device]);
      expect((await page.context().cookies()).map(({ name }) => name)).not.toContain("theme");
    });
  }

  /** Counts what moves or would move. An animation is only created when a style allows it. */
  const countAnimations = (page: Page) => page.evaluate(() => document.getAnimations().length);

  test("with motion off nothing moves on any page", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const analysis = await addAnalysis(admin, user);
    await open(page, user, "/settings");
    await choose(page, "Motion", "Off");
    await page.addInitScript(() => {
      for (const type of ["animationstart", "transitionrun"]) {
        document.addEventListener(type, () => void (document.documentElement.dataset.moved = type), true);
      }
    });
    for (const address of pages(analysis)) {
      await page.goto(address);
      expect(await countAnimations(page), address).toBe(0);
      await entry(page, "Profile").hover();
      expect(await countAnimations(page), address).toBe(0);
      await expect(page.locator("html"), address).not.toHaveAttribute("data-moved");
    }
    await page.goto(analysis.vacancy);
    await expect(page.locator("svg path[pathLength]").first()).toHaveCSS("stroke-dashoffset", "0px");
    await page.goto(analysis.fact);
    await page.getByRole("button", { name: "Delete this fact" }).click();
    expect(await countAnimations(page)).toBe(0);
  });

  test("motion on wins over a device that asks for less, and ends within a second", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const analysis = await addAnalysis(admin, user);
    await open(page, user, analysis.vacancy);
    await expect(page.locator("svg path[pathLength]").first()).toHaveCSS("animation-name", "none");
    await page.goto("/settings");
    await choose(page, "Motion", "On");
    await page.goto(analysis.vacancy);
    await expect(page.locator("svg path[pathLength]").first()).toHaveCSS("animation-name", "draw");
    await page.goto(analysis.fact);
    await page.getByRole("button", { name: "Delete this fact" }).click();

    for (const address of [analysis.vacancy, analysis.fact]) {
      await page.goto(address);
      if (address === analysis.fact) await page.getByRole("button", { name: "Delete this fact" }).click();
      const timings = await page.evaluate(() =>
        document.getAnimations().map((animation) => animation.effect?.getComputedTiming()).map((timing) => [Number(timing?.endTime), timing?.iterations]),
      );
      expect(timings.length, address).toBeGreaterThan(0);
      for (const [end, iterations] of timings) {
        expect(end).toBeLessThan(1000);
        expect(iterations).toBe(1);
      }
      await expect.poll(() => page.evaluate(() => document.getAnimations().filter(({ playState }) => playState === "running").length)).toBe(0);
    }
  });

  test("another vacancy opens before the lines are complete", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await addAnalysis(admin, user);
    await addVacancy(admin, user, { title: "Second Developer" });
    await open(page, user, "/");
    await page.getByRole("link", { name: /^React Developer/ }).click();
    await page.getByRole("link", { name: /^Second Developer/ }).click();
    await expect(page.getByRole("article").getByRole("heading", { name: "Second Developer" })).toBeVisible();
  });

  test("foreign text in a cookie counts as System and is not shown", async ({ page, context, baseURL }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await open(page, user, "/settings");
    const foreign = "light-foreign-text";
    await context.addCookies(["theme", "motion"].map((name) => ({ name, value: foreign, url: baseURL! })));
    await page.reload();
    await expect(page.locator("body")).toHaveCSS("background-color", canvas.dark);
    await expect(page.locator("[aria-pressed=true]")).toHaveText(["System", "System"]);
    expect(await page.content()).not.toContain(foreign);
    await expect(page.locator("html")).not.toHaveAttribute("data-theme");
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false, colorScheme: "dark" });

    test("a choice still works", async ({ page }) => {
      await open(page, user, "/settings");
      await choose(page, "Theme", "Light");
      await expect(page.locator("body")).toHaveCSS("background-color", canvas.light);
    });
  });
});
