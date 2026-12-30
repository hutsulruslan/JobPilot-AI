import { getOAuthProtectedResourceMetadataUrl, type OAuthProtectedResourceMetadata } from "@modelcontextprotocol/server";
import { getAppUrl } from "@/lib/app-url";
import { getSupabaseEnv } from "@/lib/supabase/env";

const endpoint = () => new URL("/api/mcp", getAppUrl());

/** Where a client without a valid token finds the document below. */
export const getDiscoveryUrl = () => getOAuthProtectedResourceMetadataUrl(endpoint());

/** Names this endpoint and the service that issues tokens for it (RFC 9728). */
export function describeEndpoint(): OAuthProtectedResourceMetadata {
  return {
    resource: endpoint().href,
    resource_name: "JobPilot AI",
    authorization_servers: [`${getSupabaseEnv().url}/auth/v1`],
    // Clients ask for the scopes listed here. Without the list they would ask for all, also the phone number.
    scopes_supported: ["email"],
    bearer_methods_supported: ["header"],
  };
}
