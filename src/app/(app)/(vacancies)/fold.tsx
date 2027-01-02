"use client";

import { ChevronRight } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

type Props = { title: React.ReactNode; ids: string[]; firstId: string | undefined; isOpenAtFirst: boolean; children: React.ReactNode };

/** A group of the list that can be closed. It opens by itself for the vacancy that the page shows. */
export function Fold({ title, ids, firstId, isOpenAtFirst, children }: Props) {
  // As in VacancyLink: the shared layout is not told which vacancy is open.
  const shown = useParams<{ id?: string }>().id?.toLowerCase() ?? firstId;
  const [choice, setChoice] = useState<{ isOpen: boolean; at: string | undefined } | null>(null);
  const holdsShown = shown !== undefined && ids.includes(shown);
  // What the user chose stays, until this group gets to hold the open vacancy.
  const isOpen = (holdsShown && choice?.at !== shown) || (choice?.isOpen ?? isOpenAtFirst);

  return (
    <details
      open={isOpen}
      // Also reports the changes that React makes. Only a difference comes from the user.
      onToggle={({ currentTarget }) => currentTarget.open !== isOpen && setChoice({ isOpen: currentTarget.open, at: holdsShown ? shown : undefined })}
      className="group"
    >
      <summary className="flex min-h-11 list-none items-center gap-2 rounded-control px-2.5 text-small">
        <ChevronRight size={16} strokeWidth={1.6} className="shrink-0 transition-transform group-open:rotate-90" />
        {title}
        <span className="ml-auto text-muted">
          {ids.length}
          <span className="sr-only"> in this group</span>
        </span>
      </summary>
      {children}
    </details>
  );
}
