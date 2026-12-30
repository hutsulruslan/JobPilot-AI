"use client";

import { useActionState } from "react";
import { decide } from "@/lib/connections/actions";

export function DecisionForm({ requestId }: { requestId: string }) {
  const [state, formAction, pending] = useActionState(decide, null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="authorization_id" value={requestId} />
      <p role="status">{state?.message}</p>
      <div className="flex gap-2">
        <button name="decision" value="approve" disabled={pending} className="border px-4 py-2">
          Approve
        </button>
        <button name="decision" value="deny" disabled={pending} className="border px-4 py-2">
          Deny
        </button>
      </div>
    </form>
  );
}
