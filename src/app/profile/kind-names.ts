import type { Kind } from "@/lib/profile/schema";

/** One fact of each kind. */
export const kindNames: Record<Kind, string> = {
  experience: "Experience",
  project: "Project",
  skill: "Skill",
  education: "Education",
  language: "Language",
};
