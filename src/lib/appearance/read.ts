import { cookies } from "next/headers";
import { parseChoice } from "./choices";

/** The choices of this browser. Undefined means that the device decides. */
export async function readAppearance() {
  const jar = await cookies();
  return {
    theme: parseChoice("theme", jar.get("theme")?.value),
    motion: parseChoice("motion", jar.get("motion")?.value),
  };
}
