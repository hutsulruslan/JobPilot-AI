import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { POST } from "../../src/app/api/mcp/route";
import { single } from "./local";

export const endpoint = new URL("http://localhost:3000/api/mcp");

/** A real MCP client that calls the route handler directly. No running server needed. */
export async function connectClient(token: string) {
  const mcp = new Client({ name: "tests", version: "1.0.0" });
  await mcp.connect(
    new StreamableHTTPClientTransport(endpoint, {
      requestInit: { headers: { Authorization: `Bearer ${token}` } },
      fetch: async (input, init) => POST(new Request(input, init)),
    }),
  );
  return mcp;
}

export async function callTool(mcp: Client, name: string, args: Record<string, unknown> = {}) {
  const result = await mcp.callTool({ name, arguments: args });
  const content = single(result.content as { text: string }[]);
  return { isError: result.isError ?? false, body: JSON.parse(content.text) };
}
