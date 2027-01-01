import type { Fact } from "./read";
import type { FactInput, Kind } from "./schema";

/** One fact of each kind. */
export const kindNames: Record<Kind, string> = {
  experience: "Experience",
  project: "Project",
  skill: "Skill",
  education: "Education",
  language: "Language",
};

const month = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });

/** The kind and the period in words. A start without an end is still going on. */
export function describeFact({ kind, started_on, ended_on }: Pick<Fact, "kind" | "started_on" | "ended_on">) {
  if (!started_on) return kindNames[kind];
  return `${kindNames[kind]}, ${month.format(new Date(started_on))} to ${ended_on ? month.format(new Date(ended_on)) : "now"}`;
}

/** What the form shows and sends: months instead of days. */
export function toInput({ kind, title, details, started_on, ended_on }: Fact): FactInput {
  return { kind, title, details, start: started_on?.slice(0, 7) ?? "", end: ended_on?.slice(0, 7) ?? "" };
}
