export const pagePadding = "px-4 pt-4.5 pb-8 icons:px-6 icons:pt-7 icons:pb-10 names:px-8";

type Props = { title: string; action?: React.ReactNode; children: React.ReactNode };

/** A page beside the menu. */
export function Page({ title, action, children }: Props) {
  return (
    <div className={`${pagePadding} flex animate-appear flex-col gap-4.5 icons:gap-5.5`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-title font-medium">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  );
}
