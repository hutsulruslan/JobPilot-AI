import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { vi } from "vitest";
import { forgetFeeds } from "@/lib/djinni/feed";

const feedAddress = "https://djinni.co/jobs/rss/";

export type Posting = { number: number; title?: string; category?: string; text?: string; date?: string };

const escapeXml = (text: string) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const addressOf = ({ number }: Posting) => `https://djinni.co/jobs/${number}-fictional-vacancy/`;

/** One entry in the shape of the real feed, also with its empty category at the end. */
export const item = (posting: Posting) => {
  const { number, title = `Developer ${number}`, category = "JavaScript", text = "<p>React.</p>", date = "Wed, 30 Dec 2026 19:03:18 +0200" } = posting;
  const url = addressOf(posting);
  return `<item><title>${escapeXml(title)}</title><link>${url}</link><description>${escapeXml(text)}</description><pubDate>${date}</pubDate><guid>${url}</guid><category>${escapeXml(category)}</category><category/></item>`;
};

/** A whole feed. Everything in it is invented. */
export const feed = (...items: string[]) =>
  `<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Latest Job Vacancies at Djinni</title><link>http://djinni.co/jobs/</link><atom:link href="http://djinni.co/jobs/rss/" rel="self"/><category>JavaScript</category>${items.join("")}</channel></rss>`;

export const words = (request: URL) => request.searchParams.get("all_keywords") ?? "";

/**
 * Stands in for Djinni: a server on this machine answers what JobPilot sends to the address of the feed. The
 * rest of a request is real. A request to any other website fails, so a test never leaves this machine.
 */
export async function startDjinni() {
  forgetFeeds();
  let answer: RequestListener = (_, response) => void response.end(feed());
  const server = createServer((request, response) => answer(request, response));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  const requests: URL[] = [];
  const headers: Headers[] = [];
  const realFetch = globalThis.fetch;
  const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return realFetch(input, init);
    requests.push(url);
    headers.push(new Headers(init?.headers));
    if (`${url.origin}${url.pathname}` !== feedAddress) throw new Error(`Unexpected request to ${url.host}`);
    return realFetch(`${origin}/jobs/rss/${url.search}`, init);
  });

  return {
    origin,
    requests,
    headers,
    /** Answers with a feed that may depend on the request. */
    serve: (choose: (request: URL) => string) =>
      void (answer = (request, response) => {
        response.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
        response.end(choose(new URL(request.url ?? "", origin)));
      }),
    respond: (listener: RequestListener) => void (answer = listener),
    reset: () => {
      forgetFeeds();
      requests.length = 0;
      headers.length = 0;
    },
    stop: async () => {
      spy.mockRestore();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

export type Djinni = Awaited<ReturnType<typeof startDjinni>>;
