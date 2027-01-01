"use client";

import { Unlink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { KindIcon } from "@/components/kind-icon";
import type { Kind } from "@/lib/profile/schema";

type Match = { requirement: string; explanation: string; factIds: string[] };
/** `known` is null when the fact was deleted or is no longer confirmed. */
export type CitedFact = {
  id: string;
  known: { kind: Kind; title: string; description: string; hasChanged: boolean } | null;
};
type Line = { match: number; factId: string; from: [x: number, y: number]; to: [x: number, y: number] };
type Props = { matches: Match[]; gaps: string[]; facts: CitedFact[]; notCited: number };

/** Each requirement beside the facts that prove it, connected by lines. Without room, the facts stand inside each match. */
export function Evidence({ matches, gaps, facts, notCited }: Props) {
  const graph = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [hasRoom, setHasRoom] = useState(false);
  const [pointed, setPointed] = useState<number | null>(null);
  const [focused, setFocused] = useState<number | null>(null);
  const active = pointed ?? focused;

  useEffect(() => {
    const root = graph.current;
    const column = root?.querySelector("[data-facts]");
    if (!root || !column) return;

    const measure = () => {
      const isVisible = column.getClientRects().length > 0;
      setHasRoom(isVisible);
      // The old lines stay, hidden. Removing them would draw them a second time when there is room again.
      if (isVisible) setLines(findLines(root, matches));
    };
    // Reports every box once at the start, then each change of the window, the text size or the font.
    const observer = new ResizeObserver(measure);
    for (const box of [root, ...root.querySelectorAll("[data-box]")]) observer.observe(box);
    return () => observer.disconnect();
  }, [matches]);

  const isActive = (match: number | undefined) => active !== null && match === active;
  const factById = new Map(facts.map((fact) => [fact.id, fact]));

  return (
    <section aria-label="Requirements and evidence" className="@container">
      <div className="flex justify-between pb-2.5 text-node text-muted">
        <p>They ask</p>
        {facts.length > 0 && <p className="w-[39%] @max-[540px]:hidden noscript:hidden">You have, confirmed</p>}
      </div>
      <div ref={graph} className="relative grid grid-cols-1 items-start justify-between gap-y-3 @min-[541px]:grid-cols-[47%_39%] noscript:grid-cols-1!">
        <ul data-matches className="flex min-w-0 flex-col gap-3">
          {matches.length === 0 && <li>No requirement is supported by your confirmed facts.</li>}
          {matches.map((match, index) => (
            <li
              key={index}
              data-box
              // Only where there are lines to follow. Elsewhere it would be a stop without a purpose.
              tabIndex={hasRoom ? 0 : undefined}
              onPointerEnter={() => setPointed(index)}
              onPointerLeave={() => setPointed(null)}
              onFocus={() => setFocused(index)}
              onBlur={() => setFocused(null)}
              data-active={isActive(index) || undefined}
              className="flex flex-col gap-1 rounded-card bg-surface px-4 py-3.5 transition-colors data-active:bg-raised"
            >
              <p dir="auto" className="outside-text leading-[1.35] font-medium">
                {match.requirement}
              </p>
              <p dir="auto" className="outside-text text-node text-muted">
                {match.explanation}
              </p>
              {/* With lines, this list is for screen readers only. */}
              <div className="mt-1 border-t border-line pt-2 text-small @min-[541px]:sr-only noscript:not-sr-only! noscript:mt-1! noscript:pt-2!">
                <p className="sr-only">Your facts</p>
                <ul className="flex flex-col gap-1.5">
                  {match.factIds.map((id) => (
                    <li key={id}>
                      <Fact fact={factById.get(id)} isBrief />
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          ))}
          {gaps.map((gap, index) => (
            <li key={`gap-${index}`} data-gap className="flex flex-col gap-1 rounded-card border border-dashed border-control px-4 py-3.5">
              <p dir="auto" className="outside-text leading-[1.35] font-medium">
                {gap}
              </p>
              <p className="text-node text-muted">Gap. No confirmed fact was cited.</p>
            </li>
          ))}
        </ul>
        {facts.length > 0 && (
          // The same facts as in the matches, so screen readers skip this copy.
          <div data-facts aria-hidden="true" className="flex min-w-0 flex-col gap-3 @max-[540px]:hidden noscript:hidden">
            {facts.map((fact) => (
              <div
                key={fact.id}
                data-box
                data-fact={fact.id}
                data-active={(active !== null && matches[active]?.factIds.includes(fact.id)) || undefined}
                className="rounded-card bg-surface px-4 py-3.5 transition-colors data-active:bg-raised"
              >
                <Fact fact={fact} />
              </div>
            ))}
            <p className="text-small text-muted">
              {notCited === 0
                ? "Every confirmed fact was cited."
                : notCited === 1
                  ? "1 other confirmed fact was not cited."
                  : `${notCited} other confirmed facts were not cited.`}
            </p>
          </div>
        )}
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full overflow-visible @max-[540px]:invisible @max-[540px]:overflow-hidden"
          fill="none"
        >
          {lines.map(({ match, factId, from, to }) => {
            const middle = (from[0] + to[0]) / 2;
            return (
              <g key={`${match} ${factId}`} data-active={isActive(match) || undefined} className="group">
                <path
                  pathLength="1"
                  strokeDasharray="1"
                  d={`M${from.join(" ")}C${middle} ${from[1]} ${middle} ${to[1]} ${to.join(" ")}`}
                  className={`animate-draw stroke-thread stroke-[1.25] transition-opacity group-data-active:stroke-ink group-data-active:stroke-[1.75] ${active !== null ? "not-group-data-active:opacity-38" : ""}`}
                />
                {[from, to].map(([x, y], end) => (
                  <circle key={end} cx={x} cy={y} r="2.5" className="animate-appear fill-ink" />
                ))}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

/** Briefly, it is only the title and what the user must know about it. */
function Fact({ fact, isBrief = false }: { fact: CitedFact | undefined; isBrief?: boolean }) {
  const gap = isBrief ? "gap-2" : "gap-2.5";
  const iconSize = isBrief ? 15 : 18;
  if (!fact?.known) {
    return (
      <div className={`flex text-muted ${gap}`}>
        <Unlink size={iconSize} strokeWidth={1.6} className="mt-0.5 shrink-0" />
        This evidence is no longer available.
      </div>
    );
  }
  const { kind, title, description, hasChanged } = fact.known;
  return (
    <div className={`flex ${gap}`}>
      <KindIcon kind={kind} size={iconSize} />
      <div className="min-w-0">
        <p dir="auto" className={`outside-text ${isBrief ? "" : "leading-[1.35] font-medium"}`}>
          {title}
        </p>
        {!isBrief && <p className="text-small text-muted">{description}</p>}
        {hasChanged && (
          <p className="text-small text-muted">
            This fact has changed since the analysis, so the explanation may not fit it any more.
          </p>
        )}
      </div>
    </div>
  );
}

/** From the right edge of each match to the left edge of each fact it cites, relative to the graph. */
function findLines(root: HTMLElement, matches: Match[]): Line[] {
  const origin = root.getBoundingClientRect();
  const matchBoxes = [...root.querySelectorAll("[data-matches] > [data-box]")].map((box) => box.getBoundingClientRect());

  return [...root.querySelectorAll<HTMLElement>("[data-fact]")].flatMap((element) => {
    const factId = element.dataset.fact ?? "";
    const box = element.getBoundingClientRect();
    const citing = matches.flatMap(({ factIds }, index) => (factIds.includes(factId) ? [index] : []));
    // Several lines end side by side, but never beside the box.
    const step = Math.min(9, (box.height - 20) / Math.max(1, citing.length - 1));

    return citing.flatMap((match, position): Line[] => {
      const start = matchBoxes[match];
      if (!start) return [];
      return [
        {
          match,
          factId,
          from: [start.right - origin.left, start.top + start.height / 2 - origin.top],
          to: [box.left - origin.left, box.top + box.height / 2 - origin.top + (position - (citing.length - 1) / 2) * step],
        },
      ];
    });
  });
}
