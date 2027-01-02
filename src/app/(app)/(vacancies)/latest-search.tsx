import Link from "next/link";
import { LocalTime } from "@/components/local-time";
import type { Search } from "@/lib/search/read";

export function LatestSearch({ search, hasCriteria }: { search: Search | null; hasCriteria: boolean }) {
  return (
    <section aria-labelledby="latest-search" className="card gap-1.5 max-icons:mx-2.5">
      <h2 id="latest-search" className="text-heading font-medium">
        Latest search
      </h2>
      {search ? (
        <>
          <p>
            {search.added_count === 0
              ? "Claude searched and found nothing new."
              : `${search.added_count} new ${search.added_count === 1 ? "vacancy" : "vacancies"} added.`}
          </p>
          <p className="text-small text-muted">
            Started <LocalTime value={search.started_at} />, reported by Claude as {search.trigger}
          </p>
        </>
      ) : hasCriteria ? (
        <p>No search yet. It starts when you ask your Claude for new vacancies, or on a schedule.</p>
      ) : (
        <p>No search yet. First say what you are looking for. Then your Claude can search.</p>
      )}
      <Link href="/vacancies/criteria" prefetch={false} className="inline-flex min-h-7 items-center self-start">
        {hasCriteria ? "Edit search criteria" : "Add search criteria"}
      </Link>
    </section>
  );
}
