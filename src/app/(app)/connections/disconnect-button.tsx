"use client";

import { useActionState, useId, useRef } from "react";
import { button } from "@/components/button";
import { dialog as dialogClasses } from "@/components/dialog";
import { stayOnFailure } from "@/components/stay-on-failure";
import { disconnect, type ActionState } from "@/lib/connections/actions";

export function DisconnectButton({ clientId, name }: { clientId: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  const id = useId();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(stayOnFailure(disconnect), null);

  function ask() {
    dialog.current?.showModal();
    // The safe choice gets the focus, although it stands second.
    keep.current?.focus();
  }

  return (
    <>
      <button type="button" onClick={ask} aria-label={`Disconnect ${name}`} className={button.danger}>
        Disconnect
      </button>
      {/* The browser keeps the focus inside, closes it with Esc and returns the focus to the button above. */}
      <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} className={dialogClasses}>
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="client_id" value={clientId} />
          <h2 id={`${id}-title`} className="text-heading font-medium">
            Disconnect <bdi>{name}</bdi>?
          </h2>
          <p id={`${id}-text`} className="text-muted">
            Its searches and analysis runs stop. Access that is already open ends within one hour. Your facts, vacancies
            and analyses stay.
          </p>
          <p role="alert" className="empty:hidden">{state?.message}</p>
          <div className="flex flex-wrap gap-2">
            <button disabled={pending} className={button.danger}>
              Disconnect
            </button>
            <button ref={keep} type="button" onClick={() => dialog.current?.close()} className={button.secondary}>
              Keep connected
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
