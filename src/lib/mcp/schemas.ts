import type { StandardSchemaWithJSON } from "@modelcontextprotocol/server";
import { z } from "zod";

/** Postgres cannot store NUL or half of a surrogate pair, so refuse them here, where the model gets a usable error. */
const text = (maxLength: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(maxLength)
    .refine((value) => !value.includes("\0") && value.isWellFormed(), "Remove NUL and broken Unicode characters.");

// save_analysis in the database repeats the rules of saveAnalysisInput for calls that skip
// this server. Change them there too, in a new migration.
const shortText = text(500);
const notes = z.array(shortText).max(20);

export const getProfileInput = z.strictObject({});

export const getPendingVacanciesInput = z.strictObject({
  limit: z.int().min(1).max(5).default(5).describe("How many vacancies to claim."),
  trigger: z
    .enum(["manual", "scheduled"])
    .default("manual")
    .describe("Use scheduled only when a schedule started this run, not the user."),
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
