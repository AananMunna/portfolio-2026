import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { stack } from "@/lib/stackData";

/** Scannable skills on the home page. The interactive version lives at /stack. */
export default function StackSummary() {
  return (
    <section className="relative z-20 border-t hairline bg-bg">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <p className="eyebrow">Technical stack</p>
        <h2 className="section-title mt-3">
          Tools I build <span className="text-accent">with.</span>
        </h2>
        <dl className="mt-10">
          {stack.map((group) => (
            <div key={group.title} className="grid gap-3 border-t hairline py-5 sm:grid-cols-[14rem_1fr]">
              <dt className="text-[14px] font-medium text-muted">{group.title}</dt>
              <dd>
                <ul className="flex flex-wrap gap-2">
                  {group.items.map((t) => (
                    <li key={t.name} className="rounded-full border hairline px-3.5 py-1.5 text-[14px] font-medium text-fg">
                      {t.name}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
        <Link href="/stack" className="hover-target btn-ghost mt-6">
          See how I use each one <ArrowUpRight size={15} />
        </Link>
      </div>
    </section>
  );
}
