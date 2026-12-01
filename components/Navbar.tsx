"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "motion/react";
import {
  Home,
  Briefcase,
  Code2,
  FolderGit2,
  User,
  BookOpen,
  Mail,
  ArrowRight,
  X,
  Menu,
} from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import Dock from "./Dock";
import { scrollToTarget } from "@/lib/scroll";
import { genieIn, genieOut, setGenieOrigins } from "@/lib/genie";

type NavItem = {
  id: string;
  title: string;
  short: string;
  icon: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    className?: string;
  }>;
  route: string;
};

export const navItems: NavItem[] = [
  { id: "home", title: "Home", short: "Home", icon: Home, route: "/" },
  {
    id: "experience",
    title: "Experience",
    short: "Work",
    icon: Briefcase,
    route: "/experience",
  },
  {
    id: "skills",
    title: "Stack",
    short: "Stack",
    icon: Code2,
    route: "/stack",
  },
  {
    id: "work",
    title: "Projects",
    short: "Projects",
    icon: FolderGit2,
    route: "/projects",
  },
  { id: "about", title: "About", short: "About", icon: User, route: "/about" },
  { id: "blog", title: "Blog", short: "Blog", icon: BookOpen, route: "/blog" },
  {
    id: "contact",
    title: "Contact",
    short: "Contact",
    icon: Mail,
    route: "/contact",
  },
];

const RESUME =
  "https://drive.google.com/file/d/17lmURlHIjW8VCMQNHw-ddDGYOg_t6iGM/view";

const lenisTo = (target: string | number, immediate = false) => scrollToTarget(target, immediate);

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const isProject = /^\/projects\/[^/]+/.test(pathname); // a single project page has its own header

  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [showDock, setShowDock] = useState(false);

  const lastY = useRef(0);
  const upRun = useRef(0); // px scrolled up in the current upward run
  const downRun = useRef(0); // px scrolled down in the current downward run
  const busy = useRef(false);
  const transitioning = useRef(false); // true from click until the new page has poured out
  const pendingNav = useRef(false); // true when we are waiting for a real route change
  const safety = useRef(0); // timer that unlocks the UI if a route never changes

  /* ── active item is simply the current route ── */
  const activeSection = pathname.startsWith("/blog")
    ? "blog"
    : pathname.startsWith("/about")
      ? "about"
      : pathname.startsWith("/experience")
        ? "experience"
        : pathname.startsWith("/stack")
          ? "skills"
          : pathname.startsWith("/projects")
            ? "work"
            : pathname.startsWith("/contact")
              ? "contact"
              : "home";

  /* ── dock visibility ──
     The dock is hidden ONLY by scrolling down. Any deliberate upward scroll
     (also all the way back to the top) shows it, and it can never disappear
     while a page transition is running. Hysteresis keeps touch jitter out. */
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 70);
      const dy = y - lastY.current;
      if (dy < 0) {
        downRun.current = 0;
        upRun.current += -dy;
        if (upRun.current > 14) setShowDock(true);
      } else if (dy > 0) {
        upRun.current = 0;
        downRun.current += dy;
        if (downRun.current > 10 && !transitioning.current) setShowDock(false);
      }
      lastY.current = y;
    };
    lastY.current = window.scrollY;
    onScroll();
    let ticking = false;
    const throttled = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        onScroll();
      });
    };
    window.addEventListener("scroll", throttled, { passive: true });
    return () => window.removeEventListener("scroll", throttled);
  }, [pathname]);

  /* ── macOS-style auto-hide: nudge the pointer to the bottom edge to bring the dock back ── */
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let byEdge = false;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const fromBottom = window.innerHeight - e.clientY;
      if (fromBottom < 56) {
        byEdge = true;
        setShowDock(true);
      } else if (byEdge && fromBottom > 130 && !transitioning.current) {
        byEdge = false;
        setShowDock(false);
      }
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  /* ── load every page ahead of time, so a click only has to render it ──
     Nav items are buttons, not links, so Next.js does not prefetch them itself.
     All pages are fetched once the browser is idle, and again (a no-op while
     still cached) as soon as a nav item is hovered or touched. */
  useEffect(() => {
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    const frugal = !!net && (net.saveData === true || /2g/.test(net.effectiveType ?? ""));

    let idle = 0;
    let timer = 0;
    const all = () => navItems.forEach((n) => router.prefetch(n.route));
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") {
        idle = window.requestIdleCallback(all, { timeout: 2500 });
      } else {
        timer = window.setTimeout(all, 1200); // Safari
      }
    };
    if (!frugal) {
      if (document.readyState === "complete") schedule();
      else window.addEventListener("load", schedule, { once: true });
    }

    const onIntent = (e: Event) => {
      const id = (e.target as Element | null)?.closest?.("[data-nav-id]")?.getAttribute("data-nav-id");
      const item = navItems.find((n) => n.id === id);
      if (item) router.prefetch(item.route);
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("pointerdown", onIntent, { passive: true });

    return () => {
      if (idle) window.cancelIdleCallback(idle);
      window.clearTimeout(timer);
      window.removeEventListener("load", schedule);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("pointerdown", onIntent);
    };
  }, [router]);

  /* ── body scroll lock + ESC ── */
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const release = useCallback(() => {
    busy.current = false;
    transitioning.current = false;
  }, []);

  /* ── new route mounted: the page pours out of the clicked icon ── */
  useEffect(() => {
    if (!pendingNav.current) return;
    pendingNav.current = false;
    window.clearTimeout(safety.current);
    void genieIn({ top: true }).finally(release); // it waits a frame itself
  }, [pathname, release]);

  /**
   * Every nav item is a page. The old page is sucked into the icon, the route
   * loads underneath while that plays, then the new page pours out of it.
   */
  const go = useCallback(
    async (item: NavItem, from?: Element | null, viaDock = false) => {
      if (busy.current) return;
      const target = item.route;

      // already here: just glide back to the top, dock stays as it is
      if (pathname === target) {
        setMenuOpen(false);
        lenisTo(0);
        return;
      }

      busy.current = true;
      transitioning.current = true; // dock must not hide until the animation is over
      if (viaDock || from?.closest?.(".dock-glass")) setShowDock(true);
      setMenuOpen(false);

      router.prefetch(target); // start loading now, not after the animation starts

      // picked from the menu or the footer: wait for the dock to rise (and the
      // menu to fade), then run the genie from the dock icons, not from the link
      if (viaDock) {
        // no wait needed if the dock is already up and no menu is covering it
        if (menuOpen || !document.querySelector(".dock-glass")) {
          await new Promise((r) => window.setTimeout(r, 160));
        }
        const bar = document.querySelector(".dock-glass");
        // some icons are not in the phone dock: those use the Home orb
        const iconFor = (id: string) =>
          [id, "home"]
            .map((key) => bar?.querySelector(`[data-nav-id="${key}"]`))
            .find((el) => el && el.getBoundingClientRect().width > 0);
        from = iconFor(item.id);
      }

      // like a Mac: the page you leave minimises into its own nav item,
      // the next one comes out of the item you clicked
      const bar = from?.closest?.("[data-genie-bar]");
      const into = bar?.querySelector(`[data-nav-id="${activeSection}"]`);
      setGenieOrigins(from, into);

      try {
        await genieOut();
      } catch {}
      pendingNav.current = true;
      router.push(target, { scroll: false }); // genieIn() resets the scroll itself

      // safety net: if the route never changes, never leave the UI locked
      window.clearTimeout(safety.current);
      safety.current = window.setTimeout(() => {
        if (pendingNav.current) {
          pendingNav.current = false;
          void genieIn({ top: true }).finally(release);
        }
      }, 4500);
    },
    [pathname, router, release, activeSection, menuOpen],
  );

  const logoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    void go(navItems[0], e.currentTarget);
  };

  /* Footer (or anything else) can trigger the same animated navigation. */
  useEffect(() => {
    const onNav = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const item = navItems.find((n) => n.id === id);
      if (item) go(item, null, true); // same dock launch as the menu
    };
    window.addEventListener("nav-go", onNav);
    return () => window.removeEventListener("nav-go", onNav);
  }, [go]);

  return (
    <>
      {/* ===================== TOP BAR ===================== */}
      <motion.nav
        style={isProject ? { display: "none" } : undefined}
        initial={false}
        animate={{ y: scrolled ? -100 : 0, opacity: scrolled ? 0 : 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="fixed left-0 top-0 z-50 w-full"
      >
        <div className="mx-auto flex h-[64px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            onClick={logoClick}
            aria-label="Aanan Munna, home"
            className="hover-target group flex items-center"
          >
            <img
              src="/favicon.svg"
              alt=""
              width={36}
              height={36}
              className="h-[36px] w-[36px] rounded-[9px] shadow-[0_4px_14px_-4px_rgba(0,0,0,0.35)] transition-transform duration-250 group-hover:-rotate-3 group-hover:scale-105"
            />
          </Link>

          <div data-genie-bar className="hidden items-center lg:flex">
            {navItems
              .filter((n) => n.id !== "home")
              .map((n) => {
                const active = activeSection === n.id;
                return (
                  <button
                    key={n.id}
                    data-nav-id={n.id}
                    onClick={(e) => go(n, e.currentTarget)}
                    className={`hover-target group relative px-3.5 py-2 text-[13.5px] font-medium tracking-tight transition-colors duration-200 ${
                      active ? "text-fg" : "text-muted hover:text-fg"
                    }`}
                  >
                    {n.title}
                    <span
                      className={`absolute inset-x-3.5 -bottom-0.5 h-[2px] origin-left rounded-full bg-accent transition-transform duration-250 ${
                        active
                          ? "scale-x-100"
                          : "scale-x-0 group-hover:scale-x-100"
                      }`}
                    />
                  </button>
                );
              })}

            <a
              href={RESUME}
              target="_blank"
              rel="noopener noreferrer"
              className="hover-target btn-ghost ml-4 !px-4 !py-2 !text-[13px]"
            >
              Resume
            </a>
            <ThemeToggle className="ml-3" />
          </div>

          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle className="!h-10 !w-10 border-white/15 bg-white/5 hover:bg-white/10" />
            <button
              onClick={() => setMenuOpen(true)}
              aria-label="Open menu"
              className="hover-target flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/5 transition-colors hover:bg-white/10"
            >
              <span className="h-[1.5px] w-5 rounded-full bg-white" />
              <span className="h-[1.5px] w-3.5 rounded-full bg-white" />
            </button>
          </div>
        </div>
      </motion.nav>

      {/* ===================== FLOATING DOCK ===================== */}
      <Dock
        visible={showDock}
        active={activeSection}
        onGo={(id, from) => {
          const item = navItems.find((n) => n.id === id);
          if (item) go(item, from);
        }}
        onMenu={() => setMenuOpen(true)}
      />

      {/* ===================== FULL-SCREEN MENU + TRANSITION COVER ===================== */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-[100] flex flex-col justify-center overflow-hidden bg-bg/95"
          >
            <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,var(--line)_1px,transparent_1px),linear-gradient(to_bottom,var(--line)_1px,transparent_1px)] bg-[size:3.5rem_3.5rem] opacity-40" />

            {(
              <>
                <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 py-5 sm:px-10">
                  <span className="eyebrow">Navigation</span>
                  <button
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                    className="hover-target pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-all duration-250 hover:rotate-90 hover:bg-white/15"
                  >
                    <X size={17} />
                  </button>
                </div>

                <div
                  className="relative z-20 h-full w-full overflow-y-auto px-5 pb-20 pt-20 sm:px-12 sm:pt-24 md:px-20"
                 
                >
                  <div className="mx-auto flex max-w-4xl flex-col">
                    {navItems.map((n, i) => {
                      const Icon = n.icon;
                      const active = activeSection === n.id;
                      return (
                        <motion.button
                          key={n.id}
                          initial={{ opacity: 0, y: 28 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.38,
                            delay: i * 0.03,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          onMouseEnter={() => setHoveredRow(n.id)}
                          onMouseLeave={() => setHoveredRow(null)}
                          onClick={() => go(n, null, true)}
                          className="hover-target group relative flex items-center justify-between border-b hairline py-3.5 text-left sm:py-4"
                        >
                          <div className="flex items-baseline gap-5 sm:gap-10">
                            <span className="font-mono text-xs tabular-nums text-muted">
                              0{i + 1}
                            </span>
                            <span
                              className={`text-[1.85rem] font-semibold tracking-tight transition-all duration-300 group-hover:translate-x-2.5 sm:text-5xl md:text-6xl ${
                                active || hoveredRow === n.id
                                  ? "text-fg"
                                  : "text-fg/40"
                              }`}
                            >
                              {n.title}
                            </span>
                          </div>
                          <div className="flex -translate-x-4 items-center gap-4 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100">
                            <Icon
                              size={24}
                              strokeWidth={1.5}
                              className="hidden text-muted sm:block"
                            />
                            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white">
                              <ArrowRight size={16} />
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                    <a
                      href={RESUME}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover-target mt-7 inline-flex w-fit items-center gap-2 text-sm font-medium text-accent"
                    >
                      Download resume <ArrowRight size={14} />
                    </a>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}