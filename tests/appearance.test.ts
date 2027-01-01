import { expect, test } from "vitest";
import { parseChoice } from "@/lib/appearance/choices";

test("only the known words are choices", () => {
  expect(parseChoice("theme", "dark")).toBe("dark");
  expect(parseChoice("motion", "off")).toBe("off");
  for (const value of ["system", "off", "DARK", "dark ", '"><script>', "", undefined, null, 1]) {
    expect(parseChoice("theme", value)).toBeUndefined();
  }
});
