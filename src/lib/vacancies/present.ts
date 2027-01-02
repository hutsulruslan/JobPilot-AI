import type { FullVacancy, ListedVacancy, Run } from "./read";
import type { Decision } from "./schema";

/** A claim ends by itself after 30 minutes. Until the next run, the database still calls it "analyzing". */
const isValid = (claimExpiresAt: string | null) => claimExpiresAt !== null && Date.parse(claimExpiresAt) > Date.now();

/** Where the vacancy is between two analyses. One that is analyzed can wait for a new one. */
export function queueState(vacancy: ListedVacancy | FullVacancy) {
  if (vacancy.status === "analyzing") return isValid(vacancy.claim_expires_at) ? "analyzing" : "stalled";
  return vacancy.status;
}

/** The recommendation as soon as there is one, otherwise the state in the queue. */
export function vacancyState(vacancy: ListedVacancy | FullVacancy) {
  if (vacancy.analyses) return vacancy.analyses.recommendation;
  const state = queueState(vacancy);
  // The functions in the database never leave a vacancy "done" without an analysis.
  return state === "done" ? "failed" : state;
}

/** The user has finished with it, so no run analyzes it. "Later" is not the end. */
export const isFinished = (decision: Decision | null) => decision === "applied" || decision === "declined";

export function runState(run: Run) {
  if (run.status !== "running") return run.status;
  return run.vacancies.some((vacancy) => isValid(vacancy.claim_expires_at)) ? "running" : "stalled";
}

const groupNames = ["apply", "consider", "skip", "open", "later", "applied", "declined"] as const;

/** The groups of the list in their order, without empty ones. What needs a decision comes first. */
export function groupVacancies(vacancies: ListedVacancy[]) {
  return groupNames
    .map((name) => ({
      name,
      vacancies: vacancies.filter((v) => (v.decision ?? v.analyses?.recommendation ?? "open") === name),
    }))
    .filter((group) => group.vacancies.length > 0);
}

type Counted = { matches: unknown[]; gaps: unknown[]; uncertainties: unknown[] };

const count = (items: unknown[], name: string, none: string) =>
  items.length === 0 ? none : `${items.length} ${name}${items.length === 1 ? "" : "s"}`;

/** For the page of a vacancy. */
export function countResults({ matches, gaps, uncertainties }: Counted) {
  const results = `${count(matches, "requirement", "No requirement")} supported, ${count(gaps, "gap", "no gaps")}`;
  return uncertainties.length > 0 ? `${results}, ${count(uncertainties, "question", "")} to ask` : results;
}

/** The same for the narrow list. */
export function countBriefly({ matches, gaps, uncertainties }: Counted) {
  const results = `${matches.length || "None"} supported, ${count(gaps, "gap", "no gaps")}`;
  return uncertainties.length > 0 ? `${results}, ${count(uncertainties, "question", "")}` : results;
}

const aDay = 24 * 60 * 60 * 1000;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** A day in words, in the time zone of the browser. */
export function nameDay(date: Date, now = new Date()) {
  // Rounded, because a day can have 23 or 25 hours.
  const days = Math.round((midnight(now) - midnight(date)) / aDay);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;
  return `on ${date.toLocaleDateString("en-GB", { dateStyle: "medium" })}`;
}

/**
 * Whether the user changed a fact after the run that cites it started. Saving a fact moves its time of
 * confirmation only when something changed, so that time is enough to tell.
 */
export function changedSince(run: { started_at: string }, fact: { confirmed_at: string | null }) {
  return fact.confirmed_at !== null && Date.parse(fact.confirmed_at) > Date.parse(run.started_at);
}

/** Older rows have an empty text instead of none. */
export const companyName = (company: string | null) => company || "Company not named";

/** Null unless the address opens a website. Anything else, such as "javascript:", must not become a link. */
export function parseSourceUrl(address: string | null) {
  const url = address === null ? null : URL.parse(address);
  return url && (url.protocol === "https:" || url.protocol === "http:") ? url : null;
}

/** Whether a text surely fills more than the 12 lines that the page shows first, at about 80 characters each. */
export function isLongText(text: string) {
  return text.split("\n").reduce((lines, line) => lines + Math.max(1, Math.ceil(line.length / 80)), 0) > 12;
}
