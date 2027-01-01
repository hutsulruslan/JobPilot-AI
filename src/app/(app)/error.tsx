"use client";

import { OctagonX } from "lucide-react";
import { button } from "@/components/button";
import { pagePadding } from "@/components/page";

// Also catches errors of the layout that loads the vacancy list. The server has already logged the cause.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div className={pagePadding}>
      <title>Loading failed, JobPilot AI</title>
      <div className="flex items-start gap-3 rounded-card bg-surface px-4 py-3.5">
        <OctagonX size={18} strokeWidth={1.6} className="mt-0.5 shrink-0 text-fail" />
        <div className="flex flex-col items-start gap-3">
          <div>
            <h1 className="font-medium">JobPilot could not load this page</h1>
            <p role="alert" className="text-muted">
              Your data is safe. Try again, and if it repeats, wait a few minutes.
            </p>
          </div>
          <button type="button" onClick={() => retry()} className={button.secondary}>
            Try again
          </button>
        </div>
      </div>
    </div>
  );
}
