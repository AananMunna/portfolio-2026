'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { projects, projectSlug } from './Projectsdata';

const workLabel = (type: 'company' | 'personal') =>
  type === 'company' ? 'Company work' : 'Personal project';

/** So the browser Back button returns to this card, not the top of the page. */
const rememberSpot = () => {
  try {
    sessionStorage.setItem('nav-target', '#work');
  } catch {}
};

export default function ProjectsAppStore() {
  if (!projects.length) return null;

  return (
    <section
      id="work"
      aria-labelledby="projects-heading"
      className="bg-bg py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* Section header */}
        <header className="mb-12 border-b border-fg/10 pb-8 sm:mb-16 sm:pb-10">
          <div className="grid gap-8 md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <p className="mb-5 flex items-center gap-3 text-xs font-medium uppercase tracking-[0.18em] text-muted">
                <span aria-hidden="true" className="h-px w-8 bg-accent" />
                Portfolio
              </p>

              <h2
                id="projects-heading"
                className="section-title"
              >
                Selected <span className="text-accent">works.</span>
              </h2>
            </div>

            <div className="flex flex-col gap-5 md:col-span-5 md:pb-1">
              <p className="max-w-md text-sm leading-6 text-muted sm:text-base sm:leading-7">
                Each project has a case study: the problem, my part in it and how it works.
              </p>

              <p className="text-xs font-medium tabular-nums uppercase tracking-[0.14em] text-muted">
                {String(projects.length).padStart(2, '0')} Projects
              </p>
            </div>
          </div>
        </header>

        {/* Equal cards, strongest own project first */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-3">
          {projects.map((project) => {
            // Optional `tags` field on a project; falls back to its category.
            const rawTags = (project as { tags?: string[] }).tags;
            const tags =
              Array.isArray(rawTags) && rawTags.length
                ? rawTags
                : [project.category];

            const href = `/projects/${projectSlug(project)}`;

            return (
              <article key={project.id} className="flex min-w-0 flex-col">
                <Link
                  href={href}
                  onClick={rememberSpot}
                  aria-label={`Read the ${project.title} case study`}
                  className={`group relative block w-full overflow-hidden bg-[#e9e9e9] outline-none hover-target focus-visible:ring-2 focus-visible:ring-accent aspect-[7/5]`}
                >
                  <Image
                    src={project.image}
                    alt={`${project.title} project preview`}
                    fill
                    // real rendered widths, so the browser never downloads more than the card needs
                    sizes="(min-width: 1280px) 390px, (min-width: 768px) 33vw, 100vw"
                    className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </Link>

                <p
                  className={`mt-4 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] ${
                    project.workType === 'company' ? 'text-accent' : 'text-muted'
                  }`}
                >
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
                  {workLabel(project.workType)} · {project.role}
                </p>
                <h3 className="mt-2 font-display text-2xl font-medium leading-tight tracking-tight text-fg sm:text-3xl">
                  {project.title}
                </h3>
                <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{project.tagline}</p>

                <ul className="mt-3 flex flex-wrap gap-2">
                  {tags.slice(0, 5).map((tag) => (
                    <li key={tag} className="rounded-sm bg-fg/5 px-3 py-1.5 text-[11px] font-medium text-muted">
                      {tag}
                    </li>
                  ))}
                </ul>

                <div className="mt-auto flex gap-6 pt-3 text-[14px] font-semibold">
                  <Link href={href} onClick={rememberSpot} className="hover-target inline-flex min-h-11 items-center gap-1 text-accent">
                    Case study <ArrowUpRight size={15} />
                  </Link>
                  {project.link && (
                    <a
                      href={project.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover-target inline-flex min-h-11 items-center gap-1 text-fg"
                    >
                      Live site <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}