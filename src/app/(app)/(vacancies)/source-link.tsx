import { ExternalLink } from "lucide-react";
import { parseSourceUrl } from "@/lib/vacancies/present";

/** Names the host that it really opens. Nothing without an address that opens a website. */
export function SourceLink({ url }: { url: string | null }) {
  const source = parseSourceUrl(url);
  if (!source) return null;

  return (
    <a href={source.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-7 items-center gap-1.5 text-small">
      Open the vacancy at {source.host}
      <ExternalLink size={14} strokeWidth={1.6} className="shrink-0" />
    </a>
  );
}
