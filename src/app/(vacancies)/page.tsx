import { groupVacancies } from "@/lib/vacancies/present";
import { readVacancies, readVacancy } from "@/lib/vacancies/read";
import { Vacancy } from "./vacancy";

export default async function HomePage() {
  const first = groupVacancies(await readVacancies())[0]?.vacancies[0];
  const vacancy = first && (await readVacancy(first.id));

  return (
    <>
      <h1 className="sr-only">Your vacancies</h1>
      {/* The server cannot know the width. On a narrow screen the home page is only the list. */}
      {vacancy && (
        <div className="max-wide:hidden">
          <Vacancy vacancy={vacancy} Title="h2" Heading="h3" />
        </div>
      )}
    </>
  );
}
