"use client";

import { button } from "@/components/button";
import { SimplePage } from "@/components/simple-page";

// Only for failures of the shared layout itself. Everything inside it has (app)/error.tsx, which keeps the
// menu. The server has already logged the cause.
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <SimplePage title="JobPilot could not load this page">
      <title>Loading failed, JobPilot AI</title>
      <p role="alert">Your data is safe. Try again, and if it repeats, wait a few minutes.</p>
      <button type="button" onClick={() => retry()} className={`${button.primary} self-start`}>
        Try again
      </button>
    </SimplePage>
  );
}
