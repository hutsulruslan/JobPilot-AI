import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The fictional user from supabase/users.sql, where this password is already public.
const email = "john@example.test";
const password = "jobpilot-local";

async function signIn(page: Page, withPassword: string, withEmail = email) {
  await page.getByLabel("Email").fill(withEmail);
  await page.getByLabel("Password").fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a signed-out visitor lands on the login page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  // Registration is closed, so signing in is all the page offers.
  await expect(page.getByRole("button")).toHaveText(["Sign in"]);
});

for (const [name, address] of [["a wrong password", email], ["an unknown email", "nobody@example.test"]] as const) {
  test(`${name} shows the same message and keeps the email`, async ({ page }) => {
    await page.goto("/login");
    await signIn(page, "wrong-password", address);
    await expect(page.getByRole("status")).toHaveText("Wrong email or password.");
    await expect(page.getByLabel("Email")).toHaveValue(address);
    await expect(page).toHaveURL("/login");
  });
}

for (const query of [
  "next=//evil.example",
  "redirect=https://evil.example",
  "authorization_id=//evil.example",
  "authorization_id=/%5Cevil.example",
  "authorization_id=%252F%252Fevil.example",
  "authorization_id=https://evil.example",
  "authorization_id=a&authorization_id=//evil.example",
]) {
  test(`signing in at /login?${query} leads to the home page`, async ({ page }) => {
    await page.goto(`/login?${query}`);
    await signIn(page, password);
    await expect(page).toHaveURL("/");
  });
}

test("a changed form cannot name another return address", async ({ page }) => {
  await page.goto("/login?authorization_id=abc");
  await page.locator("[name=authorization_id]").evaluate((input: HTMLInputElement) => (input.value = "//evil.example"));
  await signIn(page, password);
  await expect(page).toHaveURL("/");
});

test("John signs in, sees his own account and signs out", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, password);
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});
