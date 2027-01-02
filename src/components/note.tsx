import type { LucideIcon } from "lucide-react";

type Props = { Icon: LucideIcon; title: string; isFailure?: boolean; className?: string; children: React.ReactNode };

/** One thing to know, with an icon. Say what happened first, then what it means. */
export function Note({ Icon, title, isFailure = false, className = "bg-surface", children }: Props) {
  return (
    <div className={`flex items-start gap-3 rounded-card px-4 py-3.5 ${className}`}>
      <Icon size={18} strokeWidth={1.6} className={`mt-0.5 shrink-0 ${isFailure ? "text-fail" : ""}`} />
      <p className="min-w-0">
        <span className="block font-medium">{title}</span> <span className="text-muted">{children}</span>
      </p>
    </div>
  );
}
