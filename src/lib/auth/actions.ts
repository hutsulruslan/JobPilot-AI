"use server";

import { redirect } from "next/navigation";
import { consentUrl, parseRequestId } from "@/lib/connections/request";
import { createClient } from "@/lib/supabase/server";

// The email is returned because React clears the form after each submission.
export type AuthState = { message: string; email?: string } | null;

// Answers that depend on the account. All of them get the same message, because a difference would
// tell a stranger that the account exists.
const refusals = new Set(["invalid_credentials", "validation_failed", "email_not_confirmed", "user_banned"]);

export async function signIn(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return { message: "Enter your email and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code && refusals.has(error.code)) return { message: "Wrong email or password.", email };
    console.error("Sign-in failed:", error.code, error.status);
    return { message: "Sign-in does not work right now. Try again later.", email };
  }

  const requestId = parseRequestId(formData.get("authorization_id"));
  redirect(requestId ? consentUrl(requestId) : "/");
}

export async function signOut() {
  const supabase = await createClient();
  // Only this browser. Other devices stay signed in.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
