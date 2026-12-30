/** The path that Supabase Auth sends the user to. The same value is set as `authorization_url_path`. */
export const consentPath = "/oauth/consent";

/**
 * Returns the id of a connection request, or null if it cannot be one. Only this id travels through
 * the sign-in page, never an address, so a link to that page cannot name another place to return to.
 */
export function parseRequestId(value: unknown) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value) ? value : null;
}

export function consentUrl(requestId: string) {
  return `${consentPath}?authorization_id=${requestId}`;
}

/** The application chose this name itself, so remove what could disguise it or fill the page. */
export function displayName(name: string | undefined) {
  const visible = (name ?? "").replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim();
  if (!visible) return "Unnamed application";
  return visible.length > 60 ? `${visible.slice(0, 60)}…` : visible;
}

/**
 * Supabase Auth returns only to an address registered for the application. This refuses schemes that
 * someone could still register by mistake, such as one that opens an app on the user's device.
 */
export function parseReturnUrl(address: string) {
  const url = URL.parse(address);
  const isLoopback = url?.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname);
  return url && (url.protocol === "https:" || isLoopback) ? url : null;
}
