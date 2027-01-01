import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import Link from "next/link";
import { button } from "@/components/button";
import { KindIcon } from "@/components/kind-icon";
import { Page } from "@/components/page";
import { describeFact, toInput } from "@/lib/profile/present";
import { readFacts, type Fact } from "@/lib/profile/read";
import { kinds, type Kind } from "@/lib/profile/schema";
import { ConfirmButton } from "./confirm-button";

export const metadata: Metadata = { title: "Profile" };

const headings: Record<Kind, string> = {
  experience: "Experience",
  project: "Projects",
  skill: "Skills",
  education: "Education",
  language: "Languages",
};

export default async function ProfilePage() {
  const facts = await readFacts();
  const unconfirmed = facts.filter((fact) => !fact.confirmed_at);
  const groups = kinds
    .map((kind) => ({ kind, facts: facts.filter((fact) => fact.confirmed_at && fact.kind === kind) }))
    .filter((group) => group.facts.length > 0);
  const add = (
    <Link href="/profile/new" prefetch={false} className={button.primary}>
      Add a fact
    </Link>
  );

  return (
    <Page title="Profile" action={facts.length > 0 && add}>
      <p className="text-muted">
        Only confirmed facts can prove a match. Connected assistants read confirmed facts only, and cannot change them.
      </p>
      {facts.length === 0 ? (
        <section className="flex max-w-[52ch] flex-col items-start gap-3 py-9">
          <UserRound size={28} strokeWidth={1.6} className="text-muted" />
          <h2 className="text-heading font-medium">No facts yet</h2>
          <p className="text-muted">
            Vacancies cannot be analyzed without confirmed facts. Start with your current job or a skill.
          </p>
          {add}
        </section>
      ) : (
        <div className={unconfirmed.length > 0 ? "beside" : undefined}>
          {/* First in the page, because it waits for the user. With room for two columns it stands on the right. */}
          {unconfirmed.length > 0 && (
            <section aria-labelledby="unconfirmed" className="card columns:order-last">
              <h2 id="unconfirmed" className="text-heading font-medium">
                Not confirmed
              </h2>
              <p className="text-small text-muted">Claude does not see these. Confirm what is true.</p>
              <FactList facts={unconfirmed} Title="h3" />
            </section>
          )}
          <section aria-labelledby="confirmed" className="card">
            <h2 id="confirmed" className="text-heading font-medium">
              Confirmed
            </h2>
            {groups.length === 0 && <p className="text-muted">Nothing yet, so vacancies cannot be analyzed.</p>}
            {groups.map(({ kind, facts }) => (
              <section key={kind} aria-labelledby={`group-${kind}`} className="not-first-of-type:border-t not-first-of-type:border-line not-first-of-type:pt-3">
                <h3 id={`group-${kind}`} className="text-small font-medium text-muted">
                  {headings[kind]}
                </h3>
                <FactList facts={facts} Title="h4" />
              </section>
            ))}
          </section>
        </div>
      )}
    </Page>
  );
}

function FactList({ facts, Title }: { facts: Fact[]; Title: "h3" | "h4" }) {
  return (
    <ul>
      {facts.map((fact) => (
        // After saving, the address names the fact.
        <li key={fact.id} id={`fact-${fact.id}`} className="flex scroll-mt-4 items-start gap-2.5 border-line py-3 not-first:border-t">
          <KindIcon kind={fact.kind} />
          <div className="min-w-0 flex-1">
            <Title dir="auto" className="outside-text leading-[1.35] font-medium">
              {fact.title}
            </Title>
            <p className="text-small text-muted">{describeFact(fact)}</p>
            {fact.details && (
              <p dir="auto" className="outside-text pt-1">
                {fact.details}
              </p>
            )}
            {!fact.confirmed_at && <ConfirmButton id={fact.id} fact={toInput(fact)} />}
          </div>
          <Link
            href={`/profile/${fact.id}`}
            prefetch={false}
            aria-label={`Edit ${fact.title}`}
            className="-my-2.75 inline-flex min-h-11 shrink-0 items-center"
          >
            Edit
          </Link>
        </li>
      ))}
    </ul>
  );
}
