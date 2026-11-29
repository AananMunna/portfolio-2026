import type { Metadata } from "next";
import Projects from "@/components/Projects";

export const metadata: Metadata = {
  title: "Projects",
  description: "Selected work by Aanan Munna: company products and personal projects built with Next.js, React, Node and Postgres.",
};

export default function ProjectsPage() {
  return (
    <main className="relative bg-bg pt-12 sm:pt-16">
      <Projects />
    </main>
  );
}
