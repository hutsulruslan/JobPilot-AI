import { z } from "zod";
import { text } from "@/lib/profile/schema";

export const workFormats = ["remote", "hybrid", "onsite"] as const;
export const limits = { roles: 5, role: 100, location: 200, pay: 200, avoid: 1000 };

// save_search_criteria in the database repeats these rules for calls that skip the site. Change them
// there too, in a new migration.
export const criteriaInput = z.object({
  /** One per line, as the form sends them. */
  roles: z
    .string()
    .transform((value) => value.split(/\r\n?|\n/).map((role) => role.trim()).filter(Boolean))
    .pipe(
      z
        .array(text("Each role", limits.role))
        .min(1, "Enter at least one role.")
        .max(limits.roles, `Enter at most ${limits.roles} roles, each on its own line.`),
    ),
  work_formats: z.array(z.enum(workFormats)).max(workFormats.length),
  location: text("The place", limits.location),
  pay: text("The pay", limits.pay),
  avoid: text("This text", limits.avoid),
});

export type CriteriaInput = z.input<typeof criteriaInput>;
export type FieldErrors = { [Field in keyof CriteriaInput]?: string[] };

/** The arguments of save_search_criteria. */
export const toArguments = ({ roles, work_formats, location, pay, avoid }: z.output<typeof criteriaInput>) => ({
  p_roles: roles,
  p_work_formats: work_formats,
  p_location: location,
  p_pay: pay,
  p_avoid: avoid,
});
