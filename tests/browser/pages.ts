import { expect, type Page } from "@playwright/test";
import { addProfileItem, addVacancy, password, type Admin, type TestUser } from "../support/local";

// Shared by the tests that look at every page.

export const sizes = [{ width: 1280, height: 720 }, { width: 800, height: 720 }, { width: 360, height: 740 }];

/** Signs in and opens a page. */
export async function open(page: Page, user: TestUser, address: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/");
  await page.goto(address);
}

export const menu = (page: Page) => page.getByRole("navigation", { name: "Main" });
export const entry = (page: Page, name: string) => menu(page).getByRole("link", { name, exact: true });

/** Two matches that share a fact, one of them also with a deleted and an edited one, and a gap. Returns the addresses. */
export async function addAnalysis(admin: Admin, user: TestUser) {
  const shared = await addProfileItem(admin, user, "Frontend Developer at Example Corp");
  const edited = await addProfileItem(admin, user, "TypeScript");
  await admin`update public.profile_items set confirmed_at = now() where id = ${edited}`;
  const id = await addVacancy(admin, user, {
    title: "React Developer",
    company: "Acme Inc",
    description: "Fictional line.\n".repeat(20),
    url: "https://jobs.example.test/1",
    analysis: {
      recommendation: "apply",
      matches: [
        { requirement: "React", explanation: "Uses it now.", profile_item_ids: [shared] },
        { requirement: "Types", explanation: "Daily use.", profile_item_ids: [shared, edited, "00000000-0000-4000-8000-000000000000"] },
      ],
      gaps: ["GraphQL"],
      uncertainties: ["Is remote work possible?"],
    },
  });
  return { vacancy: `/vacancies/${id}`, fact: `/profile/${shared}` };
}

/** Every kind of page for signed-in users. */
export const pages = ({ vacancy, fact }: Awaited<ReturnType<typeof addAnalysis>>) => [
  "/", vacancy, "/vacancies/criteria", "/vacancies/new", "/profile", fact, "/profile/new", "/connections", "/settings",
];
