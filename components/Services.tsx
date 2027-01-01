import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const services = [
  {
    title: "Business and portfolio websites",
    text: "A fast, responsive site that shows what you do and makes it easy to contact you.",
    proof: "Example: Mohidul",
    href: "/projects/mohidul",
  },
  {
    title: "Web apps and dashboards",
    text: "Screens your team uses every day: records, fees, documents, reports and roles.",
    proof: "Example: Eqrah",
    href: "/projects/eqrah",
  },
  {
    title: "Full-stack products",
    text: "Frontend, API, database and login together, from the first version to launch.",
    proof: "Example: CourierGo",
    href: "/projects/couriergo",
  },
];

const steps = [
  ["Understand", "We talk through what you need and who will use it."],
  ["Write it down", "You get a short scope document, so we agree on what is being built."],
  ["Advance payment", "A part payment confirms the project before work starts."],
  ["Design", "The screens are designed in Figma. Coding starts after you approve them."],
  ["Build", "The approved design becomes a working, responsive product."],
  ["Launch", "I deploy it and make sure it is ready for real users."],
];

export default function Services() {
  return (
    <section id="services" className="relative z-20 border-t hairline bg-bg">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <p className="eyebrow">Services</p>
        <h2 className="section-title mt-3">
          What I can build <span className="text-accent">for you.</span>
        </h2>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {services.map((s) => (
            <article key={s.title} className="card flex flex-col p-6">
              <h3 className="text-xl font-semibold tracking-tight text-fg">{s.title}</h3>
              <p className="mt-3 flex-1 text-[15.5px] leading-relaxed text-muted">{s.text}</p>
              <Link href={s.href} className="hover-target mt-4 inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-accent">
                {s.proof} <ArrowUpRight size={15} />
              </Link>
            </article>
          ))}
        </div>

        <h3 className="mt-14 text-2xl font-semibold tracking-tight text-fg">How a project runs</h3>
        <ol className="mt-6 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {steps.map(([title, text], i) => (
            <li key={title} className="border-t hairline pt-4">
              <p className="font-mono text-[12px] text-accent">0{i + 1}</p>
              <p className="mt-1 text-[17px] font-semibold text-fg">{title}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>

        <Link href="/contact" className="hover-target btn-primary mt-10">
          Tell me about your project <ArrowUpRight size={15} />
        </Link>
      </div>
    </section>
  );
}
