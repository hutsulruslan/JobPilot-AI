import { createMcpHandler, requireBearerAuth } from "@modelcontextprotocol/server";
import { connectAsUser, tokenVerifier } from "@/lib/mcp/auth";
import { getDiscoveryUrl } from "@/lib/mcp/discovery";
import { createJobPilotServer } from "@/lib/mcp/server";

async function handle(request: Request) {
  // A refusal tells the client where to find out how to sign in.
  const authenticate = requireBearerAuth({ verifier: tokenVerifier, resourceMetadataUrl: getDiscoveryUrl() });
  const auth = await authenticate(request);
  if (auth instanceof Response) return auth;

  // A new server for each request: serverless functions keep no reliable memory.
  // Without subscriptions: an open stream would hold a serverless function until it times out.
  const handler = createMcpHandler(() => createJobPilotServer(connectAsUser(auth.token)), { maxSubscriptions: 0 });
  return handler.fetch(request, { authInfo: auth });
}

export { handle as GET, handle as POST, handle as DELETE };
