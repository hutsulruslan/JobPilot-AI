"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// The email is returned because React clears the form after each submission.
export type AuthState = { message: string; email?: string } | null;

export async function authenticate(_previous: AuthState, formData: FormData): Promise<AuthState> {
  const email = formData.get("email");
  const password = formData.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
    return { message: "Enter your email and password." };
  }

  const supabase = await createClient();

  if (formData.get("intent") === "sign-up") {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return { message: error.message, email };
    // Without a session the project requires email confirmation first.
    if (!data.session) return { message: "Check your email to confirm the account.", email };
  } else {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { message: error.message, email };
  }

  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  // Only this browser. Other devices stay signed in.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
