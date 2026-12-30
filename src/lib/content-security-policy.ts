/**
 * Lets the browser run only scripts that carry this page's nonce, which Next.js adds to its own.
 * An injected script does not know the nonce.
 */
export function createContentSecurityPolicy() {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  // `next dev` shows errors with eval and adds styles without a nonce.
  const isDevelopment = process.env.NODE_ENV === "development";

  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDevelopment ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${isDevelopment ? "'unsafe-inline'" : `'nonce-${nonce}'`}`,
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    // Without JavaScript the approval form is answered with a redirect to Claude, and browsers
    // apply this rule to that redirect too.
    "form-action 'self' https://claude.ai",
    "frame-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
}
