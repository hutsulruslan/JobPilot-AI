import { test as base, expect } from "@playwright/test";

export { expect };

/** Fails a test when its page throws an uncaught error or logs one to the console. */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(`Uncaught: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`Console: ${message.text()} (${message.location().url})`);
      });
      await provide(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
