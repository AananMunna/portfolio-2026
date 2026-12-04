"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  BookOpen,
  Briefcase,
  Code2,
  FolderGit2,
  Home,
  Mail,
  Menu,
  Moon,
  Sun,
  User,
  type LucideIcon,
} from "lucide-react";
import { toggleTheme } from "./ThemeToggle";

/**
 * Floating dock.
 *
 *  - Home is ALWAYS the exact centre: the bar is a 3-column grid
 *    (left group · orb · right group) and both groups hold the same number of
 *    items, on every screen size.
 *  - Mouse: macOS-style magnification with a tight, gaussian falloff. The
 *    icon under the pointer rises on a glass tile; its neighbours only lean in
 *    slightly, so nothing overlaps or looks busy. The bar itself never resizes.
 *  - Touch: no magnification, plain fixed-size icons (most robust on mobile
 *    browsers), press-in feel and a tiny haptic tick.
 */

const SIGMA = 42; // px: how tightly the magnification follows the pointer

type Mode = { wide: boolean; fine: boolean; vw: number };

function readMode(): Mode {
  if (typeof window === "undefined") return { wide: true, fine: true, vw: 1280 };
  return {
    wide: window.matchMedia("(min-width: 640px)").matches,
    fine: window.matchMedia("(hover: hover) and (pointer: fine)").matches,
    vw: window.innerWidth,
  };
}

/** read synchronously on first render so the dock never "jumps" after it appears */
function useDockMode() {
  const [mode, setMode] = useState<Mode>(readMode);
  useEffect(() => {
    let raf = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setMode(readMode()));
    };
    const f = window.matchMedia("(hover: hover) and (pointer: fine)");
    window.addEventListener("resize", sync);
    f.addEventListener("change", sync);
    sync();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
      f.removeEventListener("change", sync);
    };
  }, []);
  return mode;
}

type Layout = {
  slot: number;
  tile: number;
  icon: number;
  orb: number;
  orbSlot: number;
  peak: number;
  orbPeak: number;
  magnify: boolean;
};

function layoutFor({ wide, fine, vw }: Mode, reduce: boolean): Layout {
  const orb = wide ? 66 : 56;
  const orbSlot = orb + 14;
  const magnify = fine && !reduce;
  // phones: 3 icons each side, so share the width left over after the orb
  const slot = wide ? 58 : Math.max(36, Math.min(46, Math.floor((vw - 12 - 16 - orbSlot) / 6)));
  const tile = wide ? 44 : Math.min(40, slot - 4);
  return {
    slot,
    tile,
    icon: Math.round(tile * 0.52),
    orb,
    orbSlot,
    peak: magnify ? 1.55 : 1,
    orbPeak: magnify ? 1.14 : 1,
    magnify,
  };
}

/** icon hop on the compositor, so it stays smooth while the next page renders */
function hopUp(el: HTMLElement | null, big: boolean) {
  if (!el?.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const ys = big ? [0, -14, 0, -6, 0] : [0, -6, 0];
  el.animate(
    ys.map((y) => ({ transform: `translateY(${y}px)` })),
    // `add` keeps the element's own transform (the orb is centred with one)
    { duration: big ? 600 : 300, easing: "ease-out", composite: "add" },
  );
}

const haptic = () => {
  try {
    navigator.vibrate?.(8);
  } catch {}
};

/** spring-smoothed scale: 1 far from the pointer, `peak` right under it */
function useMagnify(
  mouseX: MotionValue<number>,
  ref: React.RefObject<HTMLElement | null>,
  peak: number,
  sigma = SIGMA,
) {
  const dist = useTransform(mouseX, (x) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? x - (r.left + r.width / 2) : 9999;
  });
  const raw = useTransform(dist, (d) => 1 + (peak - 1) * Math.exp(-((d / sigma) ** 2)));
  return useSpring(raw, { stiffness: 340, damping: 27, mass: 0.5 });
}

type Entry = { id: string; label: string; Icon: LucideIcon; hideOnPhone?: boolean; badge?: boolean };

// Left and right must stay the same length (phones drop the `hideOnPhone` ones
// and still end up 3 | Home | 3; desktop is 4 | Home | 4).
const LEFT: Entry[] = [
  { id: "experience", label: "Work", Icon: Briefcase },
  { id: "skills", label: "Stack", Icon: Code2, hideOnPhone: true },
  { id: "work", label: "Projects", Icon: FolderGit2 },
  { id: "about", label: "About", Icon: User },
];

function Slot({
  mouseX,
  layout,
  id,
  label,
  active,
  hop = true,
  badge,
  onPress,
  hideOnPhone,
  render,
}: {
  mouseX: MotionValue<number>;
  layout: Layout;
  id?: string;
  label: string;
  active?: boolean;
  hop?: boolean;
  badge?: boolean;
  hideOnPhone?: boolean;
  onPress: (el: Element) => void;
  render: (size: number) => React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const tileRef = useRef<HTMLDivElement>(null);
  const glyphRef = useRef<HTMLDivElement>(null);
  const scale = useMagnify(mouseX, ref, layout.peak);
  const { magnify, peak } = layout;

  const lift = useTransform(scale, [1, peak], [0, -(peak - 1) * 15]);
  // the glass tile only materialises for the icon that is really being pointed at
  const reveal = useTransform(scale, [1.08, peak], [0, 1], { clamp: true });

  return (
    <div
      ref={ref}
      style={{ width: layout.slot }}
      className={`relative shrink-0 ${hideOnPhone ? "hidden sm:block" : "block"}`}
    >
      <motion.button
        type="button"
        aria-label={label}
        aria-current={active ? "page" : undefined}
        whileTap={{ scale: 0.9 }}
        transition={{ type: "spring", stiffness: 600, damping: 26 }}
        onClick={() => {
          haptic();
          if (hop) hopUp(glyphRef.current, magnify);
          // effects like the theme venom start from the visible icon tile
          onPress(tileRef.current ?? ref.current!);
        }}
        className="hover-target relative flex h-full w-full flex-col items-center rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <motion.div
          ref={tileRef}
          data-nav-id={id}
          style={
            magnify
              ? { scale, y: lift, transformOrigin: "50% 100%", width: layout.tile, height: layout.tile }
              : { width: layout.tile, height: layout.tile }
          }
          className="relative"
        >
          {magnify && (
            <motion.span
              aria-hidden
              style={{ opacity: reveal }}
              className="dock-lift absolute inset-0 rounded-[28%]"
            />
          )}
          <div
            ref={glyphRef}
            className="dock-glyph relative flex h-full w-full items-center justify-center"
            data-active={active ? "1" : undefined}
          >
            {render(layout.icon)}
            {badge && (
              <span aria-hidden className="absolute right-[14%] top-[14%] h-2 w-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-60" />
                <span className="absolute inset-0 rounded-full bg-accent ring-2 ring-[var(--dock-ring)]" />
              </span>
            )}
          </div>
        </motion.div>
        <span className="dock-label mt-[3px]" data-active={active ? "1" : undefined}>
          {label}
        </span>
      </motion.button>
    </div>
  );
}

/** Raised Home orb with a scroll-progress ring */
function Orb({
  mouseX,
  layout,
  active,
  onPress,
}: {
  mouseX: MotionValue<number>;
  layout: Layout;
  active: boolean;
  onPress: (el: Element) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hopRef = useRef<HTMLDivElement>(null);
  const scale = useMagnify(mouseX, ref, layout.orbPeak, 60);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.4 });

  return (
    <div ref={ref} style={{ width: layout.orbSlot, height: layout.tile + 18 }} className="relative shrink-0">
      <div ref={hopRef} className="absolute bottom-[19px] left-1/2 -translate-x-1/2">
        <motion.button
          type="button"
          data-nav-id="home"
          aria-label="Home"
          aria-current={active ? "page" : undefined}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 600, damping: 26 }}
          style={
            layout.magnify
              ? { scale, transformOrigin: "50% 100%", width: layout.orb, height: layout.orb }
              : { width: layout.orb, height: layout.orb }
          }
          onClick={(e) => {
            haptic();
            hopUp(hopRef.current, true);
            onPress(e.currentTarget);
          }}
          className="dock-orb-ring hover-target group relative flex items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent"
          data-active={active ? "1" : undefined}
        >
          <svg viewBox="0 0 64 64" aria-hidden className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="32" cy="32" r="29.5" fill="none" stroke="var(--line-strong)" strokeWidth="1.5" />
            <motion.circle
              cx="32"
              cy="32"
              r="29.5"
              fill="none"
              stroke="var(--phosphor)"
              strokeWidth="2.25"
              strokeLinecap="round"
              style={{ pathLength: progress }}
            />
          </svg>
          <span className="dock-orb absolute inset-[7px] flex items-center justify-center rounded-full">
            <Home
              size={Math.round(layout.orb * 0.42)}
              strokeWidth={2.1}
              className="shrink-0 transition-transform duration-300 group-hover:scale-110"
            />
          </span>
        </motion.button>
      </div>
    </div>
  );
}

export default function Dock({
  visible,
  active,
  onGo,
  onMenu,
}: {
  visible: boolean;
  active: string;
  onGo: (id: string, from?: Element) => void;
  onMenu: () => void;
}) {
  const mouseX = useMotionValue(9999);
  const reduce = useReducedMotion() ?? false;
  const mode = useDockMode();
  const layout = layoutFor(mode, reduce);

  const iconOf = (Icon: LucideIcon) =>
    function DockIcon(size: number) {
      return <Icon size={size} strokeWidth={1.7} className="shrink-0" />;
    };

  const slot = (e: Entry) => (
    <Slot
      key={e.id}
      id={e.id}
      mouseX={mouseX}
      layout={layout}
      label={e.label}
      active={active === e.id}
      badge={e.badge}
      hideOnPhone={e.hideOnPhone}
      onPress={(el) => onGo(e.id, el)}
      render={iconOf(e.Icon)}
    />
  );

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ transform: "translateY(28px)", opacity: 0 }}
          animate={{ transform: "translateY(0px)", opacity: 1 }}
          exit={{ transform: "translateY(28px)", opacity: 0, transition: { duration: 0.2, ease: [0.4, 0, 1, 1] } }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed left-1/2 z-50 w-max max-w-[calc(100vw-0.75rem)] -translate-x-1/2 will-change-transform"
          style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)" }}
        >
          {/* keyed so the magnification curves are rebuilt if the mode flips */}
          <div
            key={`${mode.wide}-${mode.fine}-${reduce}`}
            role="navigation"
            aria-label="Quick navigation"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") mouseX.set(e.clientX);
            }}
            onPointerLeave={() => mouseX.set(9999)}
            className="dock-glass pointer-events-auto relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end rounded-full px-2 pb-2.5 pt-2 sm:px-3"
          >
            {/* left group: pushed against the orb */}
            <div className="flex items-end justify-end">{LEFT.map(slot)}</div>

            <Orb mouseX={mouseX} layout={layout} active={active === "home"} onPress={(el) => onGo("home", el)} />

            {/* right group: same item count as the left */}
            <div className="flex items-end justify-start">
              {slot({ id: "blog", label: "Blog", Icon: BookOpen })}
              {slot({ id: "contact", label: "Contact", Icon: Mail, badge: true })}
              <Slot
                mouseX={mouseX}
                layout={layout}
                label="Theme"
                hop={false}
                onPress={toggleTheme}
                render={(size) => (
                  <>
                    <Sun size={size} strokeWidth={1.7} className="theme-sun shrink-0" />
                    <Moon size={size} strokeWidth={1.7} className="theme-moon shrink-0" />
                  </>
                )}
              />
              <Slot
                mouseX={mouseX}
                layout={layout}
                label="Menu"
                hop={false}
                hideOnPhone
                onPress={onMenu}
                render={iconOf(Menu)}
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
