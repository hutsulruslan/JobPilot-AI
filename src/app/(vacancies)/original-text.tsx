import { ExternalLink, Quote } from "lucide-react";
import { button } from "@/components/button";
import { isLongText, parseSourceUrl } from "@/lib/vacancies/present";

type Props = { text: string; url: string | null; Heading: "h2" | "h3" };

/** The stored text as a quote. A stranger wrote it, so it is plain text without markup or links. */
export function OriginalText({ text, url, Heading }: Props) {
  const source = parseSourceUrl(url);

  return (
    <section aria-labelledby="original" className="group flex flex-col items-start gap-3 rounded-card border border-line bg-quote p-4">
      <Heading id="original" className="flex items-center gap-2 text-small text-muted">
        <Quote size={15} strokeWidth={1.6} />
        Original text, written outside JobPilot
      </Heading>
      {/* The whole text is always in the page. The switch below only removes the limit of 12 lines. */}
      <blockquote
        dir="auto"
        className={`outside-text max-w-[68ch] ${isLongText(text) ? "line-clamp-12 group-has-[details[open]]:line-clamp-none" : ""}`}
      >
        {text}
      </blockquote>
      {isLongText(text) && (
        <details>
          <summary className={`${button.secondary} list-none`}>
            <span className="group-has-[details[open]]:hidden">Show full text</span>
            <span className="hidden group-has-[details[open]]:inline">Show less</span>
          </summary>
        </details>
      )}
      {source && (
        <a href={source.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-7 items-center gap-1.5 text-small">
          <ExternalLink size={14} strokeWidth={1.6} className="shrink-0" />
          Open the vacancy at {source.host}
        </a>
      )}
    </section>
  );
}
