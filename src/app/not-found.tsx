import Link from "next/link";

// The page that Next.js would show uses inline styles, which the content security policy blocks.
export default function NotFound() {
  return (
    <main className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <Link href="/">Go to the home page</Link>
    </main>
  );
}
