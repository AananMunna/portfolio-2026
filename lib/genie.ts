/**
 * Genie-style page transition (macOS Dock "open app" feel).
 *
 * The whole page (`#page-root`) pours out of whatever the visitor clicked: a
 * dock icon, a nav link, a menu row. First it is a sliver at that point, it
 * stretches up as a narrow funnel, then widens into the full page.
 *
 *   setGenieOrigin(el)  remember where the click happened
 *   genieOut()          quick collapse of the current view into that point
 *   (caller jumps / routes)
 *   genieIn()           the new view emerges from the same point
 *
 * Everything is a Web Animation on one element, so it runs on the compositor
 * and leaves no styles behind. Reduced-motion users get an instant jump.
 */

type Pt = { x: number; y: number };

let origin: Pt | null = null;
let current: Animation | null = null;
let failsafe = 0;

const root = () => document.getElementById("page-root");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function setGenieOrigin(from?: Element | null) {
  if (from) {
    const r = from.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  } else {
    origin = null; // falls back to bottom-centre (where the dock lives)
  }
}

/** origin expressed in the page element's own coordinate space */
function originInside(el: HTMLElement) {
  const o = origin ?? { x: window.innerWidth / 2, y: window.innerHeight - 44 };
  const b = el.getBoundingClientRect();
  return `${Math.round(o.x - b.left)}px ${Math.round(o.y - b.top)}px`;
}

function reset(el: HTMLElement) {
  current?.cancel();
  current = null;
  el.style.opacity = "";
  el.style.transformOrigin = "";
  el.style.willChange = "";
  window.clearTimeout(failsafe);
}

const PERSPECTIVE = "perspective(1100px)";

/** collapse the current view into the click point */
export function genieOut(): Promise<void> {
  const el = root();
  if (!el || reduced()) return Promise.resolve();
  reset(el);
  el.style.transformOrigin = originInside(el);
  el.style.willChange = "transform, opacity";
  const a = el.animate(
    [
      { transform: `${PERSPECTIVE} scale(1, 1)`, opacity: 1 },
      { transform: `${PERSPECTIVE} scale(0.42, 0.2)`, opacity: 0 },
    ],
    { duration: 210, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "forwards" },
  );
  current = a;
  // if nobody calls genieIn() (navigation failed) never leave the page hidden
  failsafe = window.setTimeout(() => genieIn(), 3500);
  return a.finished
    .then(() => {
      el.style.opacity = "0"; // stay hidden until the new view is ready
      a.cancel();
    })
    .catch(() => {});
}

/** the (new) view emerges from the click point */
export function genieIn() {
  const el = root();
  if (!el) return;
  if (reduced()) return reset(el);
  reset(el);
  el.style.transformOrigin = originInside(el);
  el.style.willChange = "transform, opacity";
  const a = el.animate(
    [
      { transform: `${PERSPECTIVE} scale(0.05, 0.015)`, opacity: 0, offset: 0 },
      { transform: `${PERSPECTIVE} scale(0.2, 0.62)`, opacity: 1, offset: 0.32 },
      { transform: `${PERSPECTIVE} scale(0.62, 0.95)`, opacity: 1, offset: 0.68 },
      { transform: `${PERSPECTIVE} scale(1, 1)`, opacity: 1, offset: 1 },
    ],
    { duration: 640, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
  );
  current = a;
  el.style.opacity = ""; // the animation owns opacity from the very first frame
  const done = () => {
    if (current === a) reset(el);
  };
  a.onfinish = done;
  a.oncancel = () => {
    el.style.willChange = "";
  };
}
