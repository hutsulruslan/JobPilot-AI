import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { consentPath, parseRequestId } from "@/lib/connections/request";
import { getSupabaseEnv } from "./env";

/** Refreshes the session cookie and sends signed-out visitors to the login page. */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, publishableKey } = getSupabaseEnv();

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        // Keeps a CDN from caching one user's session for another.
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value);
        }
      },
    },
  });

  // Verifies the token signature. getSession() would trust the cookie as it is.
  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && request.nextUrl.pathname !== "/login") {
    const login = new URL("/login", request.url);
    const requestId = parseRequestId(request.nextUrl.searchParams.get("authorization_id"));
    if (request.nextUrl.pathname === consentPath && requestId) login.searchParams.set("authorization_id", requestId);

    const redirect = NextResponse.redirect(login);
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    redirect.headers.set("Cache-Control", "private, no-store");
    return redirect;
  }

  return response;
}
