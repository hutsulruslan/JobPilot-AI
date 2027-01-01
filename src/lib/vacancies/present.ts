import type { FullVacancy, ListedVacancy, Run } from "./read";

/** A claim ends by itself after 30 minutes. Until the next run, the database still calls it "analyzing". */
const isValid = (claimExpiresAt: string | null) => claimExpiresAt !== null && Date.parse(claimExpiresAt) > Date.now();

export function vacancyState(vacancy: ListedVacancy | FullVacancy) {
  if (vacancy.analyses) return vacancy.analyses.recommendation;
  if (vacancy.status === "analyzing") return isValid(vacancy.claim_expires_at) ? "analyzing" : "stalled";
  // The functions in the database never leave a vacancy "done" without an analysis.
  return vacancy.status === "done" ? "failed" : vacancy.status;
}

export function runState(run: Run) {
  if (run.status !== "running") return run.status;
  return run.vacancies.some((vacancy) => isValid(vacancy.claim_expires_at)) ? "running" : "stalled";
}

/** The groups of the list in their order, without empty ones. */
export function groupVacancies(vacancies: ListedVacancy[]) {
  return [
    { result: "apply" as const, vacancies: vacancies.filter((v) => v.analyses?.recommendation === "apply") },
    { result: "consider" as const, vacancies: vacancies.filter((v) => v.analyses?.recommendation === "consider") },
    { result: "skip" as const, vacancies: vacancies.filter((v) => v.analyses?.recommendation === "skip") },
    { result: null, vacancies: vacancies.filter((v) => !v.analyses) },
  ].filter((group) => group.vacancies.length > 0);
}

export function countResults(matches: number, gaps: number) {
  const supported = matches === 0 ? "No requirement" : matches === 1 ? "1 requirement" : `${matches} requirements`;
  return `${supported} supported, ${gaps === 0 ? "no gaps" : gaps === 1 ? "1 gap" : `${gaps} gaps`}`;
}

/**
 * Whether the user changed a fact after the run that cites it started. Saving a fact moves its time of
 * confirmation only when something changed, so that time is enough to tell.
 */
export function changedSince(run: { started_at: string }, fact: { confirmed_at: string | null }) {
  return fact.confirmed_at !== null && Date.parse(fact.confirmed_at) > Date.parse(run.started_at);
}

/** Null unless the address opens a website. Anything else, such as "javascript:", must not become a link. */
export function parseSourceUrl(address: string | null) {
  const url = address === null ? null : URL.parse(address);
  return url && (url.protocol === "https:" || url.protocol === "http:") ? url : null;
}

/** Whether a text surely fills more than the 12 lines that the page shows first, at about 80 characters each. */
export function isLongText(text: string) {
  return text.split("\n").reduce((lines, line) => lines + Math.max(1, Math.ceil(line.length / 80)), 0) > 12;
}
