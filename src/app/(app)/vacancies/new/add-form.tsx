"use client";

import { Clock, OctagonX, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { button } from "@/components/button";
import { field, FieldError } from "@/components/field";
import { Note } from "@/components/note";
import { stayOnFailure } from "@/components/stay-on-failure";
import { toast } from "@/components/toast";
import { addOwnVacancy, type AddState } from "@/lib/vacancies/actions";
import type { OwnVacancyInput } from "@/lib/vacancies/schema";

type FieldProps = {
  name: keyof OwnVacancyInput;
  label: string;
  hint?: string;
  errors: NonNullable<AddState>["errors"];
} & Pick<React.ComponentProps<"input">, "type" | "placeholder">;

export function AddForm() {
  const [state, formAction, isPending] = useActionState<AddState, FormData>(
    stayOnFailure(addOwnVacancy, () => toast("Vacancy added")),
    null,
  );
  const form = useRef<HTMLFormElement>(null);
  const errors = state?.errors;

  // The first wrong field, or the message above the form, which can be out of sight on a phone.
  useEffect(() => form.current?.querySelector<HTMLElement>("[aria-invalid=true], [data-message]")?.focus(), [state]);

  return (
    <form
      ref={form}
      action={formAction}
      // The messages of the browser would hide ours.
      noValidate
      // React empties a form after each submission. Here everything typed must stay.
      onReset={(event) => event.preventDefault()}
      className="card gap-4.5"
    >
      {state && !errors && (
        <div role="alert" data-message tabIndex={-1} className="scroll-mt-4 rounded-card outline-none">
          {state.known ? (
            <Note Icon={TriangleAlert} title="You already have this vacancy" className="bg-raised">
              Nothing was added.{" "}
              <Link href={`/vacancies/${state.known.id}`} prefetch={false} dir="auto" className="outside-text">
                Open {[state.known.title, state.known.company].filter(Boolean).join(", ")}
              </Link>
            </Note>
          ) : (
            <Note
              Icon={state.isLimit ? Clock : OctagonX}
              isFailure={!state.isLimit}
              title={state.title ?? "The vacancy may not be saved"}
              className="bg-raised"
            >
              {state.message}
            </Note>
          )}
        </div>
      )}
      <Field name="title" label="Title" errors={errors} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="description" className="font-medium">
          Text of the vacancy
        </label>
        <textarea {...field("description", errors, "description-hint")} rows={10} />
        <p id="description-hint" className="text-small text-muted">
          Copy the whole text, with requirements and conditions.
        </p>
        <FieldError name="description" errors={errors} />
      </div>
      <div className="grid items-start gap-x-3.5 gap-y-4.5 min-[30rem]:grid-cols-2">
        <Field name="company" label="Company (optional)" errors={errors} />
        <Field name="location" label="Place (optional)" placeholder="Remote, Ukraine" errors={errors} />
        <Field name="pay" label="Pay (optional)" errors={errors} />
        <Field
          name="url"
          label="Address (optional)"
          hint="JobPilot saves the link, but does not open it."
          type="url"
          placeholder="https://"
          errors={errors}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button disabled={isPending} className={button.primary}>
          Add the vacancy
        </button>
        <Link href="/" prefetch={false} className={button.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}

function Field({ name, label, hint, errors, ...input }: FieldProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      <input {...field(name, errors, hint && `${name}-hint`)} {...input} autoComplete="off" />
      {hint && (
        <p id={`${name}-hint`} className="text-small text-muted">
          {hint}
        </p>
      )}
      <FieldError name={name} errors={errors} />
    </div>
  );
}
