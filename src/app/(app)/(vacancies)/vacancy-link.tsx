"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

/** Marks the open vacancy. The shared layout is not told which one it is, so this reads the address. */
export function VacancyLink({ id, isFirst, children }: { id: string; isFirst: boolean; children: React.ReactNode }) {
  const params = useParams<{ id?: string }>();
  // The home page shows the first vacancy of the list. An address may hold the id in capitals.
  const isOpen = params.id ? params.id.toLowerCase() === id : isFirst;

  return (
    <Link
      href={`/vacancies/${id}`}
      // Every page is rendered on request, so loading links in advance would only add requests.
      prefetch={false}
      aria-current={isOpen ? "page" : undefined}
      className="flex flex-col gap-0.5 rounded-control p-2.5 no-underline transition-colors hover:bg-surface wide:aria-[current]:bg-raised"
    >
      {children}
    </Link>
  );
}
