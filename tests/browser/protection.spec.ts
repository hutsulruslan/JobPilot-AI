import { expect, test, type Page } from "@playwright/test";

// Not the strict fixture: here the browser is supposed to report errors. Each protection also has
// a control without it, which proves that the attack in the test would work.

const attack = `<script>window.injected = true</script><img src="/none" onerror="window.injected = true">`;

/** Serves the sign-in page with changes, as an attacker or a missing setting would. */
async function changeSignInPage(page: Page, change: { html?: string; without?: string[] }) {
  await page.route("**/login", async (route) => {
    const response = await route.fetch();
    const headers = response.headers();
    for (const name of change.without ?? []) delete headers[name];
    const body = (await response.text()).replace("</body>", `${change.html ?? ""}</body>`);
    await route.fulfill({ response, headers, body });
  });
}

test("an injected script does not run", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (message.text().includes("Content Security Policy")) violations.push(message.text());
  });
  await changeSignInPage(page, { html: attack });
  await page.goto("/login");
  // One for the script, one for the event handler.
  await expect.poll(() => violations.length).toBeGreaterThanOrEqual(2);
  expect(await page.evaluate("window.injected")).toBeUndefined();
});

test("control: without the policy an injected script runs", async ({ page }) => {
  await changeSignInPage(page, { html: attack, without: ["content-security-policy"] });
  await page.goto("/login");
  await expect.poll(() => page.evaluate("window.injected")).toBe(true);
});

/** Opens a page of another site that embeds the sign-in page. */
async function embed(page: Page, baseURL: string | undefined) {
  const outside = "http://127.0.0.1:9999/outside";
  await page.route(outside, (route) =>
    route.fulfill({ contentType: "text/html", body: `<iframe src="${baseURL}/login"></iframe>` }),
  );
  await page.goto(outside, { waitUntil: "load" });
  return page.frameLocator("iframe").getByRole("button", { name: "Sign in" });
}

for (const remaining of ["content-security-policy", "x-frame-options"]) {
  test(`another site cannot embed a page, by ${remaining} alone`, async ({ page, baseURL }) => {
    const without = ["content-security-policy", "x-frame-options"].filter((name) => name !== remaining);
    await changeSignInPage(page, { without });
    const button = await embed(page, baseURL);
    await expect.poll(() => page.frames()[1]?.url()).toMatch(/^chrome-error:/);
    await expect(button).toHaveCount(0);
  });
}

test("control: without both headers another site can embed a page", async ({ page, baseURL }) => {
  await changeSignInPage(page, { without: ["content-security-policy", "x-frame-options"] });
  await expect(await embed(page, baseURL)).toBeVisible();
});

test("every answer carries the protective headers", async ({ request }) => {
  const paths = ["/login", "/", "/unknown", "/api/mcp", "/.well-known/oauth-protected-resource/api/mcp"];
  for (const path of paths) {
    const headers = (await request.get(path, { maxRedirects: 0 })).headers();
    expect(headers, path).toMatchObject({
      "referrer-policy": "same-origin",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "permissions-policy": expect.stringContaining("camera=()"),
    });
    expect(headers, path).not.toHaveProperty("x-powered-by");
  }
});

test("the page for an unknown address works under the policy", async ({ page }) => {
  const messages: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") messages.push(message.text());
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill("john@example.test");
  await page.getByLabel("Password").fill("jobpilot-local");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/unknown", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  // Only the browser's own note about the status.
  expect(messages).toEqual([expect.stringContaining("404")]);
});
