import Link from "next/link";

/** Stands in the place of the vacancy: this page is rendered inside the shared layout, beside the list. */
export default function VacancyNotFound() {
  return (
    <div data-vacancy-page className="flex flex-col gap-6 px-4 py-5 wide:px-8 wide:py-7">
      <h1 className="text-title font-medium">Page not found</h1>
      <Link href="/">Go to the home page</Link>
    </div>
  );
}
