import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { expect, it } from "vitest";
import { config, proxy } from "../src/proxy";

const covers = (url: string) => doesProxyMatch({ config, nextConfig: {}, url });

it.each([
  "/api/mcp",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-protected-resource/api/mcp",
])("leaves %s to clients without a session", (url) => {
  expect(covers(url)).toBe(false);
});

it.each([
  "/",
  "/login",
  "/oauth/consent",
  "/vacancies",
  "/api",
  "/api/mcp-admin",
  "/api/mcp/other",
  "/.well-known/other",
  "/.well-known/oauth-protected-resource/other",
])("covers %s", (url) => {
  expect(covers(url)).toBe(true);
});

it("sends signed-out visitors to the login page", async () => {
  const response = await proxy(new NextRequest("http://localhost:3000/"));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("http://localhost:3000/login");
});

const consent = "http://localhost:3000/oauth/consent?authorization_id=";

it.each([
  [`${consent}abc123`, "/login?authorization_id=abc123"],
  [`${consent}abc123&next=//evil.example`, "/login?authorization_id=abc123"],
  [`${consent}//evil.example`, "/login"],
  [`${consent}%2F%5Cevil.example`, "/login"],
  [`${consent}https%3A%2F%2Fevil.example`, "/login"],
  ["http://localhost:3000/vacancies?authorization_id=abc123", "/login"],
])("keeps only a valid connection request of %s", async (url, expected) => {
  const response = await proxy(new NextRequest(url));
  expect(response.headers.get("location")).toBe(`http://localhost:3000${expected}`);
});

it("gives every page its own nonce, which the caller cannot choose", async () => {
  const request = () =>
    new NextRequest("http://localhost:3000/login", { headers: { "Content-Security-Policy": "script-src 'nonce-mine'" } });
  const policies = [await proxy(request()), await proxy(request())].map((response) => {
    const policy = response.headers.get("content-security-policy");
    // What Next.js renders with is what the browser enforces.
    expect(response.headers.get("x-middleware-request-content-security-policy")).toBe(policy);
    return policy;
  });
  expect(policies[0]).not.toBe(policies[1]);
  expect(policies.join()).not.toContain("nonce-mine");
  expect(policies[0]).not.toContain("unsafe");
});
