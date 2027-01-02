import { z } from "zod";

// The only address that JobPilot requests at a job source. Nothing from a user, an assistant or a vacancy
// ever becomes part of it, only of the query.
const feedAddress = "https://djinni.co/jobs/rss/";
const maxBytes = 2 * 1024 * 1024;
const maxMilliseconds = 10_000;
const keptFor = 10 * 60 * 1000;
const maxKept = 20;
// Djinni allows 50 a minute. One search needs at most 10.
// shortcut: each server counts alone; count in the database when several servers run at once.
const maxRequestsPerMinute = 25;

/** The feed cannot be read. The message says why and never contains anything from the feed. */
export class DjinniUnavailable extends Error {}

const feedEntry = z.object({
  title: z.string().min(1),
  category: z.string(),
  /** The address of a vacancy at Djinni, and nothing else that a feed could name. */
  url: z.string().regex(/^https:\/\/djinni\.co\/jobs\/\d+-[\w%-]*\/$/),
  /** The full text with its markup, as Djinni writes it. */
  description: z.string(),
  // Date.parse alone also accepts words around a date.
  date: z
    .string()
    .regex(/^[A-Z][a-z]{2}, \d{1,2} [A-Z][a-z]{2} \d{4} \d\d:\d\d:\d\d ([+-]\d{4}|GMT)$/)
    .transform(Date.parse)
    .refine((time) => !Number.isNaN(time)),
});

export type FeedEntry = z.infer<typeof feedEntry>;

const characters = new Map([["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"]]);

/** Undoes the escaping of XML once. An entity of HTML inside the text stays as Djinni wrote it. */
function unescapeXml(text: string) {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w*));?/gi, (_, decimal, hex, name) => {
    const code = decimal ? Number(decimal) : hex ? parseInt(hex, 16) : undefined;
    const character = code === undefined ? characters.get(name) : code <= 0x10ffff ? String.fromCodePoint(code) : undefined;
    // Includes entities that a document could declare itself. They are never expanded.
    if (character === undefined) throw new DjinniUnavailable("unknown entity");
    return character;
  });
}

/** Reads the one flat shape that the feed has. Everything else is an error, not an empty list. */
export function parseFeed(xml: string): FeedEntry[] {
  const [, ...items] = xml.split("<item>");
  const isComplete = /^\s*(<\?xml[^>]*>\s*)?<rss\s[^>]*>\s*<channel>/.test(xml) && /<\/channel>\s*<\/rss>\s*$/.test(xml);
  if (!isComplete || /<item[^>]/.test(xml) || items.some((item) => item.split("</item>").length !== 2)) {
    throw new DjinniUnavailable("unknown shape");
  }

  return items.map((item) => {
    /** The texts of all elements with this name. Inside of them "<" is always escaped. */
    const texts = (name: string) =>
      [...item.matchAll(new RegExp(`<${name}>([^<]*)</${name}>`, "g"))].map((match) => unescapeXml(match[1] ?? "").trim());
    const only = (name: string) => {
      const found = texts(name);
      return found.length === 1 ? found[0] : undefined;
    };
    const entry = feedEntry.safeParse({
      title: only("title"),
      category: texts("category").join(", "),
      url: only("link"),
      description: only("description"),
      date: only("pubDate"),
    });
    if (!entry.success) throw new DjinniUnavailable(`unknown shape of ${entry.error.issues[0]?.path.join(".")}`);
    return entry.data;
  });
}

async function readLimited(body: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  // Leaving the loop early also ends the connection.
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new DjinniUnavailable("answer too large");
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

async function requestFeed(query: string) {
  try {
    const response = await fetch(`${feedAddress}?${query}`, {
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      // Also ends an answer that arrives too slowly.
      signal: AbortSignal.timeout(maxMilliseconds),
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new DjinniUnavailable(`status ${response.status}`);
    }
    return parseFeed(await readLimited(response.body));
  } catch (error) {
    if (error instanceof DjinniUnavailable) throw error;
    throw new DjinniUnavailable(error instanceof Error ? error.name : "no answer");
  }
}

// Shared by all users of this server: the feed is public, and the key holds only search words.
const kept = new Map<string, { until: number; entries: Promise<FeedEntry[]> }>();
let requestTimes: number[] = [];

/** Forgets every answer. For tests. */
export function forgetFeeds() {
  kept.clear();
  requestTimes = [];
}

/** The answer of Djinni for these words, as it is. Djinni may have ignored them, see search.ts. */
export function readFeed(words: string[], remote: boolean) {
  const query = new URLSearchParams({ all_keywords: words.join(" ").toLowerCase() });
  if (remote) query.set("employment", "remote");
  const key = query.toString();

  const now = Date.now();
  const known = kept.get(key);
  if (known && known.until > now) return known.entries;

  requestTimes = requestTimes.filter((time) => time > now - 60_000);
  if (requestTimes.length >= maxRequestsPerMinute) return Promise.reject(new DjinniUnavailable("too many requests"));
  requestTimes.push(now);

  const entries = requestFeed(key);
  kept.delete(key);
  kept.set(key, { until: now + keptFor, entries });
  const oldest = kept.keys().next().value;
  if (kept.size > maxKept && oldest !== undefined) kept.delete(oldest);
  // A failure is not kept, so the next call asks again.
  entries.catch(() => kept.get(key)?.entries === entries && kept.delete(key));
  return entries;
}
