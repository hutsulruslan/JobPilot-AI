import { Logo } from "./logo";

/** A page with one short message or form. */
export function SimplePage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <Logo />
      <h1 className="text-title font-medium">{title}</h1>
      {children}
    </main>
  );
}
