import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/page";
import { readCriteria } from "@/lib/search/read";
import { CriteriaForm } from "./criteria-form";

export const metadata: Metadata = { title: "Search criteria" };

export default async function CriteriaPage() {
  return (
    <Page
      title="Search criteria"
      action={
        <Link href="/" prefetch={false}>
          Back to the vacancies
        </Link>
      }
    >
      {/* Above the form, so that it is read before anything is typed, also on a phone. */}
      <p className="text-muted">
        Your Claude sends these to job sources as search terms. This is not the place for private details.
      </p>
      <div className="beside">
        <CriteriaForm criteria={await readCriteria()} />
        <section className="card">
          <h2 className="text-heading font-medium">What saving does</h2>
          <p className="text-muted">
            The next search uses the criteria. Vacancies that are already here stay. Claude reads the criteria, but
            cannot change them.
          </p>
        </section>
      </div>
    </Page>
  );
}
