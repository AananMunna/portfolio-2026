import type { Metadata } from "next";
import Experience from "@/components/Experience";

export const metadata: Metadata = {
  title: "Experience",
  description: "Where Aanan Munna has worked and what he shipped there: a multi-tenant school management SaaS built with Next.js, Node and MongoDB.",
};

export default function ExperiencePage() {
  return (
    <main className="relative bg-bg">
      <h1 className="sr-only">Experience</h1>
      <Experience />
    </main>
  );
}
