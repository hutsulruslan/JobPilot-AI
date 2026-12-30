import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../src/app/.well-known/oauth-protected-resource/api/mcp/route";
import { POST } from "../src/app/api/mcp/route";
import { displayName, parseRequestId, parseReturnUrl } from "../src/lib/connections/request";

afterEach(() => {
  vi.unstubAllEnvs();
});

it("accepts only an id where a connection request is named", () => {
  expect(parseRequestId("7ck7gjqy2242yp7hgon22xurz7adkapu")).toBe("7ck7gjqy2242yp7hgon22xurz7adkapu");
  const refused = [
    "", "//evil.example", "/\\evil.example", "https://evil.example", "%2F%2Fevil.example", "a/../..", "a&next=/x",
    "a#b", "a\n", "a".repeat(129), ["a", "b"], undefined, null,
  ];
  for (const value of refused) expect(parseRequestId(value)).toBeNull();
});

it("returns only to web addresses", () => {
  expect(parseReturnUrl("https://claude.ai/api/mcp/auth_callback?code=1")?.host).toBe("claude.ai");
  expect(parseReturnUrl("http://127.0.0.1:9999/callback")?.host).toBe("127.0.0.1:9999");
  for (const address of ["javascript:alert(1)", "data:text/html,x", "myapp://callback", "http://evil.example", "/x"]) {
    expect(parseReturnUrl(address)).toBeNull();
  }
});

it("shows the name of an application without tricks", () => {
  expect(displayName("Claude")).toBe("Claude");
  expect(displayName("Cl\u200baude\u202e\n\n  approved")).toBe("Claude approved");
  expect(displayName("a".repeat(500))).toHaveLength(61);
  for (const name of [undefined, "", " \u200b "]) expect(displayName(name)).toBe("Unnamed application");
});

describe("discovery", () => {
  const document = "/.well-known/oauth-protected-resource/api/mcp";
  const read = async () => (await GET()).json();

  async function pointer(headers: Record<string, string> = {}) {
    const response = await POST(new Request("http://evil.example/api/mcp", { method: "POST", headers }));
    expect(response.status).toBe(401);
    return /resource_metadata="([^"]*)"/.exec(response.headers.get("www-authenticate") ?? "")?.[1];
  }

  it("names the local endpoint with its port", async () => {
    vi.stubEnv("PORT", "3100");
    expect(await read()).toMatchObject({
      resource: "http://localhost:3100/api/mcp",
      authorization_servers: ["http://127.0.0.1:54321/auth/v1"],
    });
    expect(await pointer()).toBe(`http://localhost:3100${document}`);
  });

  it("names the deployed endpoint", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "staging.example.test");
    expect(await read()).toMatchObject({ resource: "https://staging.example.test/api/mcp" });
    expect(await pointer({ Authorization: "Bearer invalid" })).toBe(`https://staging.example.test${document}`);
  });

  it("ignores the address the caller claims", async () => {
    vi.stubEnv("PORT", "3100");
    const headers = { Host: "evil.example", "X-Forwarded-Host": "evil.example", Forwarded: "host=evil.example" };
    expect(await pointer(headers)).toBe(`http://localhost:3100${document}`);
  });
});
