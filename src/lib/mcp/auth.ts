import { OAuthError, OAuthErrorCode, type OAuthTokenVerifier } from "@modelcontextprotocol/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { getSupabaseEnv } from "@/lib/supabase/env";

const stateless = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/** Accepts only access tokens that this Supabase project issued to a signed-in user. */
export const tokenVerifier: OAuthTokenVerifier = {
  async verifyAccessToken(token) {
    const { url, publishableKey } = getSupabaseEnv();
    const supabase = createClient(url, publishableKey, { auth: stateless });

    // Checks the signature and the expiry.
    const { data } = await supabase.auth.getClaims(token).catch(() => ({ data: null }));
    const claims = data?.claims;
    if (!claims?.sub || claims.role !== "authenticated") {
      throw new OAuthError(OAuthErrorCode.InvalidToken, "The access token is invalid or expired.");
    }

    return { token, clientId: claims.sub, scopes: [], expiresAt: claims.exp };
  },
};

/** Database client that acts as the owner of the token, so RLS applies to every query. */
export function connectAsUser(token: string) {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient<Database>(url, publishableKey, {
    auth: stateless,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

export type UserDatabase = ReturnType<typeof connectAsUser>;
