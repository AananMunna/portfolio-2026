'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { projects, projectSlug } from './Projectsdata';

/**
 * Staggered 3-step rhythm (repeats):
 *  0 → wide card, left
 *  1 → narrower card, right (top-aligned with the wide one)
 *  2 → wide card, centered on its own row
 */
const getCardLayout = (index: number) => {
  switch (index % 3) {
    case 0:
      return 'md:col-span-7';
    case 1:
      return 'md:col-span-5 md:self-start';
    default:
      return 'md:col-span-7 md:col-start-3';
  }
};

const workLabel = (type: 'company' | 'personal') =>
  type === 'company' ? 'Company work' : 'Personal project';

/** So the browser Back button returns to this card, not the top of the page. */
const rememberSpot = () => {
  try {
    sessionStorage.setItem('nav-target', '#work');
  } catch {}
};

const getImageRatio = (index: number) =>
  index % 3 === 1 ? 'aspect-[16/10]' : 'aspect-[7/5]';

/**
 * Light entrance: the image fades in and rises a little when it reaches the
 * screen. Only opacity and transform change, so it stays on the compositor,
 * and nothing covers the image while you are scrolling past.
 */
function Reveal({
  className = '',
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setShown(true);
        observer.disconnect(); // play once
      }
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <div
        className={`absolute inset-0 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none ${
          shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100'
        }`}
      >
        {children}
      </div>
    </div>
  );
}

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
                className="font-display text-5xl font-semibold leading-[0.95] tracking-tighter sm:text-6xl lg:text-7xl"
              >
                Selected <span className="text-accent">Works</span>
              </h2>
            </div>

            <div className="flex flex-col gap-5 md:col-span-5 md:pb-1">
              <p className="max-w-md text-sm leading-6 text-muted sm:text-base sm:leading-7">
                A curated selection of my recent work, showcasing clear
                thinking, practical problem-solving, and visually balanced
                digital experiences made with close attention to detail.
              </p>

              <p className="text-xs font-medium tabular-nums uppercase tracking-[0.14em] text-muted">
                {String(projects.length).padStart(2, '0')} Projects
              </p>
            </div>
          </div>
        </header>

        {/* Staggered grid */}
        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-12 md:gap-y-16 lg:gap-x-12">
          {projects.map((project, index) => {
            // Optional `tags` field on a project; falls back to its category.
            const rawTags = (project as { tags?: string[] }).tags;
            const tags =
              Array.isArray(rawTags) && rawTags.length
                ? rawTags
                : [project.category];

            const isNarrow = index % 3 === 1;

            return (
              <Link
                key={project.id}
                href={`/projects/${projectSlug(project)}`}
                onClick={rememberSpot}
                aria-label={`Explore ${project.title} case study`}
                className={`group block min-w-0 text-left hover-target outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-4 ${getCardLayout(
                  index
                )}`}
              >
                {/* Image */}
                <Reveal className={`w-full bg-[#e9e9e9] ${getImageRatio(index)}`}>
                  <Image
                    src={project.image}
                    alt={`${project.title} project preview`}
                    fill
                    // real rendered widths, so the browser never downloads or
                    // decodes a bigger file than the card needs
                    sizes={
                      isNarrow
                        ? '(min-width: 1280px) 480px, (min-width: 768px) 40vw, 100vw'
                        : '(min-width: 1280px) 690px, (min-width: 768px) 56vw, 100vw'
                    }
                    className="object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </Reveal>

                {/* Caption: title + tags */}
                <div
                  className={`mt-4 flex gap-3 ${
                    isNarrow
                      ? 'flex-col'
                      : 'flex-col sm:flex-row sm:items-start sm:justify-between sm:gap-6'
                  }`}
                >
                  <div>
                    <p
                      className={`mb-2 flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] ${
                        project.workType === 'company' ? 'text-accent' : 'text-muted'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${
                          project.workType === 'company' ? 'bg-accent' : 'bg-fg/30'
                        }`}
                      />
                      {workLabel(project.workType)}
                    </p>
                    <h3 className="max-w-[16ch] font-display text-2xl font-medium leading-tight tracking-tight text-fg sm:max-w-[20ch] sm:text-3xl md:max-w-[18ch] lg:max-w-[22ch]">
                      {project.title}
                    </h3>
                  </div>

                  <ul
                    className={`flex flex-wrap gap-2 ${
                      isNarrow ? '' : 'sm:max-w-[45%] sm:justify-start sm:pt-1'
                    }`}
                  >
                    {tags.map((tag) => (
                      <li
                        key={tag}
                        className="rounded-sm bg-fg/5 px-3 py-1.5 text-[11px] font-medium text-muted"
                      >
                        {tag}
                      </li>
                    ))}
                  </ul>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}