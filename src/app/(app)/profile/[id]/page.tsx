import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toInput } from "@/lib/profile/present";
import { readFact } from "@/lib/profile/read";
import { DeleteFact } from "../delete-fact";
import { FactPage } from "../fact-page";

export const metadata: Metadata = { title: "Edit a fact" };

export default async function EditFactPage({ params }: PageProps<"/profile/[id]">) {
  const fact = await readFact((await params).id);
  // The same answer for a malformed, an unknown and a foreign id.
  if (!fact) notFound();

  return (
    <FactPage
      title="Edit a fact"
      id={fact.id}
      fact={toInput(fact)}
      saving={
        fact.confirmed_at
          ? "Saving confirms the fact. If it changed, analyses that cite it will say so."
          : "This fact is not confirmed yet, so Claude does not see it. Saving confirms it."
      }
    >
      <section className="card items-start">
        <h2 className="text-heading font-medium">Delete</h2>
        <p className="text-muted">Analyses that cite it stay, but lose this evidence.</p>
        <DeleteFact id={fact.id} title={fact.title} />
      </section>
    </FactPage>
  );
}
