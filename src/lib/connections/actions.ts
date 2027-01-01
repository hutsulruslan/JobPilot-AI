"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseRequestId, parseReturnUrl } from "./request";

export type ActionState = { message: string } | null;

/** Supabase Auth accepts the decision only from the user who opened this request. */
export async function decide(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const requestId = parseRequestId(formData.get("authorization_id"));
  const decision = formData.get("decision");
  if (!requestId || (decision !== "approve" && decision !== "deny")) {
    return { message: "This request is not valid. Start again from the application." };
  }

  const { oauth } = (await createClient()).auth;
  const options = { skipBrowserRedirect: true };
  const { data, error } =
    decision === "approve"
      ? await oauth.approveAuthorization(requestId, options)
      : await oauth.denyAuthorization(requestId, options);
  if (error) {
    console.error("Connection decision failed:", error.code, error.status);
    return { message: "This request was already answered or has expired. Start again from the application." };
  }

  const returnUrl = parseReturnUrl(data.redirect_url);
  if (!returnUrl) return { message: "The application has no safe return address." };
  redirect(returnUrl.href);
}

export async function disconnect(_previous: ActionState, formData: FormData): Promise<ActionState> {
  const clientId = z.uuid().safeParse(formData.get("client_id"));
  if (!clientId.success) return { message: "This connection is not valid." };

  const supabase = await createClient();
  const { error } = await supabase.auth.oauth.revokeGrant({ clientId: clientId.data });
  if (error && error.code !== "oauth_consent_not_found") {
    console.error("Disconnecting failed:", error.code, error.status);
    return { message: "The application is still connected. Try again later." };
  }

  revalidatePath("/connections");
  return null;
}
