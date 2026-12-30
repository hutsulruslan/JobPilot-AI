import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// The fictional user from supabase/users.sql, where this password is already public.
const email = "john@example.test";
const password = "jobpilot-local";

async function signIn(page: Page, withPassword: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(withPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("a signed-out visitor lands on the login page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

test("a wrong password shows a message and keeps the email", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, "wrong-password");
  await expect(page.getByRole("status")).toHaveText("Invalid login credentials");
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(page).toHaveURL("/login");
});

test("John signs in, sees his own page and signs out", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, password);
  await expect(page).toHaveURL("/");
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/");
  await expect(page).toHaveURL("/login");
});
