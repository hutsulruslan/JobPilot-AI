import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // The MCP endpoint checks its own bearer token and must answer 401, not redirect.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/mcp$).*)"],
};
