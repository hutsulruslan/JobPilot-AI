import Link from "next/link";
import { Page } from "@/components/page";

export default function NotFound() {
  return (
    <Page title="Page not found">
      <p>
        <Link href="/">Go to the home page</Link>
      </p>
    </Page>
  );
}
