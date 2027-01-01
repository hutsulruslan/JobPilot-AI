import type { Metadata } from "next";
import { FactForm } from "../fact-form";

export const metadata: Metadata = { title: "Add a fact" };

export default function NewFactPage() {
  return (
    <>
      <h1 className="text-title font-medium">Add a fact</h1>
      <FactForm id={null} />
    </>
  );
}
