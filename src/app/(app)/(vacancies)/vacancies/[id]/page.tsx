import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { readVacancy } from "@/lib/vacancies/read";
import { Vacancy } from "../../vacancy";

export async function generateMetadata({ params }: PageProps<"/vacancies/[id]">): Promise<Metadata> {
  const vacancy = await readVacancy((await params).id);
  return vacancy ? { title: vacancy.title } : {};
}

export default async function VacancyPage({ params }: PageProps<"/vacancies/[id]">) {
  const vacancy = await readVacancy((await params).id);
  // The same answer for a malformed, an unknown and a foreign id.
  if (!vacancy) notFound();

  return (
    <div data-vacancy-page>
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 px-4 pt-2 text-muted no-underline icons:px-6 wide:hidden">
        <ArrowLeft size={18} strokeWidth={1.6} />
        All vacancies
      </Link>
      <Vacancy vacancy={vacancy} Title="h1" Heading="h2" />
    </div>
  );
}
