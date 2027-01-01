import type { Metadata } from "next";
import { FactPage } from "../fact-page";

export const metadata: Metadata = { title: "Add a fact" };

export default function NewFactPage() {
  return <FactPage title="Add a fact" id={null} saving="Saving confirms the fact, so the next analysis can cite it." />;
}
