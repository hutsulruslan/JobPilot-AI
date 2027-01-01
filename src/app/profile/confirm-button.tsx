"use client";

import { useActionState } from "react";
import { button } from "@/components/button";
import { confirmFact } from "@/lib/profile/actions";
import type { FactInput } from "@/lib/profile/schema";
import { stayOnFailure } from "./stay-on-failure";

export function ConfirmButton({ id, fact }: { id: string; fact: FactInput }) {
  const [state, formAction, pending] = useActionState(stayOnFailure(() => confirmFact(id, fact)), null);

  return (
    <form action={formAction} className="mt-2 flex flex-col items-start gap-2">
      <button disabled={pending} aria-label={`Confirm ${fact.title}`} className={button.secondary}>
        Confirm
      </button>
      <p role="alert" className="empty:hidden">{state?.message}</p>
    </form>
  );
}
