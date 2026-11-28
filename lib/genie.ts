/**
 * macOS "Genie" page transition.
 *
 *   setGenieOrigin(el)  remember the icon / nav link that was clicked
 *   genieOut()          the current view is sucked into that icon (minimise)
 *   (caller jumps / routes while the screen is covered)
 *   genieIn()           the new view pours out of the same icon (open)
 *
 * How it works: the visible viewport is rasterised once (html-to-image), then
 * a fixed <canvas> redraws that picture as ~200 thin horizontal strips whose
 * width / x-centre follow the genie S-curve (see genieMath.ts). That is a real
 * mesh warp, not a scale() trick. Hold Shift while clicking for slow motion,
 * exactly like on a Mac.
 *
 * Anything that goes wrong (snapshot fails, etc.) silently falls back to the
 * old scale-based transition, so navigation can never get stuck.
 */
import { getFontEmbedCSS, toCanvas } from "html-to-image";
import { genieStrips, type GenieGeo } from "./genieMath";

type Pt = { x: number; y: number };
type Phase = "idle" | "out" | "blank" | "capturing" | "in";

const OUT_MS = 520;
const IN_MS = 640;
const SETTLE_MS = 140; // let in-view animations of the new section start before the snapshot
const Z = "45"; // below the navbar / dock (z-50) so they stay on top

let origin: Pt | null = null;
let originW = 56;
let phase: Phase = "idle";
let mode: "canvas" | "fallback" = "canvas";
let seq = 0;
let failsafe = 0;
let outDone: Promise<void> = Promise.resolve();
let raf = 0;
let held: HTMLCanvasElement | null = null;
let slow = 1;

let host: HTMLDivElement | null = null;
let cv: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;

const root = () => document.getElementById("page-root");
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function setGenieOrigin(from?: Element | null) {
  if (from) {
    const r = from.getBoundingClientRect();
    origin = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    originW = Math.min(96, Math.max(40, r.width));
  } else {
    origin = null; // bottom-centre, where the dock lives
    originW = 56;
  }
}

function geo(): GenieGeo {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const o = origin ?? { x: W / 2, y: H - 44 };
  return { W, H, tx: o.x, ty: o.y, iconW: originW };
}

/* ───────────────────────── snapshot ───────────────────────── */

let fontCss: Promise<string> | null = null;
function fonts(el: HTMLElement) {
  fontCss ??= getFontEmbedCSS(el).catch(() => "");
  return fontCss;
}

const pageBg = () => {
  const c = getComputedStyle(document.body).backgroundColor;
  return !c || c === "rgba(0, 0, 0, 0)" || c === "transparent" ? "#ffffff" : c;
};
const dprNow = () => Math.min(2, window.devicePixelRatio || 1);
const keyNow = () =>
  `${Math.round(window.scrollY)}|${innerWidth}x${innerHeight}|${document.documentElement.dataset.theme}|${location.pathname}`;

/** picture of exactly what is on screen inside #page-root */
async function snapshot(): Promise<HTMLCanvasElement | null> {
  const el = root();
  if (!el) return null;
  try {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sy = window.scrollY;
    const top = el.getBoundingClientRect().top + sy;
    const near = (n: Element | null) => {
      if (!n) return false;
      const r = n.getBoundingClientRect();
      return r.bottom > -64 && r.top < vh + 64 && r.right > -64 && r.left < vw + 64;
    };
    const css = await fonts(el);
    return await toCanvas(el, {
      width: vw,
      height: vh,
      pixelRatio: dprNow(),
      backgroundColor: pageBg(),
      style: { transform: `translateY(${-(sy - top)}px)`, transformOrigin: "0 0" },
      // keep every element that is on screen (and the empty box of off-screen ones so layout is unchanged)
      filter: (n) => !(n instanceof Element) || near(n) || near(n.parentElement),
      ...(css ? { fontEmbedCSS: css } : { skipFonts: true }),
    });
  } catch {
    return null;
  }
}

/* warm snapshot: taken while the pointer is over the nav / dock so a click starts instantly */
let warm: { key: string; at: number; canvas: HTMLCanvasElement } | null = null;
let priming = false;
export function primeGenie() {
  if (phase !== "idle" || priming || document.hidden || reduced()) return;
  const key = keyNow();
  if (warm && warm.key === key && performance.now() - warm.at < 6000) return;
  priming = true;
  snapshot()
    .then((canvas) => {
      if (canvas && key === keyNow()) warm = { key, at: performance.now(), canvas };
    })
    .finally(() => {
      priming = false;
    });
}

/* ───────────────────────── canvas overlay ───────────────────────── */

function showOverlay() {
  if (!host) {
    host = document.createElement("div");
    host.setAttribute("aria-hidden", "true");
    Object.assign(host.style, { position: "fixed", inset: "0", zIndex: Z, overflow: "hidden", pointerEvents: "auto" });
    cv = document.createElement("canvas");
    Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
    host.appendChild(cv);
    ctx = cv.getContext("2d");
  }
  const d = dprNow();
  cv!.width = Math.round(window.innerWidth * d);
  cv!.height = Math.round(window.innerHeight * d);
  host.style.transition = "none";
  host.style.opacity = "1";
  host.style.background = pageBg();
  if (!host.isConnected) document.body.appendChild(host);
}

function hideOverlay(fadeMs = 0) {
  const h = host;
  if (!h) return;
  if (fadeMs > 0) {
    h.style.pointerEvents = "none";
    h.style.transition = `opacity ${fadeMs}ms linear`;
    h.style.opacity = "0";
    window.setTimeout(() => {
      if (phase === "idle" && h.isConnected && h.style.opacity === "0") h.remove();
    }, fadeMs + 30);
  } else {
    h.remove();
  }
  held = null;
}

function draw(p: number) {
  if (!ctx || !cv || !held) return;
  const d = cv.width / window.innerWidth;
  const k = held.width / window.innerWidth; // snapshot pixels per CSS px
  const N = Math.min(240, Math.ceil(window.innerHeight / 3));
  const { strips, alpha } = genieStrips(p, geo(), N);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (alpha <= 0.01) return;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingQuality = "high";
  const W = window.innerWidth;
  for (const s of strips) {
    if (s.w < 0.5 || s.h < 0.1) continue;
    ctx.drawImage(held, 0, s.srcY * k, W * k, Math.max(1, s.srcH * k), s.x, s.y, s.w, s.h);
  }
  ctx.globalAlpha = 1;
}

/** run `frame(t)` for t = 0 → 1; resolves when done or when a newer transition cancels it */
function run(ms: number, frame: (t: number) => void, token: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = (now: number) => {
      if (token !== seq) return resolve(false);
      const t = Math.min(1, (now - t0) / (ms * slow));
      frame(t);
      if (t < 1) raf = requestAnimationFrame(tick);
      else resolve(true);
    };
    raf = requestAnimationFrame(tick);
  });
}

const easeIn = (t: number) => t * t * (3 - 2 * t) * 0.35 + t * t * 0.65; // accelerates into the icon
const easeOut = (t: number) => 1 - Math.pow(1 - t, 2.4); // pours out fast, settles softly

function abortAll() {
  seq++;
  cancelAnimationFrame(raf);
  window.clearTimeout(failsafe);
  const el = root();
  if (el) fbReset(el);
  if (host) host.remove();
  held = null;
  phase = "idle";
}

/* ───────────────────────── public API ───────────────────────── */

/** the current view is sucked into the clicked icon */
export async function genieOut(): Promise<void> {
  const el = root();
  if (!el || reduced()) return;
  abortAll();
  const token = seq;
  slow = lastShift ? 5 : 1;
  mode = "canvas";
  phase = "out";

  let snap: HTMLCanvasElement | null = null;
  if (warm && warm.key === keyNow() && performance.now() - warm.at < 8000) snap = warm.canvas;
  warm = null;
  snap ??= await snapshot();
  if (token !== seq) return;

  if (!snap) {
    mode = "fallback";
    phase = "idle";
    return fbOut();
  }

  held = snap;
  showOverlay();
  draw(0);
  outDone = run(OUT_MS, (t) => draw(easeIn(t)), token).then((ok) => {
    if (ok && token === seq) {
      draw(1);
      phase = "blank";
    }
  });
  failsafe = window.setTimeout(() => void genieIn(), 3800); // navigation never happened: reveal anyway
  return outDone;
}

/** the (new) view pours out of the clicked icon */
export async function genieIn(): Promise<void> {
  const el = root();
  if (!el) return;
  if (mode === "fallback") return fbIn();
  if (phase !== "out" && phase !== "blank") return;
  const token = seq;
  window.clearTimeout(failsafe);

  if (phase === "out") await outDone;
  if (token !== seq) return;

  phase = "capturing";
  await sleep(SETTLE_MS);
  if (token !== seq) return;
  const snap = await snapshot();
  if (token !== seq) return;

  if (!snap) {
    phase = "idle";
    hideOverlay(160);
    return;
  }

  held = snap;
  phase = "in";
  const ok = await run(IN_MS, (t) => draw(1 - easeOut(t)), token);
  if (!ok || token !== seq) return;
  draw(0);
  phase = "idle";
  hideOverlay(120); // cross-fade onto the identical live page
}

/* ───────────────────────── input helpers ───────────────────────── */

let lastShift = false;
if (typeof window !== "undefined" && !(window as unknown as { __genieBound?: boolean }).__genieBound) {
  (window as unknown as { __genieBound?: boolean }).__genieBound = true;
  let timer = 0;
  document.addEventListener("pointerdown", (e) => (lastShift = e.shiftKey), true);
  document.addEventListener(
    "pointerover",
    (e) => {
      const t = e.target as Element | null;
      if (!t?.closest?.(".dock-glass, header, nav")) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(primeGenie, 80);
    },
    { passive: true },
  );
}

/* ───────────────────────── fallback (old scale transition) ───────────────────────── */

const PERSPECTIVE = "perspective(1100px)";
let fbAnim: Animation | null = null;

function fbOrigin(el: HTMLElement) {
  const o = origin ?? { x: window.innerWidth / 2, y: window.innerHeight - 44 };
  const b = el.getBoundingClientRect();
  return `${Math.round(o.x - b.left)}px ${Math.round(o.y - b.top)}px`;
}
function fbReset(el: HTMLElement) {
  fbAnim?.cancel();
  fbAnim = null;
  el.style.opacity = "";
  el.style.transformOrigin = "";
  el.style.willChange = "";
}
function fbOut(): Promise<void> {
  const el = root();
  if (!el) return Promise.resolve();
  fbReset(el);
  el.style.transformOrigin = fbOrigin(el);
  el.style.willChange = "transform, opacity";
  const a = el.animate(
    [
      { transform: `${PERSPECTIVE} scale(1, 1)`, opacity: 1 },
      { transform: `${PERSPECTIVE} scale(0.42, 0.2)`, opacity: 0 },
    ],
    { duration: 210, easing: "cubic-bezier(0.5, 0, 0.9, 0.4)", fill: "forwards" },
  );
  fbAnim = a;
  failsafe = window.setTimeout(() => void genieIn(), 3500);
  return a.finished
    .then(() => {
      el.style.opacity = "0";
      a.cancel();
    })
    .catch(() => {});
}
function fbIn() {
  const el = root();
  if (!el) return;
  window.clearTimeout(failsafe);
  if (reduced()) return fbReset(el);
  fbReset(el);
  el.style.transformOrigin = fbOrigin(el);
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
  fbAnim = a;
  el.style.opacity = "";
  a.onfinish = () => {
    if (fbAnim === a) fbReset(el);
  };
}
