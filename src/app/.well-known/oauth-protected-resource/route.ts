import { describeEndpoint } from "@/lib/mcp/discovery";

// Clients that ignore the pointer in the 401 answer may look here as well.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(describeEndpoint());
}
