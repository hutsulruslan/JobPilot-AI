"use server";

import { cookies } from "next/headers";
import { parseChoice, settings } from "./choices";

/** Stores the pressed choice in the browser. Next.js then renders the page and its layouts again. */
export async function chooseAppearance(formData: FormData) {
  const jar = await cookies();
  for (const name of settings) {
    if (!formData.has(name)) continue;
    const choice = parseChoice(name, formData.get(name));
    if (choice) jar.set(name, choice, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
    else jar.delete(name);
  }
}
