import Link from "next/link";
import { Page } from "@/components/page";
import type { FactInput } from "@/lib/profile/schema";
import { FactForm } from "./fact-form";

type Props = { title: string; id: string | null; fact?: FactInput; saving: string; children?: React.ReactNode };

/** The form, and beside it what saving does and whatever else the page offers. */
export function FactPage({ title, id, fact, saving, children }: Props) {
  return (
    <Page
      title={title}
      action={
        <Link href="/profile" prefetch={false}>
          Back to the profile
        </Link>
      }
    >
      <div className="beside">
        <FactForm id={id} fact={fact} />
        <div className="flex flex-col gap-3">
          <section className="card">
            <h2 className="text-heading font-medium">What saving does</h2>
            <p className="text-muted">{saving}</p>
          </section>
          {children}
        </div>
      </div>
    </Page>
  );
}
