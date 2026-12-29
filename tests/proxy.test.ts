import { NextRequest } from "next/server";
import { unstable_doesMiddlewareMatch as doesProxyMatch } from "next/experimental/testing/server";
import { expect, it } from "vitest";
import { config, proxy } from "../src/proxy";

const covers = (url: string) => doesProxyMatch({ config, nextConfig: {}, url });

it("leaves the MCP endpoint alone, so that it can answer 401 itself", () => {
  expect(covers("/api/mcp")).toBe(false);
});

it.each(["/", "/login", "/vacancies", "/api", "/api/mcp-admin", "/api/mcp/other"])("covers %s", (url) => {
  expect(covers(url)).toBe(true);
});

it("sends signed-out visitors to the login page", async () => {
  const response = await proxy(new NextRequest("http://localhost:3000/"));
  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe("http://localhost:3000/login");
});
