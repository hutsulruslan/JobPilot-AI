import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { AddForm } from "./add-form";

export const metadata: Metadata = { title: "Add a vacancy" };

export default function AddVacancyPage() {
  return (
    <Page
      title="Add a vacancy"
      action={
        <Link href="/" prefetch={false}>
          Back to the vacancies
        </Link>
      }
    >
      <div className="beside">
        <AddForm />
        <section className="card">
          <h2 className="text-heading font-medium">What happens next</h2>
          <p className="text-muted">The vacancy waits for the next run. Your Claude then compares it with your confirmed facts.</p>
          <p className="text-muted">Use this for sites that JobPilot cannot search.</p>
        </section>
      </div>
    </Page>
  );
}
