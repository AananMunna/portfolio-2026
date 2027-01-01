import Image, { getImageProps } from "next/image";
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

function Socials({ className }: { className: string }) {
  return (
    <ul className={`gap-5 ${className}`}>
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
      {/* the top bar has its own Resume button from lg up */}
      <li className="lg:hidden">
        <a
          href={RESUME}
          target="_blank"
          rel="noopener noreferrer"
          className="hover-target inline-flex min-h-11 items-center gap-1 text-[14px] font-medium text-muted hover:text-accent"
        >
          Resume <ArrowUpRight size={14} />
        </a>
      </li>
    </ul>
  );
}

export default function Hero() {
  // two crops of the same screen, so the numbers stay readable on a phone
  const shot = { alt: "CourierGo admin dashboard showing demo shipment numbers", sizes: "(min-width: 1280px) 600px, (min-width: 1024px) 48vw, 100vw" };
  const { props: wide } = getImageProps({ ...shot, src: "/images/courier-dashboard.webp", width: 1600, height: 1000, priority: true });
  const { props: phone } = getImageProps({ ...shot, src: "/images/courier-dashboard-phone.webp", width: 960, height: 600, priority: true });

  return (
    <section className="relative bg-bg">
      <div aria-hidden className="hero-ambient pointer-events-none absolute inset-0" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-7 px-5 pb-16 pt-24 sm:px-8 lg:min-h-[100svh] lg:grid-cols-12 lg:gap-12 lg:pt-24">
        <div className="lg:col-span-6">
          <div className="flex items-center gap-3.5">
            <Image
              src="/images/aanan.webp"
              alt="Aanan Munna"
              width={64}
              height={64}
              priority
              className="h-16 w-16 rounded-full border hairline bg-white object-cover object-top"
            />
            <div>
              <p className="text-[17px] font-semibold leading-tight text-fg">Aanan Munna</p>
              <p className="mt-1 flex items-center gap-1.5 text-[13px] leading-tight text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Open to remote roles and freelance work
              </p>
            </div>
          </div>

          <h1 className="mt-5 text-balance text-[clamp(1.9rem,4.2vw,3.3rem)] font-semibold leading-[1.12] tracking-[-0.035em] text-fg">
            I build <span className="text-accent">school and courier management</span> apps.
          </h1>

          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-muted sm:text-[17.5px]">
            Full-stack developer working with Next.js and Node, from the screen to the database.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <a href="#work" className="hover-target btn-primary">
              See my work
            </a>
            <Link href="/contact" className="hover-target btn-ghost">
              Hire me <ArrowUpRight size={15} />
            </Link>
          </div>

          <Socials className="mt-6 hidden lg:flex" />
        </div>

        <figure className="lg:col-span-6">
          <Link
            href="/projects/couriergo"
            className="relative block aspect-[16/10] overflow-hidden rounded-2xl border hairline bg-white shadow-2xl"
          >
            <picture>
              <source media="(max-width: 639px)" srcSet={phone.srcSet} sizes={phone.sizes} />
              {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
              <img {...wide} className="h-full w-full object-cover" />
            </picture>
          </Link>
          <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[13.5px] text-muted">
            <span>CourierGo admin dashboard, built end to end by me. Shown with demo data.</span>
            <a
              href="https://couriergo.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover-target inline-flex items-center gap-1 font-semibold text-accent"
            >
              Visit live site <ArrowUpRight size={14} />
            </a>
          </figcaption>
          <Socials className="mt-3 flex flex-wrap lg:hidden" />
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
