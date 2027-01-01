import AxeBuilder from "@axe-core/playwright";
import { Client, StreamableHTTPClientTransport, type OAuthClientProvider } from "@modelcontextprotocol/client";
import type { Page } from "@playwright/test";
import {
  addProfileItem,
  addVacancies,
  connectAsAdmin,
  createUser,
  deleteUser,
  password,
  single,
  type TestUser,
} from "../support/local";
import { exchange, loopbackReturn, refresh, registerClient, removeClient, startConnection } from "../support/oauth";
import { expect, test } from "./fixtures";

const admin = connectAsAdmin();
const claudeReturn = "https://claude.ai/api/mcp/auth_callback";
let user: TestUser;
let clientId: string;

test.beforeEach(async ({ page }) => {
  user = await createUser(admin);
  clientId = await registerClient(admin, "Test application");
  // Stands in for the application at both return addresses. Nothing leaves this machine.
  for (const address of [loopbackReturn, claudeReturn]) {
    await page.route(`${address}*`, (route) => route.fulfill({ contentType: "text/html", body: "Returned" }));
  }
});

test.afterEach(async () => {
  await removeClient(admin, clientId);
  await deleteUser(admin, user);
});

test.afterAll(() => admin.end());

const consent = (requestId: string) => `/oauth/consent?authorization_id=${requestId}`;

async function signIn(page: Page) {
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Signs in on the way to the approval page, as a user who comes from Claude does. */
async function openRequest(page: Page, requestId: string) {
  await page.goto(consent(requestId));
  await expect(page).toHaveURL(`/login?authorization_id=${requestId}`);
  await signIn(page);
  await expect(page).toHaveURL(consent(requestId));
}

async function returned(page: Page, address = loopbackReturn) {
  await page.waitForURL(`${address}?*`);
  return new URL(page.url()).searchParams;
}

test("a client finds the sign-in, is approved and completes a run", async ({ page, baseURL }) => {
  const item = await addProfileItem(admin, user, "SQL");
  const [vacancy] = await addVacancies(admin, user, 1);

  // The SDK does what Claude does: it reads the 401 answer, the discovery document and the
  // metadata of the sign-in service, and then sends the user to approve.
  let authorizationUrl = new URL("about:blank");
  let verifier = "";
  let tokens: Awaited<ReturnType<OAuthClientProvider["tokens"]>>;
  const authProvider: OAuthClientProvider = {
    redirectUrl: loopbackReturn,
    clientMetadata: { redirect_uris: [loopbackReturn] },
    clientInformation: () => ({ client_id: clientId }),
    tokens: () => tokens,
    saveTokens: (received) => void (tokens = received),
    redirectToAuthorization: (address) => void (authorizationUrl = address),
    saveCodeVerifier: (value) => void (verifier = value),
    codeVerifier: () => verifier,
  };
  const endpoint = new URL("/api/mcp", baseURL);
  const transport = new StreamableHTTPClientTransport(endpoint, { authProvider });
  await expect(new Client({ name: "tests", version: "1.0.0" }).connect(transport)).rejects.toThrow();
  expect(authorizationUrl.searchParams.get("resource")).toBe(endpoint.href);

  const answer = await fetch(authorizationUrl, { redirect: "manual" });
  const approval = new URL(answer.headers.get("location") ?? "");
  expect(approval.pathname).toBe("/oauth/consent");
  await openRequest(page, approval.searchParams.get("authorization_id") ?? "");

  await expect(page.getByText("Test application", { exact: true })).toBeVisible();
  await expect(page.getByText("127.0.0.1:9999", { exact: true })).toBeVisible();
  await expect(page.getByText(user.email, { exact: true })).toBeVisible();
  await expect(page.getByText("read your whole profile, your search criteria, all vacancies, analyses, searches and runs")).toBeVisible();
  await expect(page.getByText("start searches and add vacancies")).toBeVisible();
  await expect(page.getByText("start analysis runs and save their results")).toBeVisible();
  await expect(page.getByText("change your profile or search criteria, or delete anything")).toBeVisible();
  await expect(page.getByText("You can disconnect it later")).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await transport.finishAuth(await returned(page));

  const client = new Client({ name: "tests", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(endpoint, { authProvider }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    return JSON.parse(single(result.content as { text: string }[]).text);
  };
  expect((await call("get_profile")).items).toMatchObject([{ id: item }]);
  const claimed = await call("get_pending_vacancies");
  expect(claimed.vacancies).toMatchObject([{ vacancy_id: vacancy }]);
  const saved = await call("save_analysis", {
    run_id: claimed.run_id,
    vacancy_id: vacancy,
    recommendation: "apply",
    matches: [{ requirement: "SQL", explanation: "Daily use.", profile_item_ids: [item] }],
    gaps: [],
    uncertainties: [],
  });
  expect(saved).toMatchObject({ status: "saved" });
  await client.close();
});

test("denying gives no access and tells the application", async ({ page }) => {
  const { requestId } = await startConnection(clientId);
  await openRequest(page, requestId);
  await page.getByRole("button", { name: "Deny" }).click();
  const answer = await returned(page);
  expect(answer.get("error")).toBe("access_denied");
  expect(answer.has("code")).toBe(false);

  // The same request cannot be used again, and nothing is connected.
  await page.goto(consent(requestId));
  await expect(page.getByRole("heading", { name: "Nothing was connected" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("No application is connected.")).toBeVisible();
});

test("explains a missing, unknown, expired or foreign request", async ({ page }) => {
  const { requestId: expired } = await startConnection(clientId);
  await openRequest(page, expired);
  await admin`
    update auth.oauth_authorizations set created_at = now() - interval '1 hour', expires_at = now() - interval '1 minute'
    where authorization_id = ${expired}`;

  // Opened first by another user, so it belongs to them.
  const { requestId: foreign } = await startConnection(clientId);
  const other = await createUser(admin);
  await other.client.auth.oauth.getAuthorizationDetails(foreign);

  // The page was open when the request expired.
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByRole("status")).toContainText("already answered or has expired");

  for (const address of ["/oauth/consent", consent("unknown"), consent("//evil.example"), consent(expired), consent(foreign)]) {
    await page.goto(address);
    await expect(page.getByRole("heading", { name: "Nothing was connected" })).toBeVisible();
    await expect(page.getByRole("button")).toHaveCount(0);
  }
  await deleteUser(admin, other);
  expect(await admin`select id from auth.oauth_consents where client_id = ${clientId}`).toEqual([]);
});

test("the approval page is accessible and shows the name of an application as text", async ({ page }) => {
  const name = `<img src=x onerror="alert(1)">\u202e`;
  await admin`update auth.oauth_clients set client_name = ${name} where id = ${clientId}`;
  await openRequest(page, (await startConnection(clientId)).requestId);
  await expect(page.getByText('<img src=x onerror="alert(1)">', { exact: true })).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("an approved application needs a click to connect again, and can be disconnected", async ({ page }) => {
  const first = await startConnection(clientId);
  await openRequest(page, first.requestId);
  await page.getByRole("button", { name: "Approve" }).click();
  await returned(page);

  // Someone else could have sent this link, so opening it must not hand over a code.
  const second = await startConnection(clientId);
  await page.goto(consent(second.requestId));
  await expect(page.getByRole("heading", { name: "Connect again?" })).toBeVisible();
  await expect(page).toHaveURL(consent(second.requestId));
  await page.getByRole("link", { name: "Continue to 127.0.0.1:9999" }).click();
  const code = (await returned(page)).get("code") ?? "";
  const { body: tokens } = await exchange(clientId, second.verifier, code);
  expect((await refresh(clientId, tokens.refresh_token)).status).toBe(200);

  await page.goto("/");
  await expect(page.getByText("Test application, connected on")).toBeVisible();
  await page.getByRole("button", { name: "Disconnect Test application" }).click();
  await expect(page.getByText("No application is connected.")).toBeVisible();
  expect(await admin`select id from auth.sessions where oauth_client_id = ${clientId}`).toEqual([]);
  expect((await refresh(clientId, tokens.refresh_token)).status).toBe(400);
});

test("an application can be disconnected beside any vacancy", async ({ page }) => {
  const [vacancy] = await addVacancies(admin, user, 1);
  await openRequest(page, (await startConnection(clientId)).requestId);
  await page.getByRole("button", { name: "Approve" }).click();
  await returned(page);

  await page.goto(`/vacancies/${vacancy}`);
  await page.getByRole("button", { name: "Disconnect Test application" }).click();
  await expect(page.getByText("No application is connected.")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("approval returns to Claude past the content security policy", async ({ page }) => {
    await admin`update auth.oauth_clients set redirect_uris = ${claudeReturn} where id = ${clientId}`;
    await openRequest(page, (await startConnection(clientId, claudeReturn)).requestId);
    await expect(page.getByText("claude.ai", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Approve" }).click();
    expect((await returned(page, claudeReturn)).get("code")).toBeTruthy();
  });
});
