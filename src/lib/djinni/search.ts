import { readableText } from "@/lib/vacancies/source-text";
import { readFeed, type FeedEntry } from "./feed";

export type DjinniSearch = { words: string[]; remote: boolean };

/** The number of a vacancy in its address. It stays when Djinni changes the words after it. */
const vacancyNumber = (url: string) => /^https?:\/\/djinni\.co\/jobs\/(\d+)(?![^-/?#])/.exec(url)?.[1];

/** Any address of Djinni, also one that cannot be a vacancy, so that none of them passes as another source. */
export function isDjinni(url: string) {
  const host = URL.parse(url)?.hostname;
  return host === "djinni.co" || Boolean(host?.endsWith(".djinni.co"));
}

/** Djinni looks for each word alone, also for those of a term like "React Native". */
const splitWords = (words: string[]) => words.join(" ").split(/\s+/);

function containsWords(entry: FeedEntry, words: string[]) {
  const text = `${entry.title}\n${entry.category}\n${readableText(entry.description)}`;
  return splitWords(words).every((word) =>
    new RegExp(`(?<![\\p{L}\\p{N}])${RegExp.escape(word)}(?![\\p{L}\\p{N}])`, "iu").test(text),
  );
}

/**
 * Whether Djinni applied its filter for remote work. Most vacancies do not repeat "remote" in their text, so
 * the text cannot tell. But Djinni ignores a filter that it does not know, and then both answers are the
 * same. So the filter worked if it left out something. Older entries than the last remote one do not count:
 * they can be missing because a feed holds at most 100.
 */
function leftSomethingOut(all: FeedEntry[], remote: FeedEntry[]) {
  const urls = new Set(remote.map((entry) => entry.url));
  const oldest = Math.min(...remote.map((entry) => entry.date));
  return all.some((entry) => !urls.has(entry.url) && (remote.length === 0 || entry.date > oldest));
}

/** All vacancies of the feed that contain the words, newest first. */
export async function searchDjinni({ words, remote }: DjinniSearch) {
  const all = await readFeed(words, false);
  const entries = remote ? await readFeed(words, true) : all;
  return {
    entries: entries.filter((entry) => containsWords(entry, words)).sort((a, b) => b.date - a.date),
    /** Null when nobody asked for it. */
    remoteConfirmed: remote ? leftSomethingOut(all, entries) : null,
  };
}

/** One vacancy from the answer that the search has returned it in. Undefined if it is no longer there. */
export async function findInFeed(url: string, { words, remote }: DjinniSearch) {
  const number = vacancyNumber(url);
  if (!number) return undefined;
  return (await readFeed(words, remote)).find((entry) => vacancyNumber(entry.url) === number);
}

/** Leaves out the vacancies at the given addresses. */
export function withoutKnown(entries: FeedEntry[], knownUrls: string[]) {
  const known = new Set(knownUrls.map(vacancyNumber));
  return entries.filter((entry) => !known.has(vacancyNumber(entry.url)));
}

/** The beginning of the text, for choosing. Cut between characters, not inside one. */
export const beginning = (entry: FeedEntry) =>
  Array.from(readableText(entry.description).replace(/\s+/g, " ")).slice(0, 300).join("");
