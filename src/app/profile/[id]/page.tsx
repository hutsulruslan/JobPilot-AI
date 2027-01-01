import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { toInput } from "@/lib/profile/present";
import { readFact } from "@/lib/profile/read";
import { DeleteFact } from "../delete-fact";
import { FactForm } from "../fact-form";

export const metadata: Metadata = { title: "Edit a fact" };

export default async function FactPage({ params }: PageProps<"/profile/[id]">) {
  const fact = await readFact((await params).id);
  // The same answer for a malformed, an unknown and a foreign id.
  if (!fact) notFound();

  return (
    <>
      <h1 className="text-title font-medium">Edit a fact</h1>
      {!fact.confirmed_at && <p>This fact is not confirmed yet, so assistants do not see it.</p>}
      <FactForm id={fact.id} fact={toInput(fact)} />
      <div className="flex flex-col border-t border-line pt-5">
        <DeleteFact id={fact.id} title={fact.title} />
      </div>
    </>
  );
}
