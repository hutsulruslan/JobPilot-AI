import { ChevronDown, ExternalLink, Quote } from "lucide-react";
import { button } from "@/components/button";
import { isLongText, parseSourceUrl } from "@/lib/vacancies/present";
import type { FullVacancy } from "@/lib/vacancies/read";
import { readableText } from "@/lib/vacancies/source-text";

/** The stored text as a quote. A stranger wrote it, so it is plain text without markup or links. */
export function OriginalText({ vacancy }: { vacancy: FullVacancy }) {
  const text = readableText(vacancy.description);
  const source = parseSourceUrl(vacancy.url);

  return (
    <div className="group flex flex-col items-start gap-2 rounded-card border border-line bg-quote px-4.5 py-4">
      <p className="flex items-center gap-2 text-small text-muted">
        <Quote size={15} strokeWidth={1.6} className="shrink-0" />
        Quoted from the vacancy, not checked by JobPilot
      </p>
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
            <ChevronDown size={18} strokeWidth={1.6} className="transition-transform group-has-[details[open]]:rotate-180" />
            <span className="group-has-[details[open]]:hidden">Show full text</span>
            <span className="hidden group-has-[details[open]]:inline">Show less</span>
          </summary>
        </details>
      )}
      {source && (
        <a href={source.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-7 items-center gap-1.5 text-small">
          Open the vacancy at {source.host}
          <ExternalLink size={14} strokeWidth={1.6} className="shrink-0" />
        </a>
      )}
      {vacancy.search_id && (
        <p className="text-small text-muted">
          {source?.host === "djinni.co" ? "JobPilot took this text from Djinni." : "Your Claude copied this text."} The original decides.
        </p>
      )}
    </div>
  );
}
