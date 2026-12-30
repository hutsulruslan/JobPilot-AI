/**
 * The public address of this environment. It never comes from the Host header, which the caller
 * controls: a client that asks where to sign in must not receive an address of someone's choice.
 */
export function getAppUrl() {
  const { VERCEL, VERCEL_PROJECT_PRODUCTION_URL, PORT } = process.env;
  if (VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${VERCEL_PROJECT_PRODUCTION_URL}`);
  if (VERCEL) throw new Error("Vercel does not expose its system environment variables to this project.");
  return new URL(`http://localhost:${PORT || 3000}`);
}
