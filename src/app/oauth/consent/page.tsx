import Link from "next/link";
import { redirect } from "next/navigation";
import { displayName, parseRequestId, parseReturnUrl } from "@/lib/connections/request";
import { createClient } from "@/lib/supabase/server";
import { DecisionForm } from "./decision-form";

export default async function ConsentPage({ searchParams }: PageProps<"/oauth/consent">) {
  const requestId = parseRequestId((await searchParams).authorization_id);
  if (!requestId) return <Problem>This link is incomplete.</Problem>;

  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session?.claims) redirect(`/login?authorization_id=${requestId}`);

  const { data: request, error } = await supabase.auth.oauth.getAuthorizationDetails(requestId);
  if (error) {
    const isOurFault = !error.status || error.status >= 500 || error.status === 429;
    if (isOurFault) console.error("Reading a connection request failed:", error.code, error.status);
    return isOurFault ? (
      <Problem>JobPilot could not read this request.</Problem>
    ) : (
      <Problem>This request was already used, has expired or never existed.</Problem>
    );
  }

  const returnUrl = parseReturnUrl("redirect_url" in request ? request.redirect_url : request.redirect_uri);
  if (!returnUrl) return <Problem>The application has no safe return address.</Problem>;

  // The user approved this application before, so Supabase Auth already issued a code for it. Opening
  // a page must not hand over access: someone else could have sent this link. The code works only
  // after it reaches the application, so wait for a click.
  if ("redirect_url" in request) {
    return (
      <main className="flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Connect again?</h1>
        <p>
          You already approved the application at <strong>{returnUrl.host}</strong> for the account{" "}
          <strong>{session.claims.email}</strong>.
        </p>
        <p>Continue only if you started this connection yourself just now.</p>
        <div className="flex gap-2">
          <a href={returnUrl.href} rel="noreferrer" className="border px-4 py-2">
            Continue to {returnUrl.host}
          </a>
          <Link href="/" className="border px-4 py-2">
            Cancel
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Connect an application to JobPilot?</h1>
      <dl className="flex flex-col gap-2 break-words">
        <dt>Application, as it calls itself</dt>
        <dd className="font-semibold">
          <bdi>{displayName(request.client.name)}</bdi>
        </dd>
        <dt>Access is sent to</dt>
        <dd className="font-semibold">{returnUrl.host}</dd>
        <dt>Your account</dt>
        <dd className="font-semibold">{request.user.email}</dd>
      </dl>
      <section>
        <h2 className="font-semibold">It will be able to</h2>
        <ul className="list-disc pl-6">
          <li>see your email address</li>
          <li>read your whole profile, all vacancies, analyses and runs</li>
          <li>start analysis runs and save their results</li>
        </ul>
      </section>
      <section>
        <h2 className="font-semibold">It will not be able to</h2>
        <ul className="list-disc pl-6">
          <li>change your profile or delete anything</li>
          <li>change your email or password</li>
        </ul>
      </section>
      <p>Approve only if you started this connection yourself. You can disconnect it later on the home page.</p>
      <DecisionForm requestId={requestId} />
    </main>
  );
}

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Nothing was connected</h1>
      <p>{children} Start the connection again from the application.</p>
      <Link href="/">Go to the home page</Link>
    </main>
  );
}
