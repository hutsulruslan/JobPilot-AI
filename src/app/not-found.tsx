import Link from "next/link";
import { SimplePage } from "@/components/simple-page";

// The page that Next.js would show uses inline styles, which the content security policy blocks.
export default function NotFound() {
  return (
    <SimplePage title="Page not found">
      <Link href="/">Go to the home page</Link>
    </SimplePage>
  );
}
