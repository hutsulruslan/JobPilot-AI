"use client";

import { Check } from "lucide-react";
import { useEffect, useState } from "react";

let show: (message: string) => void = () => {};

/** Confirms for five seconds what the page shows anyway. Never the only place of a message. */
export const toast = (message: string) => show(message);

/** Stands in the layout, so that a message survives the way to another page. */
export function Toast() {
  const [current, setCurrent] = useState<{ message: string } | null>(null);

  useEffect(() => {
    show = (message) => setCurrent({ message });
  }, []);

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setCurrent(null), 5000);
    return () => clearTimeout(timer);
  }, [current]);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-4 z-30 flex justify-center max-icons:bottom-20">
      {current && (
        <p className="flex animate-appear items-center gap-2.5 rounded-control bg-ink px-4 py-3 text-canvas shadow-float">
          <Check size={18} strokeWidth={1.6} className="shrink-0" />
          {current.message}
        </p>
      )}
    </div>
  );
}
