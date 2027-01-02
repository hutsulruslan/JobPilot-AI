"use client";

import { RotateCw } from "lucide-react";
import { useActionState } from "react";
import { button } from "@/components/button";
import { stayOnFailure } from "@/components/stay-on-failure";
import { toast } from "@/components/toast";
import { requestAnalysis } from "@/lib/vacancies/actions";

export function AskAgain({ id }: { id: string }) {
  const [state, formAction, isPending] = useActionState(async (previous: { message: string } | null) => {
    const answer = await stayOnFailure(() => requestAnalysis(id))(previous, null);
    if (!answer) {
      toast("New analysis planned");
      // This button disappears, and the focus must not get lost with it.
      document.getElementById("decision")?.focus({ preventScroll: true });
    }
    return answer;
  }, null);

  return (
    <form action={formAction} className="flex flex-col items-start gap-2">
      <button disabled={isPending} className={button.secondary}>
        <RotateCw size={18} strokeWidth={1.6} />
        Ask for a new analysis
      </button>
      <p role="alert" className="empty:hidden">
        {state?.message}
      </p>
    </form>
  );
}
