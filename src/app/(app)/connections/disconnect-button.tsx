"use client";

import { useActionState } from "react";
import { button } from "@/components/button";
import { disconnect } from "@/lib/connections/actions";

export function DisconnectButton({ clientId, name }: { clientId: string; name: string }) {
  const [state, formAction, pending] = useActionState(disconnect, null);

  return (
    <form action={formAction}>
      <input type="hidden" name="client_id" value={clientId} />
      <button disabled={pending} aria-label={`Disconnect ${name}`} className={button.danger}>
        Disconnect
      </button>
      <p role="status" className="empty:hidden">{state?.message}</p>
    </form>
  );
}
