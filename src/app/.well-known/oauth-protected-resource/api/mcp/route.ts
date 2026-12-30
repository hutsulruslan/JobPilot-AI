import { describeEndpoint } from "@/lib/mcp/discovery";

// Read the address when asked, not at build time.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(describeEndpoint());
}
