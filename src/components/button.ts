const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 font-medium no-underline disabled:bg-surface disabled:text-muted";

/** Classes instead of a component, because links look like buttons too. */
export const button = {
  primary: `${base} bg-ink text-canvas hover:opacity-90`,
  secondary: `${base} bg-raised hover:bg-line`,
  danger: `${base} border border-fail text-fail hover:bg-raised`,
};
