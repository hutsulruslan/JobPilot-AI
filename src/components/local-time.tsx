"use client";

import { useSyncExternalStore } from "react";
import { nameDay } from "@/lib/vacancies/present";

const never = () => () => {};

/** The server does not know the time zone, so it writes UTC. The browser then shows its own time. */
export function LocalTime({ value }: { value: string }) {
  const date = new Date(value);
  const text = useSyncExternalStore(
    never,
    () => date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
    () => `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`,
  );

  return <time dateTime={date.toISOString()}>{text}</time>;
}

/** Only the day, in words: "today", "2 days ago". */
export function LocalDay({ value }: { value: string }) {
  const date = new Date(value);
  const text = useSyncExternalStore(
    never,
    () => nameDay(date),
    () => `on ${date.toISOString().slice(0, 10)}`,
  );

  return <time dateTime={date.toISOString()}>{text}</time>;
}
