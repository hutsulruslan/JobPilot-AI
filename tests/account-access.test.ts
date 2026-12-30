import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { signIn } from "../src/lib/auth/actions";
import {
  connect,
  connectAsAdmin,
  createUser,
  deleteUser,
  password,
  publishableKey,
  type TestUser,
} from "./support/local";
import { auth, callAuth, connectApplication, refresh, registerClient, removeClient, startConnection } from "./support/oauth";

// The form action needs Next.js only for its cookies. Everything else is the real Auth service.
vi.mock("../src/lib/supabase/server", () => ({ createClient: async () => connect() }));

const admin = connectAsAdmin();
let user: TestUser;
let application: string;
let otherApplication: string;

beforeAll(async () => {
  user = await createUser(admin);
  application = await registerClient(admin, "Test application");
  otherApplication = await registerClient(admin, "Other application");
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await removeClient(admin, application);
  await removeClient(admin, otherApplication);
  await deleteUser(admin, user);
  await admin.end();
});

async function messageFor(email: string, withPassword: string) {
  const form = new FormData();
  form.set("email", email);
  form.set("password", withPassword);
  return (await signIn(null, form))?.message;
}

it("creates no account through the authentication API", async () => {
  const email = "visitor@example.test";
  const attempts = await Promise.all([
    connect().auth.signUp({ email, password: "a-Long-password-1" }),
    connect().auth.signInWithOtp({ email }),
    connect().auth.signInAnonymously(),
  ]);
  for (const { error } of attempts) expect(error).not.toBeNull();
  expect(await admin`select id from auth.users where email = ${email} or is_anonymous`).toEqual([]);
});

it("answers every failed sign-in with the same message", async () => {
  const blocked = await createUser(admin);
  const unconfirmed = await createUser(admin);
  await admin`update auth.users set banned_until = now() + interval '1 day' where id = ${blocked.id}`;
  await admin`update auth.users set email_confirmed_at = null where id = ${unconfirmed.id}`;

  const messages = [
    await messageFor("nobody@example.test", password),
    await messageFor("not an email", password),
    await messageFor(user.email, "wrong-password"),
    await messageFor(blocked.email, "wrong-password"),
    await messageFor(blocked.email, password),
    await messageFor(unconfirmed.email, "wrong-password"),
    await messageFor(unconfirmed.email, password),
  ];
  await deleteUser(admin, blocked);
  await deleteUser(admin, unconfirmed);
  expect(new Set(messages)).toEqual(new Set(["Wrong email or password."]));
});

it.each([
  [429, "over_request_rate_limit"],
  [500, "unexpected_failure"],
  [401, "bad_api_key"],
])("hides the cause when the service answers %i", async (status, code) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ code: status, error_code: code, msg: "internal text" }, { status }),
  );
  expect(await messageFor(user.email, password)).toBe("Sign-in does not work right now. Try again later.");
  expect(JSON.stringify(log.mock.calls)).not.toContain(user.email);
});

it("refuses unknown applications and changed return addresses", async () => {
  const registration = await fetch(`${auth}/oauth/clients/register`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ client_name: "Claude", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] }),
  });
  expect(registration.status).toBe(403);

  const attempts = [
    await startConnection("c0000000-0000-4000-8000-000000000001"),
    await startConnection(application, "http://127.0.0.1:9999/other"),
    await startConnection(application, "https://evil.example/callback"),
  ];
  for (const { response, location } of attempts) {
    expect(response.status).toBe(400);
    expect(location).toBeNull();
  }
});

it("does not let a connection take over the account or approve other applications", async () => {
  const { accessToken, refreshToken } = await connectApplication(user.client, application);
  // The token works, so the refusals below are about what it may do.
  expect((await callAuth("GET", "/user", accessToken)).status).toBe(200);

  const { requestId } = await startConnection(otherApplication);
  await user.client.auth.oauth.getAuthorizationDetails(requestId);
  const attempts: [string, string, unknown?][] = [
    ["PUT", "/user", { password: "a-New-password-1" }],
    ["PUT", "/user", { password: "a-New-password-1", current_password: password }],
    ["PUT", "/user", { email: "taken-over@example.test" }],
    ["PUT", "/user", { data: { name: "Changed" } }],
    ["GET", "/reauthenticate"],
    ["POST", "/factors", { factor_type: "totp", friendly_name: "phone" }],
    ["POST", "/logout?scope=global"],
    ["GET", "/user/oauth/grants"],
    ["DELETE", `/user/oauth/grants?client_id=${application}`],
    ["GET", `/oauth/authorizations/${requestId}`],
    ["POST", `/oauth/authorizations/${requestId}/consent`, { action: "approve" }],
  ];
  for (const [method, path, body] of attempts) {
    const { status } = await callAuth(method, path, accessToken, body);
    expect({ method, path, status }).toEqual({ method, path, status: 403 });
  }

  // The normal endpoint would return a token that is not marked as one of an application.
  const swap = await fetch(`${auth}/token?grant_type=refresh_token`, {
    method: "POST",
    headers: { apikey: publishableKey, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  expect(swap.status).toBe(400);

  const { error } = await connect().auth.signInWithPassword({ email: user.email, password });
  expect(error).toBeNull();
});

it("cannot renew access after the user disconnects", async () => {
  const { refreshToken } = await connectApplication(user.client, otherApplication);
  const renewed = await refresh(otherApplication, refreshToken);
  expect(renewed.status).toBe(200);

  const { error } = await user.client.auth.oauth.revokeGrant({ clientId: otherApplication });
  expect(error).toBeNull();
  expect((await refresh(otherApplication, renewed.body.refresh_token)).status).toBe(400);
});
