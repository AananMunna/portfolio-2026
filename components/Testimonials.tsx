import { testimonials } from "@/lib/testimonials";

export default function Testimonials() {
  if (testimonials.length === 0) return null;

  return (
    <section className="relative z-20 border-t hairline bg-bg">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24">
        <p className="eyebrow">Feedback</p>
        <h2 className="section-title mt-3">
          What people <span className="text-accent">say.</span>
        </h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {testimonials.map((t) => (
            <figure key={t.name} className="card p-6 sm:p-8">
              <blockquote className="text-[17px] leading-relaxed text-fg">{t.quote}</blockquote>
              <figcaption className="mt-4 text-[14px] text-muted">
                <span className="font-semibold text-fg">{t.name}</span> · {t.role}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
