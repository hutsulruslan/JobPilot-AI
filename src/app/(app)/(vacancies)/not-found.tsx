import { Page } from "@/components/page";

/** Stands in the place of the vacancy: this page is rendered inside the shared layout, beside the list. */
export default function VacancyNotFound() {
  return (
    <div data-vacancy-page>
      <Page title="Page not found">
        <p>
          {/* Loads the list again too. A Link would keep the old list, whose first vacancy may differ from the shown one. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Go to the home page</a>
        </p>
      </Page>
    </div>
  );
}
