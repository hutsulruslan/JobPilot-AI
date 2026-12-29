import { createMcpHandler, requireBearerAuth } from "@modelcontextprotocol/server";
import { connectAsUser, tokenVerifier } from "@/lib/mcp/auth";
import { createJobPilotServer } from "@/lib/mcp/server";

const authenticate = requireBearerAuth({ verifier: tokenVerifier });

async function handle(request: Request) {
  const auth = await authenticate(request);
  if (auth instanceof Response) return auth;

  // A new server for each request: serverless functions keep no reliable memory.
  const handler = createMcpHandler(() => createJobPilotServer(connectAsUser(auth.token)));
  return handler.fetch(request, { authInfo: auth });
}

export { handle as GET, handle as POST, handle as DELETE };
