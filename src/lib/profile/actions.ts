"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { factInput, toArguments, type FactInput, type FieldErrors } from "./schema";

export type ActionState = { message: string; errors?: FieldErrors } | null;

const saveResult = z.discriminatedUnion("result", [
  z.object({ result: z.literal("saved"), id: z.string() }),
  z.object({ result: z.literal("not_found") }),
  z.object({ result: z.literal("limit_reached") }),
]);

/** Adds a fact when the id is null. Returns the id of the saved fact, or what went wrong. */
async function store(id: string | null, input: unknown): Promise<string | NonNullable<ActionState>> {
  const fact = factInput.safeParse(input);
  if (!fact.success) {
    return {
      message: "The fact was not saved. Correct the marked fields.",
      errors: z.flattenError(fact.error).fieldErrors,
    };
  }
  const gone = {
    message: "The fact was not saved, because it no longer exists. To keep the text, copy it into a new fact.",
  };
  // An id that is not valid must never turn a change into a new fact.
  if (id !== null && !z.uuid().safeParse(id).success) return gone;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_profile_item", { ...toArguments(fact.data), ...(id !== null && { p_id: id }) });
  const answer = saveResult.safeParse(data);
  if (error || !answer.success) {
    console.error("Saving a fact failed:", error?.code);
    return { message: "The fact was not saved, because JobPilot has a problem. Try again in a few minutes." };
  }
  if (answer.data.result === "not_found") return gone;
  if (answer.data.result === "limit_reached") {
    return { message: "The fact was not saved. A profile can have at most 100 facts, so delete one to make room." };
  }
  return answer.data.id;
}

export async function saveFact(id: string | null, _previous: ActionState, formData: FormData): Promise<ActionState> {
  const saved = await store(id, Object.fromEntries(formData));
  if (typeof saved !== "string") return saved;
  revalidatePath("/profile");
  redirect(`/profile#fact-${saved}`);
}

/** Takes the whole fact, not only its id, so that the user confirms what the page shows. */
export async function confirmFact(id: string, fact: FactInput): Promise<ActionState> {
  const saved = await store(String(id), fact);
  if (typeof saved === "string") {
    revalidatePath("/profile");
    return null;
  }
  // The list has no fields to put the messages at.
  return saved.errors ? { message: "The fact was not confirmed, because a text or its period is not valid. Edit it first." } : saved;
}

export async function deleteFact(id: string): Promise<ActionState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_profile_item", { p_id: id });
  if (error) {
    console.error("Deleting a fact failed:", error.code);
    return { message: "The fact was not deleted, because JobPilot has a problem. Try again in a few minutes." };
  }
  // Also when it was already gone: the list then shows what the user wanted.
  revalidatePath("/profile");
  redirect("/profile");
}
