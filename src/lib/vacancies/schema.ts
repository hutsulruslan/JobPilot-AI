import { z } from "zod";
import { text } from "@/lib/profile/schema";

export const decisions = ["applied", "later", "declined"] as const;
export type Decision = (typeof decisions)[number];

export const limits = { reason: 300, title: 200, description: 30_000, company: 200, location: 200, pay: 200, url: 2000 };

/** A public host name, as in add_vacancy. The URL standard has already put the address into its normal form. */
const safeAddress = /^https:\/\/([a-z0-9_-]+\.)+[a-z][a-z0-9-]*(:[0-9]{1,5})?\/[!-~]*$/;

/** The address in its normal form. JobPilot stores it and never opens it. */
function toSafeAddress(value: string, context: z.RefinementCtx) {
  const url = URL.parse(value);
  const problem =
    url?.protocol !== "https:"
      ? "Enter an address that starts with https://."
      : url.username || url.password
        ? "The address must not contain a user name or password."
        : !safeAddress.test(url.href)
          ? "The address must name a public website."
          : url.href.length > limits.url
            ? `The address can have at most ${limits.url} characters.`
            : null;
  if (!url || problem) {
    context.addIssue({ code: "custom", message: problem ?? "" });
    return z.NEVER;
  }
  return url.href;
}

export const vacancyAddress = z.string().trim().transform(toSafeAddress);

// decide_vacancy and add_own_vacancy in the database repeat the rules below for calls that skip the site.
// Change them there too, in a new migration.
export const decisionInput = z.object({
  /** Empty to take the decision back. */
  decision: z.enum(["", ...decisions]),
  reason: text("The reason", limits.reason).default(""),
});

export const ownVacancyInput = z.object({
  title: text("The title", limits.title).refine((value) => value !== "", "Enter the title."),
  description: text("The text", limits.description).refine((value) => value !== "", "Paste the text of the vacancy."),
  company: text("The company", limits.company),
  location: text("The place", limits.location),
  pay: text("The pay", limits.pay),
  url: z
    .string()
    .trim()
    .transform((value, context) => (value === "" ? "" : toSafeAddress(value, context))),
});

export type OwnVacancyInput = z.input<typeof ownVacancyInput>;
export type FieldErrors<Input> = { [Field in keyof Input]?: string[] };

/** The arguments of decide_vacancy. Only "not for me" has a reason. */
export const toDecisionArguments = (id: string, { decision, reason }: z.output<typeof decisionInput>) => ({
  p_id: id,
  p_decision: decision || undefined,
  p_reason: (decision === "declined" && reason) || undefined,
});

/** The arguments of add_own_vacancy, which expects nothing in place of an empty text. */
export const toVacancyArguments = ({ title, description, company, location, pay, url }: z.output<typeof ownVacancyInput>) => ({
  p_title: title,
  p_description: description,
  p_company: company || undefined,
  p_location: location || undefined,
  p_pay: pay || undefined,
  p_url: url || undefined,
});
