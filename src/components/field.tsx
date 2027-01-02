import { CircleX } from "lucide-react";

type Errors<Name extends string> = { [Field in Name]?: string[] } | undefined;

/** What a field needs to be named, and connected to its hint and message. */
export const field = <Name extends string>(name: Name, errors: Errors<Name>, hint?: string) => ({
  id: name,
  name,
  className:
    "min-h-11 w-full rounded-control border border-control bg-quote px-3 text-base placeholder:text-muted aria-invalid:border-fail [textarea]:py-2.5",
  "aria-invalid": Boolean(errors?.[name]),
  "aria-describedby": [hint, errors?.[name] && `${name}-error`].filter(Boolean).join(" ") || undefined,
});

export function FieldError<Name extends string>({ name, errors }: { name: Name; errors: Errors<Name> }) {
  const message = errors?.[name]?.[0];
  if (!message) return null;

  return (
    <p id={`${name}-error`} className="flex items-start gap-2 text-fail">
      <CircleX size={16} strokeWidth={1.6} className="mt-0.75 shrink-0" />
      {message}
    </p>
  );
}
