"use client";

import { Bookmark, CheckCheck, CircleX, ThumbsDown, Undo2 } from "lucide-react";
import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { button } from "@/components/button";
import { field, FieldError } from "@/components/field";
import { LocalDay } from "@/components/local-time";
import { stayOnFailure } from "@/components/stay-on-failure";
import { toast } from "@/components/toast";
import { decideVacancy, type DecisionState } from "@/lib/vacancies/actions";
import type { Decision as Choice } from "@/lib/vacancies/schema";

// Without a color: color belongs to the recommendation of Claude.
const choices = [
  { value: "applied", name: "I applied", Icon: CheckCheck, says: "You marked this as applied" },
  { value: "later", name: "Later", Icon: Bookmark, says: "You put this off" },
  { value: "declined", name: "Not for me", Icon: ThumbsDown, says: "You marked this as not for you" },
] as const;

type Props = {
  id: string;
  decision: Choice | null;
  reason: string | null;
  decidedAt: string | null;
  Heading: "h2" | "h3";
  /** The link to the source. */
  children: React.ReactNode;
};

/** A decision on the home page opens the page of the vacancy. The focus then goes to the same place there. */
let focusAfterRedirect: string | null = null;

function useDecide(id: string, onSaved: (form: FormData) => void) {
  const isHome = usePathname() === "/";

  return useActionState<DecisionState, FormData>(async (previous, form) => {
    const done = () => {
      if (isHome) focusAfterRedirect = id;
      onSaved(form);
    };
    const state = await stayOnFailure(decideVacancy.bind(null, id, isHome), done)(previous, form);
    if (!state) done();
    return state;
  }, null);
}

/** The user's own answer to a vacancy. */
export function Decision({ id, decision, reason, decidedAt, Heading, children }: Props) {
  const buttons = useRef<HTMLDivElement>(null);
  const current = choices.find(({ value }) => value === decision);
  /** Buttons that were used can disappear, and the focus must not get lost with them. */
  const focusChoice = (selector: string) => buttons.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });

  const [state, formAction, isPending] = useDecide(id, (form) => {
    const saved = choices.find(({ value }) => value === form.get("decision"));
    toast(saved ? `Saved: ${saved.name}` : "Decision taken back");
    if (!saved) focusChoice("button");
  });

  useEffect(() => {
    if (focusAfterRedirect !== id) return;
    focusAfterRedirect = null;
    (buttons.current?.querySelector<HTMLElement>("[aria-pressed=true]") ?? buttons.current?.querySelector("button"))?.focus({
      preventScroll: true,
    });
  }, [id]);

  return (
    <section aria-labelledby="decision" className="card">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Heading id="decision" tabIndex={-1} className="text-heading font-medium outline-none">
          Your decision
        </Heading>
        {children}
      </div>
      <form action={formAction} aria-busy={isPending} className="flex flex-col gap-3 aria-busy:**:cursor-progress">
        <div ref={buttons} className="flex max-w-130 flex-wrap gap-2 *:flex-auto icons:grid icons:grid-cols-3">
          {choices.map(({ value, name, Icon }) => (
            <button
              key={value}
              // The current one has nothing to save.
              type={value === decision ? "button" : "submit"}
              name="decision"
              value={value}
              aria-pressed={value === decision}
              className={`${button.secondary} max-icons:gap-1.5 max-icons:px-1 max-icons:text-node aria-pressed:bg-ink aria-pressed:text-canvas`}
            >
              <Icon size={18} strokeWidth={1.6} className="shrink-0 max-icons:size-4" />
              {name}
            </button>
          ))}
        </div>
        {state?.message && (
          <p role="alert" className="flex items-start gap-2 text-fail">
            <CircleX size={16} strokeWidth={1.6} className="mt-0.75 shrink-0" />
            {state.message} {decision && "The previous one is still shown."}
          </p>
        )}
        {current && decidedAt ? (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="text-small text-muted">
              {current.says}, <LocalDay value={decidedAt} />.{decision === "declined" && " Searches will not add it again."}
            </p>
            <button name="decision" value="" className={button.quiet}>
              <Undo2 size={18} strokeWidth={1.6} />
              Take back
            </button>
          </div>
        ) : (
          <p className="text-small text-muted">JobPilot sends nothing to the employer. “I applied” records what you did there.</p>
        )}
      </form>
      {decision === "declined" && <Reason id={id} reason={reason} onSaved={() => focusChoice("[aria-pressed=true]")} />}
    </section>
  );
}

function Reason({ id, reason, onSaved }: { id: string; reason: string | null; onSaved: () => void }) {
  const [isEditing, setIsEditing] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const [state, formAction, isPending] = useDecide(id, () => {
    toast("Reason saved");
    setIsEditing(false);
    onSaved();
  });
  const errors = state?.errors;

  // The screen reader then reads the field together with its message.
  useEffect(() => {
    if (errors) input.current?.focus();
  }, [errors]);
  useEffect(() => {
    if (isEditing) input.current?.focus();
  }, [isEditing]);

  if (reason && !isEditing) {
    return (
      <div className="flex flex-col items-start gap-2.5 border-t border-line pt-3.5">
        <div className="max-w-[min(100%,40rem)]">
          <p className="text-small font-medium text-muted">Your reason</p>
          <p dir="auto" className="outside-text">
            {reason}
          </p>
        </div>
        <button type="button" onClick={() => setIsEditing(true)} className={button.secondary}>
          Edit the reason
        </button>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      // React empties a form after each submission. Here everything typed must stay.
      onReset={(event) => event.preventDefault()}
      className="flex flex-col gap-2.5 border-t border-line pt-3.5 *:max-w-160"
    >
      <input type="hidden" name="decision" value="declined" />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="reason" className="font-medium">
          Why not? (optional)
        </label>
        <textarea ref={input} {...field("reason", errors, "reason-hint")} defaultValue={reason ?? ""} rows={2} />
        <p id="reason-hint" className="text-small text-muted">
          Your Claude reads this in the next search. At most 300 characters.
        </p>
        <FieldError name="reason" errors={errors} />
      </div>
      <p role="alert" className="empty:hidden">
        {state?.message}
      </p>
      <div className="flex flex-wrap gap-2">
        <button disabled={isPending} className={button.secondary}>
          Save the reason
        </button>
        {reason && (
          <button
            type="button"
            onClick={() => {
              setIsEditing(false);
              onSaved();
            }}
            className={`${button.quiet} px-4`}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
