"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { button } from "@/components/button";
import { field, FieldError } from "@/components/field";
import { stayOnFailure } from "@/components/stay-on-failure";
import { saveCriteria, type ActionState } from "@/lib/search/actions";
import type { Criteria } from "@/lib/search/read";
import { workFormats } from "@/lib/search/schema";

const formatNames = { remote: "Remote", hybrid: "Hybrid", onsite: "On site" };

export function CriteriaForm({ criteria }: { criteria: Criteria | null }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(stayOnFailure(saveCriteria), null);
  const form = useRef<HTMLFormElement>(null);
  const errors = state?.errors;

  // The screen reader then reads the field together with its message.
  useEffect(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(), [state]);

  return (
    <form
      ref={form}
      action={formAction}
      // React empties a form after each submission. Here everything typed must stay.
      onReset={(event) => event.preventDefault()}
      className="card gap-4.5"
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="roles" className="font-medium">
          Roles
        </label>
        <textarea {...field("roles", errors, "roles-hint")} defaultValue={criteria?.roles.join("\n")} rows={3} />
        <p id="roles-hint" className="text-small text-muted">
          One to five, each on its own line. For example: Frontend Developer
        </p>
        <FieldError name="roles" errors={errors} />
      </div>
      <fieldset className="flex flex-col gap-1.5" aria-describedby="formats-hint">
        <legend className="float-left font-medium">Work format (optional)</legend>
        <div className="flex flex-wrap gap-x-5">
          {workFormats.map((format) => (
            <label key={format} className="flex min-h-11 cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                name="work_formats"
                value={format}
                defaultChecked={criteria?.work_formats.includes(format)}
                className="size-4.5 accent-ink"
              />
              {formatNames[format]}
            </label>
          ))}
        </div>
        <p id="formats-hint" className="text-small text-muted">
          Without a choice, any format fits.
        </p>
        <FieldError name="work_formats" errors={errors} />
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="location" className="font-medium">
          Place (optional)
        </label>
        <input {...field("location", errors, "location-hint")} defaultValue={criteria?.location} autoComplete="off" />
        <p id="location-hint" className="text-small text-muted">
          Where you can work from. A country or a city is enough, not your address.
        </p>
        <FieldError name="location" errors={errors} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="pay" className="font-medium">
          Pay (optional)
        </label>
        <input {...field("pay", errors, "pay-hint")} defaultValue={criteria?.pay} autoComplete="off" />
        <p id="pay-hint" className="text-small text-muted">
          With currency and period. For example: from 3000 USD a month
        </p>
        <FieldError name="pay" errors={errors} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="avoid" className="font-medium">
          What to avoid (optional)
        </label>
        <textarea {...field("avoid", errors, "avoid-hint")} defaultValue={criteria?.avoid} rows={3} />
        <p id="avoid-hint" className="text-small text-muted">
          Industries, duties or conditions that you do not want.
        </p>
        <FieldError name="avoid" errors={errors} />
      </div>
      <p role="alert" className="empty:hidden">{!state?.saved && state?.message}</p>
      <p role="status" className="empty:hidden">{state?.saved && state.message}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={pending} className={button.primary}>
          Save
        </button>
        <Link href="/" prefetch={false} className={button.secondary}>
          {state?.saved ? "Done" : "Cancel"}
        </Link>
      </div>
    </form>
  );
}
