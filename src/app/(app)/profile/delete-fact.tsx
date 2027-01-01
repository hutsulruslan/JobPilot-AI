"use client";

import { useActionState, useRef } from "react";
import { button } from "@/components/button";
import { deleteFact } from "@/lib/profile/actions";
import { stayOnFailure } from "./stay-on-failure";

export function DeleteFact({ id, title }: { id: string; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, formAction, pending] = useActionState(stayOnFailure(() => deleteFact(id)), null);

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} className={button.danger}>
        Delete this fact
      </button>
      {/* The browser keeps the focus inside, closes it with Esc and returns the focus to the button above. */}
      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        className="m-auto w-[min(27.5rem,calc(100vw-2rem))] rounded-dialog border border-line bg-surface p-6 text-ink shadow-float backdrop:animate-appear open:animate-appear backdrop:bg-black/60"
      >
        <form action={formAction} className="flex flex-col gap-3">
          <h2 id="delete-title" className="text-heading font-medium">
            Delete this fact?
          </h2>
          <div id="delete-text" className="flex flex-col gap-3">
            <p dir="auto" className="outside-text font-medium">
              {title}
            </p>
            <p className="text-muted">
              This is final. Analyses that cite it will say that the evidence is no longer available.
            </p>
          </div>
          <p role="alert" className="empty:hidden">{state?.message}</p>
          <div className="flex flex-wrap gap-2">
            {/* First, so that it gets the focus: the safe choice. */}
            <button type="button" onClick={() => dialog.current?.close()} className={button.secondary}>
              Cancel
            </button>
            <button disabled={pending} className={button.danger}>
              Delete
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
