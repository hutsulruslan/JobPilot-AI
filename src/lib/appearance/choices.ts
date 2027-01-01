/** Everything that a user can choose besides "system", which stores nothing. */
const known = {
  theme: ["light", "dark"],
  motion: ["on", "off"],
} as const;

export type Setting = keyof typeof known;
export const settings = Object.keys(known) as Setting[];

/** A cookie or a form can hold any text. Only a known word gets through; the rest counts as "system". */
export function parseChoice<Name extends Setting>(name: Name, value: unknown) {
  return (known[name] as readonly (typeof known)[Name][number][]).find((word) => word === value);
}
