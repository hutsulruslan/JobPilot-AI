"use client";

import { Check } from "lucide-react";
import { useActionState } from "react";
import { button } from "@/components/button";
import { confirmFact } from "@/lib/profile/actions";
import type { FactInput } from "@/lib/profile/schema";
import { stayOnFailure } from "@/components/stay-on-failure";

export function ConfirmButton({ id, fact }: { id: string; fact: FactInput }) {
  const [state, formAction, pending] = useActionState(stayOnFailure(() => confirmFact(id, fact)), null);

  return (
    <form action={formAction} className="flex flex-col items-start gap-2 pt-2.5">
      <button disabled={pending} aria-label={`Confirm ${fact.title}`} className={button.secondary}>
        <Check size={18} strokeWidth={1.6} />
        Confirm
      </button>
      <p role="alert" className="empty:hidden">{state?.message}</p>
    </form>
  );
}
