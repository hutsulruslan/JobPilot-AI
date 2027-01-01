// "J with a wing": the letter of Job, and three feathers for Pilot.
const letter = "M35 8v21a10.5 10.5 0 0 1-21 0";
const wing = "M38.25 8.25H5M35 15.5H12M35 22.75H19";

export function Logo({ nameClassName }: { nameClassName?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-base font-semibold whitespace-nowrap">
      <svg viewBox="0 0 48 48" width="24" height="24" fill="none" stroke="currentColor" aria-hidden="true">
        <path strokeWidth="6.5" d={letter} />
        <path strokeWidth="4.5" d={wing} />
      </svg>
      <span className={nameClassName}>JobPilot AI</span>
    </span>
  );
}

/** The icon of the browser tab. A data address, because src/proxy.ts sends signed-out visitors away from a file. */
export const iconUrl = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 64 64"><rect x="-8" y="-8" width="64" height="64" rx="14" fill="#0a0a0b"/><g fill="none" stroke="#f4f4f5"><path stroke-width="6.5" d="${letter}"/><path stroke-width="4.5" d="${wing}"/></g></svg>`,
)}`;
