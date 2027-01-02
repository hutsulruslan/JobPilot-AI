import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";
import { isDjinni } from "@/lib/djinni/search";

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

const searchId = z.uuid().describe("The search_id returned by start_search.");

const words = z
  .array(text(40))
  .min(1)
  .max(3)
  .describe(
    "1 to 3 words that every result must contain, such as a technology. Start with one word: Djinni misses vacancies when words are combined. It takes them literally, so 'frontend' and 'front-end' find different vacancies: try other spellings in calls of their own. Do not add a place, 'remote' or a whole job title.",
  );
const remote = z.boolean().default(false).describe("True to get only vacancies that Djinni marks as remote work.");

export const searchDjinniInput = z.strictObject({ search_id: searchId, words, remote });

const reference = z
  .strictObject({ words, remote })
  .describe("The reference that search_djinni returned with this address, unchanged.");

export const readDjinniVacancyInput = z.strictObject({
  url: vacancyAddress.refine(isDjinni, "This tool reads only vacancies at djinni.co.").describe("The address returned by search_djinni."),
  reference,
});

const vacancyTitle = text(200);
const vacancyText = text(30_000);

/** What a vacancy of the feed must fulfil to be stored, because nobody may shorten it. */
export const storableText = z.object({ title: vacancyTitle, description: vacancyText });

const notForDjinni = "Required, but leave it out for an address at djinni.co: JobPilot takes it from there.";

// add_vacancy in the database repeats these rules for calls that skip this server. Change them there
// too, in a new migration. Only this server knows where a text comes from.
export const addVacancyInput = z
  .strictObject({
    search_id: searchId,
    url: vacancyAddress.describe("The https address of this vacancy at the source."),
    title: vacancyTitle.optional().describe(`The title as the source writes it. ${notForDjinni}`),
    description: vacancyText
      .optional()
      .describe(
        `The full text of the vacancy, copied completely and unchanged. Not a summary, and no passage left out or replaced. ${notForDjinni}`,
      ),
    reference: reference.optional().describe("Only for an address at djinni.co: the reference that search_djinni returned with it, unchanged."),
    company: namedBySource.describe("The company, only if the source names it. Otherwise leave it out. Never guess it."),
    location: namedBySource.describe(
      "Where the work is or may be done from, as the source writes it, such as 'Remote, EMEA'. Leave it out if the source does not name it.",
    ),
    pay: namedBySource.describe(
      "The pay as the source writes it, with currency and period. Leave it out if the source does not name it.",
    ),
  })
  .transform(({ title, description, reference, ...vacancy }, context) => {
    const problem = (field: string, message: string) => context.addIssue({ code: "custom", path: [field], message });
    if (isDjinni(vacancy.url)) {
      if (title !== undefined) problem("title", "Leave it out. JobPilot takes the title from Djinni.");
      if (description !== undefined) problem("description", "Leave it out. JobPilot takes the text from Djinni.");
      if (reference) return { ...vacancy, reference };
      problem("reference", "Give the reference that search_djinni returned with this address.");
    } else {
      if (title !== undefined && description !== undefined) return { ...vacancy, title, description };
      if (title === undefined) problem("title", "Give the title of the vacancy.");
      if (description === undefined) problem("description", "Give the full text of the vacancy.");
    }
    return z.NEVER;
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
