/**
 * Page transition: the old page sinks towards the clicked nav item and fades,
 * the new one grows back out of it.
 *
 * Only `transform` and `opacity` of one element (#page-root) are animated, with
 * the Web Animations API. The browser runs those on the compositor, so they stay
 * smooth while React is busy rendering the next route, even on old devices.
 * No DOM cloning, no per-frame JavaScript.
 */

const OUT_MS = 130;
const IN_MS = 240;
const SCALE = 0.95;

type Point = { x: number; y: number };

let origin: Point | null = null;
let current: Animation | null = null;

const root = () => document.getElementById("page-root");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** two frames: the new page has been laid out and painted once */
const painted = () =>
  new Promise<void>((r) => {
    const t = window.setTimeout(r, 100); // hidden tabs pause rAF
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.clearTimeout(t);
        r();
      }),
    );
  });

/** read right away: a menu row is gone by the time the new page opens */
export function setTransitionOrigin(from?: Element | null) {
  const r = from?.getBoundingClientRect();
  origin = r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}

/** point the scale at the nav item (bottom centre if there is none) */
function aim(el: HTMLElement) {
  const o = origin ?? { x: window.innerWidth / 2, y: window.innerHeight };
  const r = el.getBoundingClientRect();
  el.style.transformOrigin = `${o.x - r.left}px ${o.y - r.top}px`;
}

/** forget any running transition and show the page as it is */
export function resetTransition() {
  current?.cancel();
  current = null;
  const el = root();
  if (el) el.style.transformOrigin = el.style.willChange = "";
  document.documentElement.classList.remove("page-moving");
}

const AWAY: Keyframe = { opacity: 0, transform: `scale(${SCALE})` };
const HERE: Keyframe = { opacity: 1, transform: "scale(1)" };

export async function pageOut(): Promise<void> {
  const el = root();
  if (!el?.animate || reduced()) return;
  // start from wherever an interrupted transition left the page
  const { opacity, transform } = getComputedStyle(el);
  resetTransition();
  aim(el);
  el.style.willChange = "transform, opacity";
  document.documentElement.classList.add("page-moving");
  const a = (current = el.animate([{ opacity, transform }, AWAY], {
    duration: OUT_MS,
    easing: "cubic-bezier(0.4, 0, 1, 1)",
    fill: "forwards", // stays hidden until pageIn()
  }));
  // the timeout covers browsers that never settle `finished` (background tabs)
  await Promise.race([
    a.finished.catch(() => {}),
    new Promise((r) => window.setTimeout(r, OUT_MS + 100)),
  ]);
}

/** resolves when the new page has fully arrived */
export async function pageIn(): Promise<void> {
  window.scrollTo({ top: 0, behavior: "instant" });
  const el = root();
  if (!el?.animate || reduced()) return resetTransition();
  const out = current;
  await painted();
  if (current !== out) return; // a newer navigation took over
  out?.cancel();
  aim(el);
  el.style.willChange = "transform, opacity";
  document.documentElement.classList.add("page-moving");
  const a = (current = el.animate([AWAY, HERE], {
    duration: IN_MS,
    easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    fill: "backwards",
  }));
  await Promise.race([
    a.finished.catch(() => {}),
    new Promise((r) => window.setTimeout(r, IN_MS + 100)),
  ]);
  if (current === a) resetTransition();
}
