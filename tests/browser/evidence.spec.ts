import type { Page } from "@playwright/test";
import { addProfileItem, addVacancy, connectAsAdmin, createUser, deleteUser, type TestUser } from "../support/local";
import { expect, test } from "./fixtures";
import { addAnalysis, open } from "./pages";

const admin = connectAsAdmin();
let user: TestUser;

test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

test.describe("evidence lines", () => {
  const match = (page: Page, text: string) => page.locator("[data-matches] > li").filter({ hasText: text });
  const fact = (page: Page, text: string) => page.locator("[data-fact]").filter({ hasText: text });

  /** How far each line ends from the boxes it connects, in pixels. Zero or less means "at the box". */
  const findMisses = (page: Page) =>
    page.evaluate(() => {
      const near = (x: number, y: number, edge: "left" | "right", boxes: Element[]) =>
        boxes.some((box) => {
          const rect = box.getBoundingClientRect();
          return Math.abs(rect[edge] - x) < 1 && y > rect.top && y < rect.bottom;
        });
      const [matches, facts] = [[...document.querySelectorAll("[data-matches] > [data-box]")], [...document.querySelectorAll("[data-fact]")]];
      const paths = [...document.querySelectorAll<SVGPathElement>("svg path[pathLength]")];
      return {
        lines: paths.length,
        misses: paths.filter((path) => {
          const matrix = path.getScreenCTM()!;
          const from = path.getPointAtLength(0).matrixTransform(matrix);
          const to = path.getPointAtLength(path.getTotalLength()).matrixTransform(matrix);
          return !near(from.x, from.y, "right", matches) || !near(to.x, to.y, "left", facts);
        }).length,
      };
    });

  test("connect each match with its facts, also shared, edited and deleted ones", async ({ page }) => {
    const { vacancy } = await addAnalysis(admin, user);
    await open(page, user, vacancy);
    await expect(page.locator("[data-fact]")).toHaveCount(3);
    await expect(fact(page, "Frontend Developer at Example Corp")).toHaveCount(1);
    await expect(fact(page, "TypeScript")).toContainText("This fact has changed since the analysis");
    await expect(fact(page, "This evidence is no longer available.")).toHaveCount(1);
    await expect(page.getByText("Every confirmed fact was cited.")).toBeVisible();
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });

    const gap = page.locator("[data-gap]");
    await expect(gap).toHaveText("GraphQLGap. No confirmed fact was cited.");
    await expect(gap).toHaveCSS("border-style", "dashed");

    // Screen readers get the connections as a list inside each match, and neither the lines nor the second copy.
    await expect(match(page, "Types")).toMatchAriaSnapshot(`
      - listitem:
        - paragraph: Types
        - paragraph: Daily use.
        - paragraph: Your facts
        - list:
          - listitem:
            - paragraph: Frontend Developer at Example Corp
          - listitem:
            - paragraph: TypeScript
            - paragraph: This fact has changed since the analysis, so the explanation may not fit it any more.
          - listitem: This evidence is no longer available.
    `);
    await expect(page.locator("[data-facts]")).toHaveAttribute("aria-hidden", "true");
    await expect(page.locator("svg:has(path[pathLength])")).toHaveAttribute("aria-hidden", "true");
  });

  test("still end at their boxes after a change of the window, the text size or the font", async ({ page }) => {
    const { vacancy } = await addAnalysis(admin, user);
    await open(page, user, vacancy);
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });
    for (const width of [1000, 1600, 800]) {
      await page.setViewportSize({ width, height: 720 });
      await expect.poll(() => findMisses(page), { message: `at ${width}` }).toEqual({ lines: 4, misses: 0 });
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = "24px"));
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });
    await page.evaluate(() => (document.body.style.fontFamily = "monospace"));
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });
  });

  test("many lines to one fact stay at its box", async ({ page }) => {
    const id = await addProfileItem(admin, user, "TypeScript");
    const matches = Array.from({ length: 20 }, (_, index) => ({ requirement: `Requirement ${index}`, explanation: "Yes.", profile_item_ids: [id] }));
    await open(page, user, `/vacancies/${await addVacancy(admin, user, { title: "Long", analysis: { recommendation: "apply", matches } })}`);
    await expect.poll(() => findMisses(page)).toEqual({ lines: 20, misses: 0 });
  });

  test("stand out with their match, for the mouse and the keyboard", async ({ page }) => {
    const { vacancy } = await addAnalysis(admin, user);
    await open(page, user, vacancy);
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });
    const active = page.locator("[data-fact][data-active]");
    const activeLines = page.locator("svg g[data-active]");
    await expect(active).toHaveCount(0);

    await match(page, "React").hover();
    await expect(active).toHaveText([/^Frontend Developer at Example Corp/]);
    await expect(activeLines).toHaveCount(1);
    await expect(page.locator("svg g:not([data-active]) path[pathLength]").first()).toHaveCSS("opacity", "0.38");
    await page.mouse.move(0, 0);
    await expect(active).toHaveCount(0);

    await page.getByRole("button", { name: "Ask for a new analysis" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(match(page, "Types")).toBeFocused();
    await expect(match(page, "Types")).toHaveCSS("outline-style", "solid");
    await expect(active).toHaveCount(3);
    await expect(activeLines).toHaveCount(3);
  });

  test("without room the facts are listed inside each match", async ({ page }) => {
    const { vacancy } = await addAnalysis(admin, user);
    await open(page, user, vacancy);
    await page.setViewportSize({ width: 360, height: 740 });
    await page.reload();
    await expect(page.locator("[data-facts]")).toBeHidden();
    // The decision stands above, so on a phone the matches start below the first screen.
    await match(page, "Types").scrollIntoViewIfNeeded();
    await expect(match(page, "Types").getByText("Frontend Developer at Example Corp")).toBeInViewport();
    await expect(match(page, "Types")).toContainText("This evidence is no longer available.");
    await expect(page.locator("svg path[pathLength]")).toHaveCount(0);
    await expect(page.locator("[data-matches] [tabindex]")).toHaveCount(0);
    // The lines appear as soon as there is room.
    await page.setViewportSize({ width: 1280, height: 720 });
    await expect.poll(() => findMisses(page)).toEqual({ lines: 4, misses: 0 });
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(page.locator("svg path[pathLength]").first()).toBeHidden();
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("the facts are listed inside each match, also on a wide screen", async ({ page }) => {
      const { vacancy } = await addAnalysis(admin, user);
      await open(page, user, vacancy);
      await expect(page.locator("[data-facts]")).toBeHidden();
      const listed = match(page, "React").getByText("Frontend Developer at Example Corp");
      await expect(listed).toBeVisible();
      expect((await listed.boundingBox())?.width).toBeGreaterThan(100);
    });
  });
});
