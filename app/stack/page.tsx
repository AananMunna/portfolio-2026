import type { Metadata } from "next";
import StackMatrix from "@/components/StackMatrix";

export const metadata: Metadata = {
  title: "Stack",
  description: "The tools Aanan Munna builds with every day: Next.js, React, Node.js, PostgreSQL, MongoDB and more, and how he actually uses each one.",
};

export default function StackPage() {
  return (
    <main className="relative bg-bg">
      <h1 className="sr-only">Technical stack</h1>
      <StackMatrix />
    </main>
  );
}
