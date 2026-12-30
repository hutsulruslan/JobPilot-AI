import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../src/lib/supabase/database.types";
import { publishableKey, url, type Admin } from "./local";

export const auth = `${url}/auth/v1`;

/** Nothing listens there. The tests only read the address or answer in its place. */
export const loopbackReturn = "http://127.0.0.1:9999/callback";

/** Registers a public client, as the maintainer does for Claude. Delete it with removeClient. */
export async function registerClient(admin: Admin, name: string, returnAddress = loopbackReturn) {
  const id = randomUUID();
  await admin`
    insert into auth.oauth_clients (
      id, client_secret_hash, registration_type, redirect_uris, grant_types, client_name, client_type,
      token_endpoint_auth_method
    ) values (
      ${id}, '', 'manual', ${returnAddress}, 'authorization_code,refresh_token', ${name}, 'public', 'none'
    )`;
  return id;
}

export async function removeClient(admin: Admin, id: string | undefined) {
  if (id) await admin`delete from auth.oauth_clients where id = ${id}`;
}

/** Starts a connection as an application would, and returns where Auth sends the user. */
export async function startConnection(clientId: string, returnAddress = loopbackReturn) {
  const verifier = randomBytes(32).toString("base64url");
  const query = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: returnAddress,
    state: "test-state",
    scope: "email",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  });
  const response = await fetch(`${auth}/oauth/authorize?${query}`, { redirect: "manual" });
  const location = response.headers.get("location");
  const requestId = location && new URL(location).searchParams.get("authorization_id");
  return { response, location, requestId: requestId ?? "", verifier };
}

/** Exchanges the code that the user brought back for tokens. */
export function exchange(clientId: string, verifier: string, code: string, returnAddress = loopbackReturn) {
  return requestToken({
    grant_type: "authorization_code",
    client_id: clientId,
    redirect_uri: returnAddress,
    code,
    code_verifier: verifier,
  });
}

export function refresh(clientId: string, refreshToken: string) {
  return requestToken({ grant_type: "refresh_token", client_id: clientId, refresh_token: refreshToken });
}

async function requestToken(form: Record<string, string>) {
  const response = await fetch(`${auth}/oauth/token`, { method: "POST", body: new URLSearchParams(form) });
  return { status: response.status, body: await response.json() };
}

/** Connects an application without the website: the user approves through the Auth API. */
export async function connectApplication(client: SupabaseClient<Database>, clientId: string) {
  const { requestId, verifier } = await startConnection(clientId);
  await client.auth.oauth.getAuthorizationDetails(requestId);
  const { data, error } = await client.auth.oauth.approveAuthorization(requestId);
  if (error) throw error;
  const { body } = await exchange(clientId, verifier, new URL(data.redirect_url).searchParams.get("code") ?? "");
  return { accessToken: body.access_token as string, refreshToken: body.refresh_token as string };
}

/** Calls the Auth API the way someone with a stolen token would. */
export function callAuth(method: string, path: string, token: string, body?: unknown) {
  return fetch(`${auth}${path}`, {
    method,
    headers: { apikey: publishableKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
