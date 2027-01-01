import { notFound } from "next/navigation";

/** Takes every address without a page, so that its "not found" page has the menu too. */
export default function MissingPage() {
  notFound();
}
