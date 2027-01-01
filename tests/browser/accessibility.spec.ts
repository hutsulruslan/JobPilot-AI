import AxeBuilder from "@axe-core/playwright";
import { connectAsAdmin, createUser, deleteUser, type TestUser } from "../support/local";
import { expect, test } from "./fixtures";
import { addAnalysis, open, pages, sizes } from "./pages";

const admin = connectAsAdmin();
let user: TestUser;

test.beforeEach(async () => void (user = await createUser(admin)));
test.afterEach(() => deleteUser(admin, user));
test.afterAll(() => admin.end());

for (const colorScheme of ["dark", "light"] as const) {
  for (const motion of ["On", "Off"]) {
    test(`axe finds nothing on any page, ${colorScheme}, motion ${motion}`, async ({ page }) => {
      test.slow();
      await page.emulateMedia({ colorScheme, reducedMotion: motion === "On" ? "reduce" : "no-preference" });
      const addresses = pages(await addAnalysis(admin, user));
      await open(page, user, "/settings");
      await page.getByRole("group", { name: "Motion" }).getByRole("button", { name: motion, exact: true }).click();
      await expect(page.locator("html")).toHaveAttribute("data-motion", motion.toLowerCase());
      for (const size of sizes) {
        await page.setViewportSize(size);
        for (const address of addresses) {
          await page.goto(address);
          // Half-faded text has less contrast, and only for a moment.
          await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
          const { violations } = await new AxeBuilder({ page }).analyze();
          expect(violations, `${address} at ${size.width}`).toEqual([]);
        }
      }
    });
  }
}
