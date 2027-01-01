"use client";

import { CircleX } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { button } from "@/components/button";
import { saveFact } from "@/lib/profile/actions";
import { kinds, type FactInput } from "@/lib/profile/schema";
import { kindNames } from "./kind-names";
import { stayOnFailure } from "./stay-on-failure";

const field =
  "min-h-11 w-full rounded-control border border-control bg-quote px-3 text-base aria-invalid:border-fail";

/** Adds a fact, or changes the one with the id. */
export function FactForm({ id, fact }: { id: string | null; fact?: FactInput }) {
  const [state, formAction, pending] = useActionState(stayOnFailure(saveFact.bind(null, id)), null);
  const form = useRef<HTMLFormElement>(null);

  // The screen reader then reads the field together with its message.
  useEffect(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), [state]);

  /** What a field needs to be named, filled in, and connected to its hint and message. */
  const control = (name: keyof FactInput, hint?: string) => ({
    id: name,
    name,
    defaultValue: fact?.[name] ?? "",
    className: field,
    "aria-invalid": Boolean(state?.errors?.[name]),
    "aria-describedby": [hint, state?.errors?.[name] && `${name}-error`].filter(Boolean).join(" ") || undefined,
  });
  const error = (name: keyof FactInput) =>
    state?.errors?.[name] && (
      <p id={`${name}-error`} className="flex items-start gap-2 text-fail">
        <CircleX size={16} strokeWidth={1.6} className="mt-1 shrink-0" />
        {state.errors[name][0]}
      </p>
    );

  return (
    <form
      ref={form}
      action={formAction}
      // React empties a form after each submission. Here everything typed must stay.
      onReset={(event) => event.preventDefault()}
      className="group flex flex-col gap-5"
    >
      <div className="flex flex-col gap-1">
        <label htmlFor="kind" className="font-medium">
          Kind
        </label>
        <select {...control("kind")}>
          <option value="" disabled>
            Choose a kind
          </option>
          {kinds.map((kind) => (
            <option key={kind} value={kind}>
              {kindNames[kind]}
            </option>
          ))}
        </select>
        {error("kind")}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="title" className="font-medium">
          Title
        </label>
        <input {...control("title", "title-hint")} autoComplete="off" />
        <p id="title-hint" className="text-small text-muted">
          For example: Frontend Developer at Example Corp, or TypeScript
        </p>
        {error("title")}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="details" className="font-medium">
          Details (optional)
        </label>
        <textarea {...control("details", "details-hint")} rows={6} className={`${field} py-2`} />
        <p id="details-hint" className="text-small text-muted">
          What you did and with which result. Claude reads this text too.
        </p>
        {error("details")}
      </div>
      {/* Skills and languages have no period. What was typed stays, in case the kind changes back. */}
      <div className="flex flex-col gap-1 group-has-[option:is([value=skill],[value=language]):checked]:hidden">
        <div className="grid items-start gap-5 min-[30rem]:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="start" className="font-medium">
              Start month (optional)
            </label>
            <input type="month" {...control("start", "period-hint")} />
            {error("start")}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            <label htmlFor="end" className="font-medium">
              End month (optional)
            </label>
            <input type="month" {...control("end", "period-hint")} />
            {error("end")}
          </div>
        </div>
        <p id="period-hint" className="text-small text-muted">
          Format: YYYY-MM. Without an end, the fact is shown as ongoing.
        </p>
      </div>
      <p role="alert" className="empty:hidden">{state?.message}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} className={button.primary}>
          Save
        </button>
        <Link href="/profile" prefetch={false} className={button.secondary}>
          Cancel
        </Link>
        <p className="text-small text-muted">Saving a fact confirms it.</p>
      </div>
    </form>
  );
}
