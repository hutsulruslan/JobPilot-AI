// Checks the public side of a deployed JobPilot: node scripts/check-deployment.mjs https://...
// It only reads, and needs no secret. The publishable key of Supabase is public by design.
const [address] = process.argv.slice(2);
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
if (!address || !publishableKey) {
  console.error("Usage: SUPABASE_PUBLISHABLE_KEY=... node scripts/check-deployment.mjs <address of the app>");
  process.exit(1);
}

const app = new URL(address).origin;
const isLocal = ["localhost", "127.0.0.1"].includes(new URL(app).hostname);
const discoveryUrl = `${app}/.well-known/oauth-protected-resource/api/mcp`;

const get = (url, headers = {}) =>
  fetch(url, { headers, redirect: "manual", signal: AbortSignal.timeout(15_000) });

async function getJson(url, headers) {
  const response = await get(url, headers);
  if (response.status !== 200) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

function equal(actual, expected, what) {
  if (actual !== expected) throw new Error(`${what} is ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
}

function contains(text, part, what) {
  if (!text?.includes(part)) throw new Error(`${what} is ${JSON.stringify(text)}, expected to contain ${part}`);
}

async function authService() {
  const { authorization_servers: services } = await getJson(discoveryUrl);
  const service = new URL(services[0]);
  if (!isLocal) equal(service.protocol, "https:", "The protocol of the sign-in service");
  return service.href;
}

const checks = {
  "The home page asks a visitor to sign in": async () => {
    const response = await get(`${app}/`);
    equal(response.status, 307, "The status");
    equal(new URL(response.headers.get("location"), app).href, `${app}/login`, "The redirect");
  },
  "The MCP endpoint refuses a visitor and points to the discovery document": async () => {
    const response = await get(`${app}/api/mcp`);
    equal(response.status, 401, "The status");
    contains(response.headers.get("www-authenticate"), `resource_metadata="${discoveryUrl}"`, "WWW-Authenticate");
  },
  "The discovery document names this endpoint": async () => {
    equal((await getJson(discoveryUrl)).resource, `${app}/api/mcp`, "The resource");
  },
  "The sign-in service names itself, supports PKCE and refuses self-registration": async () => {
    const service = await authService();
    const metadata = await getJson(`${service}/.well-known/openid-configuration`);
    equal(metadata.issuer, service, "The issuer");
    contains(metadata.code_challenge_methods_supported, "S256", "The list of PKCE methods");
    equal(metadata.registration_endpoint, undefined, "The registration endpoint");
  },
  "Tokens are signed with an asymmetric key": async () => {
    const { keys } = await getJson(`${await authService()}/.well-known/jwks.json`);
    if (!keys.length) throw new Error("The sign-in service publishes no key");
  },
  "Nobody can create an account": async () => {
    const settings = await getJson(`${await authService()}/settings`, { apikey: publishableKey });
    equal(settings.disable_signup, true, "disable_signup");
    equal(settings.external.anonymous_users, false, "Anonymous sign-in");
  },
  "Pages carry the protective headers and a new nonce each time": async () => {
    const [first, second] = [await get(`${app}/login`), await get(`${app}/login`)];
    const policy = first.headers.get("content-security-policy");
    const nonces = [first, second].map((page) => {
      equal(page.status, 200, "The status of the sign-in page");
      return page.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1];
    });
    for (const rule of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) {
      contains(policy, rule, "Content-Security-Policy");
    }
    if (/unsafe-(inline|eval)/.test(policy)) throw new Error("Content-Security-Policy allows unsafe code");
    if (!nonces[0] || !nonces[1]) throw new Error("Content-Security-Policy has no nonce");
    if (nonces[0] === nonces[1]) throw new Error("The nonce is not new");
    equal(first.headers.get("x-frame-options"), "DENY", "X-Frame-Options");
    equal(first.headers.get("x-content-type-options"), "nosniff", "X-Content-Type-Options");
    equal(first.headers.get("referrer-policy"), "same-origin", "Referrer-Policy");
    contains(first.headers.get("permissions-policy"), "camera=()", "Permissions-Policy");
    if (!isLocal) contains(first.headers.get("strict-transport-security"), "max-age=", "Strict-Transport-Security");
  },
};

if (isLocal) {
  console.log("skip  Plain HTTP is not served (a local address has no HTTPS)");
} else {
  checks["Plain HTTP is not served"] = async () => {
    equal(new URL(app).protocol, "https:", "The protocol of the app");
    const response = await get(`${app.replace("https:", "http:")}/login`);
    if (response.status !== 301 && response.status !== 308) throw new Error(`HTTP answered ${response.status}`);
    contains(response.headers.get("location"), `${app}/`, "The redirect");
  };
}

for (const [name, check] of Object.entries(checks)) {
  try {
    await check();
    console.log(`ok    ${name}`);
  } catch (error) {
    // `fetch` hides the reason in the cause.
    console.error(`FAIL  ${name}: ${error.message}${error.cause ? ` (${error.cause.message})` : ""}`);
    process.exitCode = 1;
  }
}
