import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Github, Linkedin, Mail } from "lucide-react";

/**
 * Server component on purpose: the headline, proof and product screenshot are
 * in the HTML and visible on first paint, without waiting for JavaScript.
 */

const RESUME = "https://drive.google.com/file/d/17lmURlHIjW8VCMQNHw-ddDGYOg_t6iGM/view";

const links = [
  { name: "GitHub", href: "https://github.com/AananMunna", icon: Github },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/aanan-munna/", icon: Linkedin },
  { name: "Email", href: "mailto:aananmunna420@gmail.com", icon: Mail },
];

const proof = [
  ["Eqrah", "School SaaS I built most of the frontend for"],
  ["CourierGo", "Courier platform I built end to end"],
  ["Al Jaami", "Frontend Developer, Jul 2025 – Apr 2026"],
];

export default function Hero() {
  return (
    <section className="relative bg-bg">
      <div aria-hidden className="hero-ambient pointer-events-none absolute inset-0" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-16 pt-24 sm:px-8 lg:min-h-[100svh] lg:grid-cols-12 lg:gap-12 lg:pt-24">
        <div className="lg:col-span-6">
          <div className="flex items-center gap-3">
            <Image
              src="/images/aanan.webp"
              alt=""
              width={48}
              height={48}
              priority
              className="h-12 w-12 rounded-full border hairline bg-white object-cover object-top"
            />
            <div>
              <p className="text-[15px] font-semibold leading-tight text-fg">Aanan Munna</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[13px] leading-tight text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Open to remote roles and freelance work
              </p>
            </div>
          </div>

          <h1 className="mt-6 text-[clamp(2.1rem,4.6vw,3.6rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-fg">
            Full-stack developer who ships <span className="text-accent">real products.</span>
          </h1>

          <p className="mt-4 max-w-xl text-[16px] leading-relaxed text-muted sm:text-[17.5px]">
            I build web apps with Next.js, Node and PostgreSQL or MongoDB: the screens people use, the API behind
            them and the data underneath.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a href="#work" className="hover-target btn-primary">
              See my work
            </a>
            <Link href="/contact" className="hover-target btn-ghost">
              Hire me <ArrowUpRight size={15} />
            </Link>
            <a href={RESUME} target="_blank" rel="noopener noreferrer" className="hover-target btn-ghost">
              Resume <ArrowUpRight size={15} />
            </a>
          </div>

          <ul className="mt-6 flex gap-5">
            {links.map(({ name, href, icon: Icon }) => (
              <li key={name}>
                <a
                  href={href}
                  target={href.startsWith("mailto") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  className="hover-target inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-muted transition-colors hover:text-accent"
                >
                  <Icon size={16} strokeWidth={1.7} /> {name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <figure className="lg:col-span-6">
          <Link
            href="/projects/eqrah"
            className="group relative block aspect-[1586/992] overflow-hidden rounded-2xl border hairline shadow-2xl"
          >
            <Image
              src="/images/eqrah-v2.webp"
              alt="Eqrah school management dashboard"
              fill
              priority
              sizes="(min-width: 1280px) 600px, (min-width: 1024px) 48vw, 100vw"
              className="object-cover"
            />
          </Link>
          <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-muted">
            <span>Eqrah: a live multi-tenant school management SaaS (team project)</span>
            <a
              href="https://eqrah.com.bd/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover-target inline-flex items-center gap-1 font-semibold text-accent"
            >
              Visit live site <ArrowUpRight size={14} />
            </a>
          </figcaption>
        </figure>

        <dl className="grid gap-px overflow-hidden rounded-2xl border hairline bg-[var(--line)] sm:grid-cols-3 lg:col-span-12">
          {proof.map(([k, v]) => (
            <div key={k} className="bg-bg px-5 py-4">
              <dt className="text-[17px] font-semibold tracking-tight text-fg">{k}</dt>
              <dd className="mt-0.5 text-[13.5px] leading-snug text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
