"use client";

import { button } from "@/components/button";
import { SimplePage } from "@/components/simple-page";

// Here and not beside the vacancies: an error page does not catch errors of the layout in its own
// folder, and that layout loads the list. The server has already logged the cause.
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
