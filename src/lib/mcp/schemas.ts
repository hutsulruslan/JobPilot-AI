import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";

/** Postgres cannot store NUL or half of a surrogate pair, so refuse them here, where the model gets a usable error. */
const textOrNothing = (maxLength: number) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .refine((value) => !value.includes("\0") && value.isWellFormed(), "Remove NUL and broken Unicode characters.");

const text = (maxLength: number) => textOrNothing(maxLength).min(1);

// save_analysis in the database repeats the rules of saveAnalysisInput for calls that skip
// this server. Change them there too, in a new migration.
const shortText = text(500);
const notes = z.array(shortText).max(20);

/** A public host name, as in add_vacancy. The URL standard has already put the address into its normal form. */
const safeAddress = /^https:\/\/([a-z0-9_-]+\.)+[a-z][a-z0-9-]*(:[0-9]{1,5})?\/[!-~]*$/;

const vacancyAddress = z
  .string()
  .trim()
  .transform((value, context) => {
    const url = URL.parse(value);
    const problem =
      url?.protocol !== "https:"
        ? "Give the full address of the vacancy. It must start with https://."
        : url.username || url.password
          ? "The address must not contain a user name or password."
          : !safeAddress.test(url.href)
            ? "The address must name a public website."
            : url.href.length > 2000
              ? "The address can have at most 2000 characters."
              : null;
    if (!url || problem) {
      context.addIssue({ code: "custom", message: problem ?? "" });
      return z.NEVER;
    }
    return url.href;
  });

/**
 * Undefined when the source does not name it. An empty text means the same: refusing it would make the
 * model send the whole vacancy again.
 */
const namedBySource = textOrNothing(200)
  .nullish()
  .transform((value) => value || undefined);

const trigger = z
  .enum(["manual", "scheduled"])
  .default("manual")
  .describe("Use scheduled only when a schedule started this run, not the user.");

export const startSearchInput = z.strictObject({ trigger });

// add_vacancy in the database repeats these rules for calls that skip this server. Change them there
// too, in a new migration.
export const addVacancyInput = z.strictObject({
  search_id: z.uuid().describe("The search_id returned by start_search."),
  title: text(200),
  company: namedBySource.describe("The company, only if the source names it. Otherwise leave it out. Never guess it."),
  description: text(30_000).describe("The full text of the vacancy, copied completely and unchanged. Not a summary, and no passage left out or replaced."),
  location: namedBySource.describe(
    "Where the work is or may be done from, as the source writes it, such as 'Remote, EMEA'. Leave it out if the source does not name it.",
  ),
  pay: namedBySource.describe(
    "The pay as the source writes it, with currency and period. Leave it out if the source does not name it.",
  ),
  url: vacancyAddress.describe("The https address of this vacancy at the source."),
});

export const getProfileInput = z.strictObject({});

export const getPendingVacanciesInput = z.strictObject({
  limit: z.int().min(1).max(5).default(5).describe("How many vacancies to claim."),
  trigger,
});

export const saveAnalysisInput = z.strictObject({
  run_id: z.uuid().describe("The run_id returned by get_pending_vacancies."),
  vacancy_id: z.uuid(),
  recommendation: z.enum(["apply", "consider", "skip"]),
  matches: z
    .array(
      z.strictObject({
        requirement: shortText.describe("What the vacancy asks for."),
        explanation: text(1000).describe("How the cited items meet it."),
        profile_item_ids: z
          .array(z.uuid())
          .min(1)
          .max(10)
          .describe("Ids from get_profile that prove the match."),
      }),
    )
    .max(20),
  gaps: notes.describe("Requirements the profile does not show."),
  uncertainties: notes.describe("What the vacancy or the profile leaves unclear."),
});

/**
 * Shows the client the input schema but leaves checking to the tool. Otherwise the SDK
 * would refuse bad input before the tool can count the refusal and name the next step.
 */
export function advertised<Output>(schema: z.ZodType<Output>): StandardSchemaWithJSON<unknown, unknown> {
  const standard = (schema as unknown as StandardSchemaWithJSON)["~standard"];
  return { "~standard": { ...standard, validate: (value: unknown) => ({ value }) } };
}
