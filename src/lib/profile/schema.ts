import { z } from "zod";

/** The kinds of facts in the order of the page. */
export const kinds = ["experience", "project", "skill", "education", "language"] as const;
export type Kind = (typeof kinds)[number];

const hasPeriod = (kind: unknown) => kind !== "skill" && kind !== "language";

export const limits = { title: 200, details: 2000 };

// save_profile_item in the database repeats these rules for calls that skip the site. Change them
// there too, in a new migration.
export const text = (name: string, maxLength: number) =>
  z
    .string()
    // Browsers send a line break as two characters. Stored like that, an unchanged text would look edited.
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    // Counts like the database. The length in JavaScript counts an emoji twice.
    .refine((value) => [...value].length <= maxLength, `${name} can have at most ${maxLength} characters.`)
    .refine((value) => !value.includes("\0") && value.isWellFormed(), "Remove the characters that cannot be shown.");

/** A month as the form sends it, or nothing. */
const month = z
  .string()
  .trim()
  .regex(/^((?!0000)\d{4}-(0[1-9]|1[0-2]))?$/, "Write the month as YYYY-MM, for example 2024-03.");

/** Lets the form show a wrong period together with a wrong text. Without this, Zod checks it only after the texts. */
const monthsAreValid = ({ issues }: z.core.ParsePayload) =>
  issues.every(({ path }) => path && ["kind", "title", "details"].includes(String(path[0])));

export const factInput = z
  .object({
    kind: z.enum(kinds, "Choose a kind."),
    title: text("The title", limits.title).refine((value) => value !== "", "Enter a title."),
    details: text("The details", limits.details),
    start: month,
    end: month,
  })
  .refine(({ kind, start, end }) => !hasPeriod(kind) || start || !end, {
    path: ["end"],
    error: "Enter a start month too, or remove the end.",
    when: monthsAreValid,
  })
  .refine(({ kind, start, end }) => !hasPeriod(kind) || !start || !end || start <= end, {
    path: ["end"],
    error: "The end cannot be before the start.",
    when: monthsAreValid,
  })
  // The form hides the months for these kinds, but still sends what was typed before.
  .transform((fact) => (hasPeriod(fact.kind) ? fact : { ...fact, start: "", end: "" }));

export type FactInput = z.input<typeof factInput>;
export type FieldErrors = { [Field in keyof FactInput]?: string[] };

/** The arguments of save_profile_item. It turns the day into the first or last one of the month. */
export function toArguments({ kind, title, details, start, end }: z.output<typeof factInput>) {
  return {
    p_kind: kind,
    p_title: title,
    p_details: details,
    ...(start && { p_started_on: `${start}-01` }),
    ...(end && { p_ended_on: `${end}-01` }),
  };
}
