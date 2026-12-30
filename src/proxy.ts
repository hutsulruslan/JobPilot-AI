import type { NextRequest } from "next/server";
import { createContentSecurityPolicy } from "@/lib/content-security-policy";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const policy = createContentSecurityPolicy();
  // Next.js reads the nonce from the request, the browser from the response.
  request.headers.set("Content-Security-Policy", policy);
  const response = await updateSession(request);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  // Clients without a session read these two: the MCP endpoint checks its own bearer token and must
  // answer 401, not redirect, and the discovery document tells where to get that token.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|api/mcp$|\\.well-known/oauth-protected-resource(?:/api/mcp)?$).*)",
  ],
};
