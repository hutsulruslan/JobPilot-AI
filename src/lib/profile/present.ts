import type { Fact } from "./read";
import type { FactInput } from "./schema";

const month = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

/** The period in words, or null. A start without an end is still going on. */
export function formatPeriod({ started_on, ended_on }: Pick<Fact, "started_on" | "ended_on">) {
  if (!started_on) return null;
  return `${month.format(new Date(started_on))} to ${ended_on ? month.format(new Date(ended_on)) : "present"}`;
}

/** What the form shows and sends: months instead of days. */
export function toInput({ kind, title, details, started_on, ended_on }: Fact): FactInput {
  return { kind, title, details, start: started_on?.slice(0, 7) ?? "", end: ended_on?.slice(0, 7) ?? "" };
}
