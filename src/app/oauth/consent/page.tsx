import Link from "next/link";
import { redirect } from "next/navigation";
import { button } from "@/components/button";
import { SimplePage } from "@/components/simple-page";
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
      <SimplePage title="Connect again?">
        <p>
          You already approved the application at <strong>{returnUrl.host}</strong> for the account{" "}
          <strong>{session.claims.email}</strong>.
        </p>
        <p>Continue only if you started this connection yourself just now.</p>
        <div className="flex flex-wrap gap-2">
          <a href={returnUrl.href} rel="noreferrer" className={button.primary}>
            Continue to {returnUrl.host}
          </a>
          <Link href="/" className={button.secondary}>
            Cancel
          </Link>
        </div>
      </SimplePage>
    );
  }

  return (
    <SimplePage title="Connect an application to JobPilot?">
      <dl className="flex flex-col gap-1 rounded-card bg-surface p-4">
        <dt className="text-small text-muted">Application, as it calls itself</dt>
        <dd className="font-medium">
          <bdi>{displayName(request.client.name)}</bdi>
        </dd>
        <dt className="text-small text-muted">Access is sent to</dt>
        <dd className="font-medium">{returnUrl.host}</dd>
        <dt className="text-small text-muted">Your account</dt>
        <dd className="font-medium">{request.user.email}</dd>
      </dl>
      <section>
        <h2 className="text-heading font-medium">It will be able to</h2>
        <ul className="list-disc pl-6">
          <li>see your email address</li>
          <li>read your whole profile, your search criteria, all vacancies, analyses, searches and runs</li>
          <li>start searches and add vacancies</li>
          <li>let JobPilot look for vacancies at djinni.co, which receives the search words</li>
          <li>start analysis runs and save their results</li>
        </ul>
      </section>
      <section>
        <h2 className="text-heading font-medium">It will not be able to</h2>
        <ul className="list-disc pl-6">
          <li>change your profile or search criteria, or delete anything</li>
          <li>change your email or password</li>
        </ul>
      </section>
      <p>Approve only if you started this connection yourself. You can disconnect it later on the Connections page.</p>
      <DecisionForm requestId={requestId} />
    </SimplePage>
  );
}

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <SimplePage title="Nothing was connected">
      <p>{children} Start the connection again from the application.</p>
      <Link href="/">Go to the home page</Link>
    </SimplePage>
  );
}
