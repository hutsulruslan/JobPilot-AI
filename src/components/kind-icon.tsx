import { Briefcase, Code, FolderGit2, GraduationCap, Languages } from "lucide-react";
import type { Kind } from "@/lib/profile/schema";

const icons = { experience: Briefcase, project: FolderGit2, skill: Code, education: GraduationCap, language: Languages };

/** Stands beside text that names the kind. */
export function KindIcon({ kind, size = 18 }: { kind: Kind; size?: number }) {
  const Icon = icons[kind];
  return <Icon size={size} strokeWidth={1.6} className="mt-0.5 shrink-0 text-muted" />;
}
