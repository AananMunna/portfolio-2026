/**
 * macOS "Genie" page transition – light, GPU-only.
 *
 *   setGenieOrigins(from, into)  `from`: nav item that was clicked,
 *                                `into`: nav item of the page being left
 *   await genieOut()    current page is minimised into `into` (resolves once it started)
 *   (caller routes while the "desktop" is showing)
 *   await genieIn()     new page pours out of `from` (resolves when done)
 *
 * The visible part of the page is cloned into thin strips; each strip gets a
 * matrix3d that maps it onto the genie curve (see genieMath.ts). All keyframes
 * are computed up front and played with the Web Animations API, so the browser
 * can run them on the compositor, even while the next route is rendering.
 * Touch and low-end devices get a lighter version: fewer strips, no silhouette
 * shadow. If the effect is still slow to start twice in a row, it is
 * swapped for a quick fade, so navigation never stalls.
 * Hold Shift while clicking for slow motion.
 */
import { genieOutline, genieQuads, quadTransform, type GenieGeo } from "./genieMath";

type Phase = "idle" | "out" | "blank" | "building" | "in";
type Origin = { x: number; y: number; w: number };

const OUT_MS = 360;
const IN_MS = 420;
const SLOW_START_MS = 250; // click → first movement longer than this is felt as lag
const FADE_MS = 140;
const HANDOVER_MS = 130; // cross-fade from the last strip frame to the live page
const OVERLAP = 1; // px, hides hairline seams between strips
const Z = "45"; // under the navbar / dock (z-50) so they stay visible and clickable

let phase: Phase = "idle";
let seq = 0;
let raf = 0;
let failsafe = 0;
let slow = 1;
let lastShift = false;
let outDone: Promise<void> = Promise.resolve();

let originEl: Element | null = null;
let originCache: Origin | null = null;
let nextEl: Element | null = null; // where the next page comes out of
let nextCache: Origin | null = null;
let anims: Animation[] = [];
let lite = false;
let slowStarts = 0; // consecutive transitions over SLOW_START_MS
let fadeOnly = false; // this device is too slow for the genie
let fadePending = false;
let shadow: SVGPathElement[] = [];
let rim: SVGPathElement | null = null;
let flip = false;

let host: HTMLDivElement | null = null;
let layers: HTMLDivElement[] = [];
let heights: number[] = [];
let vBuf = new Float64Array(0);
let qBuf = new Float64Array(0);

const root = () => document.getElementById("page-root");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const frames = (n: number) =>
  new Promise<void>((r) => {
    const step = (k: number) => (k <= 0 ? r() : requestAnimationFrame(() => step(k - 1)));
    step(n);
  });

/* ───────────────────────── origin ───────────────────────── */

function readOrigin(): Origin {
  if (originEl && originEl.isConnected) {
    const r = originEl.getBoundingClientRect();
    if (r.width > 0) originCache = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
  }
  return originCache ?? { x: window.innerWidth / 2, y: window.innerHeight - 44, w: 44 };
}

export function setGenieOrigins(from?: Element | null, into?: Element | null) {
  // read `from` now: a menu row is gone by the time the new page opens
  originEl = from ?? null;
  originCache = null;
  nextCache = readOrigin();
  nextEl = from ?? null;
  if (into && into.getBoundingClientRect().width > 0) {
    originEl = into;
    originCache = null;
    readOrigin();
  }
}

function geo(): GenieGeo {
  const o = readOrigin();
  return {
    W: window.innerWidth,
    H: window.innerHeight,
    tx: o.x,
    ty: o.y,
    iconW: Math.min(96, Math.max(28, o.w)),
    flip,
  };
}

/* ───────────────────────── cheap clone of what is on screen ─────────────────────────
 * The DOM is scanned ONCE (rects only). Every strip then clones just the nodes
 * that touch its own band of the screen; everything else in the flow becomes an
 * empty box of the same size, so layout stays identical but a strip only ever
 * holds ~1/N of the page. That keeps the build fast on weak phones.
 */

const SKIP = new Set(["SCRIPT", "NOSCRIPT", "STYLE", "LINK", "TEMPLATE"]);
const BOXES = new Set(["CANVAS", "VIDEO", "IFRAME", "OBJECT", "EMBED"]);

type Info = {
  el: Element;
  w: number;
  h: number;
  top: number;
  bottom: number;
  /** vertical extent of the whole subtree (absolute decorations can overflow their parent) */
  xTop: number;
  xBottom: number;
  empty: boolean; // zero-size (display: contents, …): always walk through
  out: boolean; // fully outside the screen: only an empty box is kept
  box: boolean; // canvas / video / iframe: size only
  stick?: string;
  ph?: string | null; // cached placeholder css (null = leave it out, it is not in the flow)
  inline?: boolean;
  kids: (Info | Text)[];
};

function scan(src: Element, vw: number, vh: number, isRoot = false): Info | null {
  if (SKIP.has(src.tagName) || src.hasAttribute("data-genie-skip")) return null;
  const r = src.getBoundingClientRect();
  const empty = r.width === 0 && r.height === 0;
  const out = !isRoot && !empty && (r.bottom < -90 || r.top > vh + 90 || r.right < -90 || r.left > vw + 90);
  const info: Info = {
    el: src,
    w: r.width,
    h: r.height,
    top: r.top,
    bottom: r.bottom,
    xTop: r.top,
    xBottom: r.bottom,
    empty,
    out,
    box: BOXES.has(src.tagName),
    kids: [],
  };
  if (out || info.box) return info;

  if (/fixed|sticky/.test(`${src.getAttribute("class") ?? ""} ${src.getAttribute("style") ?? ""}`)) {
    const pos = getComputedStyle(src).position;
    if (pos === "fixed") return null;
    if (pos === "sticky") {
      // pin the clone to where the live element is right now
      const el = src as HTMLElement;
      const keep = el.style.position;
      el.style.position = "static";
      const nat = el.getBoundingClientRect();
      el.style.position = keep;
      info.stick = `translate(${r.left - nat.left}px,${r.top - nat.top}px)`;
    }
  }

  for (let c = src.firstChild; c; c = c.nextSibling) {
    if (c.nodeType === 1) {
      const k = scan(c as Element, vw, vh);
      if (!k) continue;
      info.kids.push(k);
      if (!k.out && !k.empty) {
        if (k.xTop < info.xTop) info.xTop = k.xTop;
        if (k.xBottom > info.xBottom) info.xBottom = k.xBottom;
      }
    } else if (c.nodeType === 3) {
      info.kids.push(c as Text);
    }
  }
  return info;
}

function placeholder(info: Info): Node | null {
  if (info.ph === undefined) {
    const cs = getComputedStyle(info.el);
    info.ph =
      cs.display === "none" || cs.position === "absolute" || cs.position === "fixed"
        ? null
        : `display:${cs.display.startsWith("inline") ? "inline-block" : "block"};vertical-align:${cs.verticalAlign};flex:none;box-sizing:border-box;` +
          `width:${info.w}px;height:${info.h}px;margin:${cs.margin};` +
          `grid-column:${cs.gridColumnStart}/${cs.gridColumnEnd};grid-row:${cs.gridRowStart}/${cs.gridRowEnd}`;
  }
  if (info.ph === null) return null;
  const d = document.createElement("div");
  d.style.cssText = info.ph;
  return d;
}

/** clone of `info` for the screen band [a, b] */
function emit(info: Info, a: number, b: number, isRoot = false): Node | null {
  if (!isRoot) {
    if (info.out || info.box) return placeholder(info);
    const touches = info.empty || (info.xBottom > a && info.xTop < b);
    if (!touches) {
      info.inline ??= getComputedStyle(info.el).display.startsWith("inline"); // pieces of a text line stay real
      if (!info.inline) return placeholder(info);
    }
  }

  const src = info.el;
  const node = src.cloneNode(false) as HTMLElement;
  if (isRoot) node.removeAttribute("id");
  if (src instanceof HTMLImageElement) {
    (node as unknown as HTMLImageElement).loading = "eager";
    (node as unknown as HTMLImageElement).decoding = "sync";
  } else if (src instanceof HTMLInputElement || src instanceof HTMLTextAreaElement) {
    (node as unknown as HTMLInputElement).value = src.value;
  }
  if (info.stick) {
    node.style.position = "relative";
    node.style.top = "0";
    node.style.transform = info.stick;
  }
  for (const k of info.kids) {
    if (k instanceof Text) {
      node.appendChild(k.cloneNode(false));
    } else {
      const c = emit(k, a, b);
      if (c) node.appendChild(c);
    }
  }
  return node;
}

/* ───────────────────────── strips ───────────────────────── */

const isTouch = () => window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;

function isWeak() {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return (nav.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4;
}

function stripHeight(vh: number) {
  // every strip is one more clone of the screen, so this drives the build cost
  const target = isWeak() ? (isTouch() ? 12 : 20) : isTouch() ? 18 : 36; // number of strips
  return Math.max(12, Math.ceil(vh / target));
}

function ensureHost() {
  if (host) return host;
  const h = document.createElement("div");
  h.className = "genie-host";
  h.setAttribute("aria-hidden", "true");
  Object.assign(h.style, {
    position: "fixed",
    inset: "0",
    zIndex: Z,
    overflow: "hidden",
    pointerEvents: "auto",
    touchAction: "none",
    contain: "strict",
    isolation: "isolate",
  });
  const block = (e: Event) => e.preventDefault();
  h.addEventListener("wheel", block, { passive: false });
  h.addEventListener("touchmove", block, { passive: false });
  host = h;
  return h;
}

function pageBg() {
  const c = getComputedStyle(document.body).backgroundColor;
  return !c || c === "rgba(0, 0, 0, 0)" || c === "transparent" ? "#ffffff" : c;
}

const SVG = "http://www.w3.org/2000/svg";

function overlay(cls: string, paths: number): [SVGSVGElement, SVGPathElement[]] {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", cls);
  const list = Array.from({ length: paths }, () => svg.appendChild(document.createElementNS(SVG, "path")));
  return [svg, list];
}

function build(reveal: boolean): boolean {
  const el = root();
  if (!el) return false;
  const h = ensureHost();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const rr = el.getBoundingClientRect();

  const tree = scan(el, W, H, true);
  if (!tree) return false;

  flip = readOrigin().y < H / 2;
  lite = isTouch() || isWeak();
  h.classList.toggle("genie-lite", lite);
  const sh = stripHeight(H);
  const N = Math.ceil(H / sh);

  vBuf = new Float64Array(N * 2);
  qBuf = new Float64Array(N * 8);
  heights = new Array(N);
  layers = new Array(N);

  const bg = pageBg();
  const frag = document.createDocumentFragment();
  // repainting a full-screen SVG every frame is too costly on phones
  const under = lite ? null : overlay("genie-shadow", 3);
  const over = lite ? null : overlay("genie-rim", 1);
  shadow = under ? under[1] : [];
  rim = over ? over[1][0] : null;
  if (under) frag.appendChild(under[0]);
  for (let i = 0; i < N; i++) {
    const a = i * sh;
    const b = Math.min(H, a + sh);
    let top: number;
    let bot: number;
    if (!flip) {
      top = a;
      bot = Math.min(H, b + OVERLAP);
      vBuf[i * 2] = top / H;
      vBuf[i * 2 + 1] = bot / H;
    } else {
      top = Math.max(0, a - OVERLAP);
      bot = b;
      vBuf[i * 2] = (H - bot) / H;
      vBuf[i * 2 + 1] = (H - top) / H;
    }
    heights[i] = bot - top;

    const strip = document.createElement("div");
    strip.style.cssText =
      `position:absolute;left:0;top:0;width:${W}px;height:${heights[i]}px;overflow:hidden;background:${bg};` +
      `transform-origin:0 0;will-change:transform;contain:layout paint style;backface-visibility:hidden`;
    const inner = emit(tree, top - 2, bot + 2, true) as HTMLElement;
    inner.style.cssText += `;position:absolute;margin:0;left:${rr.left}px;top:${rr.top - top}px;width:${rr.width}px`;
    strip.appendChild(inner);
    frag.appendChild(strip);
    layers[i] = strip;
  }
  if (over) frag.appendChild(over[0]);

  h.style.opacity = "";
  h.style.transition = "";
  h.style.pointerEvents = "auto";
  if (!reveal) h.classList.remove("genie-desktop"); // page shows through until the strips are painted
  h.classList.toggle("genie-reveal", reveal);
  h.replaceChildren(frag);
  if (!h.isConnected) document.body.appendChild(h);
  return true;
}

function outline(p: number, g: GenieGeo) {
  if (!rim) return;
  const d = genieOutline(p, g);
  for (const s of shadow) s.setAttribute("d", d);
  rim.setAttribute("d", d);
}

/** static frame at progress p */
function draw(p: number) {
  const n = layers.length;
  if (!n) return;
  const W = window.innerWidth;
  const g = geo();
  genieQuads(p, g, vBuf, n, qBuf);
  for (let i = 0; i < n; i++) layers[i].style.transform = quadTransform(qBuf, i * 8, W, heights[i]);
  outline(p, g);
}

/* ───────────────────────── timeline ───────────────────────── */

// the two genie phases carry most of the character; these shape the start and stop
const easeOutPhase = (t: number) => 0.3 * t + 0.7 * t * t * (3 - 2 * t); // soft take-off
const easeInPhase = (t: number) => 0.3 * t + 0.7 * t * (2 - t); // the new page settles gently

/** play p from `a` to `b`; resolves false if something else took over */
async function play(a: number, b: number, ms: number, token: number): Promise<boolean> {
  const n = layers.length;
  if (!n) return false;
  const W = window.innerWidth;
  const g = geo();
  const duration = ms * slow;
  // One exact keyframe per display frame (up to 120 Hz) and no tweening between
  // them: browsers interpolate skewed matrix3d values badly and tear the strips.
  // The same on every device: a lower rate is visible as stutter.
  const steps = Math.ceil(duration * 0.12);
  const ease = b > a ? easeOutPhase : easeInPhase;
  const at = (t: number) => a + (b - a) * ease(t);
  const keys: Keyframe[][] = Array.from({ length: n }, () => []);
  for (let k = 0; k <= steps; k++) {
    genieQuads(at(k / steps), g, vBuf, n, qBuf);
    for (let i = 0; i < n; i++) keys[i].push({ transform: quadTransform(qBuf, i * 8, W, heights[i]), easing: "steps(1, end)" });
  }

  anims = layers.map((el, i) => el.animate(keys[i], { duration, easing: "linear", fill: "forwards" }));
  const lead = anims[0];

  // only desktop has a silhouette to keep in step with the strips
  if (rim) {
    const follow = () => {
      if (token !== seq) return;
      const t = Math.min(1, Number(lead.currentTime ?? 0) / duration);
      outline(at(Math.floor(t * steps) / steps), g); // same step as the strips
      if (t < 1) raf = requestAnimationFrame(follow);
    };
    follow();
  }

  // the timeout covers browsers that never settle `finished` (background tabs)
  await Promise.race([lead.finished.catch(() => {}), sleep(duration + 250)]);
  return token === seq;
}

/** stop painting the live page and the dock blur while the overlay hides them */
function cover(on: boolean) {
  document.documentElement.classList.toggle("genie-covered", on);
}

function dispose() {
  cover(false);
  document.documentElement.classList.remove("genie-running");
  anims.forEach((a) => a.cancel());
  anims = [];
  host?.remove();
  host?.replaceChildren();
  layers = [];
}

function abort() {
  seq++;
  cancelAnimationFrame(raf);
  window.clearTimeout(failsafe);
  dispose();
  phase = "idle";
}

/** tiny "gulp" on the icon when the page has gone in */
function gulp() {
  const el = originEl as HTMLElement | null;
  if (!el?.isConnected || !el.animate) return;
  try {
    el.animate([{ transform: "scale(1)" }, { transform: "scale(1.12)" }, { transform: "scale(1)" }], {
      duration: 260,
      easing: "ease-out",
      composite: "add",
    });
  } catch {}
}

/* ───────────────────────── public API ───────────────────────── */

export const genieActive = () => phase !== "idle";

/** the page is sucked into the icon; resolves as soon as the overlay is up and moving */
export async function genieOut(): Promise<void> {
  if (!root() || reduced()) return;
  abort();
  if (fadeOnly) {
    fadePending = true; // switch at once, genieIn() fades the new page in
    return;
  }
  const token = ++seq;
  slow = lastShift ? 5 : 1;
  phase = "out";

  const start = performance.now();
  let ok = false;
  try {
    ok = build(false);
  } catch {
    ok = false;
  }
  if (!ok) return abort();

  draw(0); // identical to the live page, painted on top of it
  await frames(2); // let the strips rasterise before anything is hidden
  if (token !== seq) return;
  // timed after the frames, so style, layout and paint of the strips count too
  // (a hidden tab pauses frames, which says nothing about the device)
  if (!document.hidden) slowStarts = performance.now() - start > SLOW_START_MS ? slowStarts + 1 : 0;
  if (slowStarts >= 2) fadeOnly = true; // from the next navigation on
  if (host) host.classList.add("genie-desktop");
  document.documentElement.classList.add("genie-running");
  cover(true);

  outDone = play(0, 1, OUT_MS, token).then((finished) => {
    if (finished) {
      phase = "blank";
      gulp();
    }
  });
  failsafe = window.setTimeout(() => void genieIn({ top: true }), 4500); // navigation never happened: reveal anyway
}

/** the (new) page pours out of the icon */
export async function genieIn(opts: { top?: boolean } = {}): Promise<void> {
  if (phase !== "out" && phase !== "blank") {
    // no genie (reduced motion, slow device, build failed): still land at the top
    if (phase === "idle") {
      if (opts.top) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
      if (fadePending) root()?.animate?.([{ opacity: 0.35 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" });
      fadePending = false;
    }
    return;
  }
  const token = seq;
  window.clearTimeout(failsafe);
  if (phase === "out") await outDone;
  if (token !== seq) return;

  phase = "building";
  cover(false); // the new page must be measurable and cloned as visible
  if (opts.top) window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  await frames(1);
  if (token !== seq) return;

  originEl = nextEl;
  originCache = nextCache;

  let ok = false;
  try {
    ok = build(true);
  } catch {
    ok = false;
  }
  if (!ok) return abort();

  draw(1);
  phase = "in";
  cover(true);
  const finished = await play(1, 0, IN_MS, token);
  if (!finished) return;

  // hand over to the identical live page with a very short cross-fade
  draw(0);
  anims.forEach((a) => a.cancel());
  anims = [];
  cover(false);
  document.documentElement.classList.remove("genie-running");
  const h = host;
  phase = "idle";
  if (h) {
    h.style.pointerEvents = "none";
    h.style.transition = `opacity ${HANDOVER_MS}ms ease-out`;
    h.style.opacity = "0";
    window.setTimeout(() => {
      if (phase === "idle" && h.style.opacity === "0") {
        h.remove();
        h.style.transition = "";
        h.style.opacity = "";
        h.style.pointerEvents = "auto";
        layers = [];
      }
    }, HANDOVER_MS + 30);
  }
}

if (typeof window !== "undefined") {
  document.addEventListener("pointerdown", (e) => (lastShift = e.shiftKey), true);
}
