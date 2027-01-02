"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { readVacancy } from "./read";
import {
  decisionInput,
  ownVacancyInput,
  toDecisionArguments,
  toVacancyArguments,
  type FieldErrors,
  type OwnVacancyInput,
} from "./schema";

// Every page of this part shows the list, so each change loads the shared layout again.
const reloadList = () => revalidatePath("/", "layout");

export type DecisionState = { message?: string; errors?: { reason?: string[] } } | null;

const decisionResult = z.object({ result: z.enum(["saved", "not_found"]) });

/**
 * Stores the decision of the form, or takes it back. The home page shows the first vacancy of the list,
 * which changes with the decision, so from there it leads to the page of the vacancy.
 */
export async function decideVacancy(id: string, isHome: boolean, _previous: DecisionState, formData: FormData): Promise<DecisionState> {
  const input = decisionInput.safeParse(Object.fromEntries(formData));
  const reason = input.error && z.flattenError(input.error).fieldErrors.reason;
  if (reason) return { errors: { reason } };
  if (!input.success) return { message: "Your decision was not saved. Try again." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("decide_vacancy", toDecisionArguments(id, input.data));
  const answer = decisionResult.safeParse(data);
  if (error || !answer.success) {
    console.error("Saving a decision failed:", error?.code);
    return { message: "Your decision was not saved. Try again." };
  }
  if (answer.data.result === "not_found") return { message: "Your decision was not saved, because this vacancy no longer exists." };

  reloadList();
  if (isHome) redirect(`/vacancies/${id}`);
  return null;
}

const requestResult = z.object({ result: z.enum(["planned", "already_planned", "being_analyzed", "decided", "not_found"]) });

/** Sends the vacancy back to the queue. */
export async function requestAnalysis(id: string): Promise<{ message: string } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_analysis", { p_id: id });
  const answer = requestResult.safeParse(data);
  if (error || !answer.success) {
    console.error("Requesting an analysis failed:", error?.code);
    return { message: "No new analysis was planned, because JobPilot has a problem. Try again in a few minutes." };
  }
  // Also when nothing was planned: the page then shows what changed in the meantime.
  reloadList();
  const isPlanned = answer.data.result === "planned" || answer.data.result === "already_planned";
  return isPlanned ? null : { message: "No new analysis was planned, because this vacancy has changed in the meantime." };
}

export type AddState = {
  title?: string;
  message?: string;
  isLimit?: boolean;
  errors?: FieldErrors<OwnVacancyInput>;
  /** The vacancy that the user already has. */
  known?: { id: string; title: string; company: string | null };
} | null;

const addResult = z.discriminatedUnion("result", [
  z.object({ result: z.enum(["added", "already_known"]), vacancy_id: z.uuid() }),
  z.object({ result: z.literal("limit_reached"), max_vacancies: z.number() }),
]);

export async function addOwnVacancy(_previous: AddState, formData: FormData): Promise<AddState> {
  const input = ownVacancyInput.safeParse(Object.fromEntries(formData));
  if (!input.success) return { errors: z.flattenError(input.error).fieldErrors };

  const title = "The vacancy was not saved";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_own_vacancy", toVacancyArguments(input.data));
  const answer = addResult.safeParse(data);
  if (error || !answer.success) {
    console.error("Adding a vacancy failed:", error?.code);
    return { title, message: "Everything you typed is still here. Try again." };
  }
  if (answer.data.result === "limit_reached") {
    return {
      title,
      message: `You can add at most ${answer.data.max_vacancies} vacancies within 24 hours. Everything you typed is still here.`,
      isLimit: true,
    };
  }

  const id = answer.data.vacancy_id;
  if (answer.data.result === "already_known") {
    const known = await readVacancy(id);
    return { known: { id, title: known?.title ?? "it", company: known?.company ?? null } };
  }
  reloadList();
  redirect(`/vacancies/${id}`);
}
