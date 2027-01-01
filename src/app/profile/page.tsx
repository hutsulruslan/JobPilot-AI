import type { Metadata } from "next";
import Link from "next/link";
import { button } from "@/components/button";
import { formatPeriod, toInput } from "@/lib/profile/present";
import { readFacts, type Fact } from "@/lib/profile/read";
import { kinds, type Kind } from "@/lib/profile/schema";
import { ConfirmButton } from "./confirm-button";
import { kindNames } from "./kind-names";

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

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-title font-medium">Profile</h1>
        {facts.length > 0 && (
          <Link href="/profile/new" prefetch={false} className={button.primary}>
            Add a fact
          </Link>
        )}
      </div>
      <p className="text-muted">
        Your career facts are the evidence in every analysis. Connected assistants read confirmed facts only, and
        cannot change any.
      </p>
      {facts.length === 0 && (
        <section className="flex flex-col items-start gap-4 rounded-card bg-surface p-4">
          <h2 className="text-heading font-medium">No facts yet</h2>
          <p>Vacancies cannot be analyzed without confirmed facts. Start with your current job or a skill.</p>
          <Link href="/profile/new" prefetch={false} className={button.primary}>
            Add the first fact
          </Link>
        </section>
      )}
      <Group name="Not confirmed" facts={unconfirmed}>
        <p>Assistants do not see these facts. Check each one, and confirm it if it is true.</p>
      </Group>
      {kinds.map((kind) => (
        <Group key={kind} name={headings[kind]} facts={facts.filter((fact) => fact.confirmed_at && fact.kind === kind)} />
      ))}
    </>
  );
}

function Group({ name, facts, children }: { name: string; facts: Fact[]; children?: React.ReactNode }) {
  if (facts.length === 0) return null;
  const id = `group-${name.toLowerCase().replace(" ", "-")}`;

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-heading font-medium">
        {name}
      </h2>
      {children}
      <ul className="flex flex-col gap-3">
        {facts.map((fact) => (
          // After saving, the address names the fact. The margin keeps it clear of the fixed header.
          <li key={fact.id} id={`fact-${fact.id}`} className="flex scroll-mt-20 flex-col gap-1 rounded-card bg-surface p-4">
            <div className="flex items-start justify-between gap-4">
              <h3 dir="auto" className="outside-text min-w-0 font-medium">
                {fact.title}
              </h3>
              <Link
                href={`/profile/${fact.id}`}
                prefetch={false}
                aria-label={`Edit ${fact.title}`}
                className="-my-2.5 inline-flex min-h-11 shrink-0 items-center"
              >
                Edit
              </Link>
            </div>
            <Description fact={fact} />
            {fact.details && (
              <p dir="auto" className="outside-text">
                {fact.details}
              </p>
            )}
            {!fact.confirmed_at && <ConfirmButton id={fact.id} fact={toInput(fact)} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The period, and for an unconfirmed fact also the kind, which its group does not tell. */
function Description({ fact }: { fact: Fact }) {
  const parts = [!fact.confirmed_at && kindNames[fact.kind], formatPeriod(fact)].filter(Boolean);
  return parts.length > 0 && <p className="text-small text-muted">{parts.join(", ")}</p>;
}
