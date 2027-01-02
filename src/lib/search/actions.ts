"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { criteriaInput, toArguments, type FieldErrors } from "./schema";

export type ActionState = { message: string; errors?: FieldErrors; saved?: boolean } | null;

export async function saveCriteria(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const criteria = criteriaInput.safeParse({
    ...Object.fromEntries(formData),
    work_formats: formData.getAll("work_formats"),
  });
  if (!criteria.success) {
    return {
      message: "The criteria were not saved. Correct the marked fields.",
      errors: z.flattenError(criteria.error).fieldErrors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_search_criteria", toArguments(criteria.data));
  if (error) {
    console.error("Saving the criteria failed:", error.code);
    return { message: "The criteria were not saved, because JobPilot has a problem. Try again in a few minutes." };
  }
  revalidatePath("/");
  return { message: "Saved. The next search uses these criteria.", saved: true };
}
