/**
 * Geometry of the macOS "Genie" warp (pure maths, no DOM – easy to test).
 *
 * Like on the Mac, minimising has two overlapping movements:
 *   1. CURVE  the two side edges bend into S-curves that end at the icon
 *             (the top of the window stays full width, the bottom becomes a neck)
 *   2. SLIDE  the window streams down *between those fixed curves* and is
 *             swallowed by the icon
 * The width of a pixel row depends only on where it currently is on screen,
 * never on a global scale. That is what makes it read as a genie, not a zoom.
 *
 *   p = 0  page at rest        p = 1  fully inside the icon
 *
 * Minimise plays p 0 → 1, open plays p 1 → 0 (the exact reverse).
 * The page is mapped as thin horizontal strips, each onto a quad whose corners
 * sit on the curves. If the icon is in the upper half of the screen (the top
 * navbar) everything is mirrored vertically.
 */

export type GenieGeo = {
  /** viewport size in CSS px */
  W: number;
  H: number;
  /** centre of the icon the page is sucked into / pours out of */
  tx: number;
  ty: number;
  /** width of that icon (the neck of the funnel) */
  iconW: number;
  /** icon is in the upper half → mirror vertically */
  flip: boolean;
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
const sine = (t: number) => (1 - Math.cos(Math.PI * clamp01(t))) / 2;

const CURVE_END = 0.42; // the funnel is fully formed here
const SLIDE_START = 0.26; // the window starts moving before that, so the two blend

/** state of the funnel at progress p, in "icon is below" space */
function frameAt(p: number, g: GenieGeo) {
  const ty = Math.max(1, g.flip ? g.H - g.ty : g.ty);
  const curve = sine(p / CURVE_END);
  const s = clamp01((p - SLIDE_START) / (1 - SLIDE_START));
  const slide = s * s * (1.6 - 0.6 * s); // accelerates into the icon
  const neck = Math.min(g.W, Math.max(12, g.iconW * 0.72));
  return {
    ty,
    curve,
    top: ty * slide, // far edge of the window
    height: lerp(g.H, ty, curve), // bottom reaches the icon, then stays constant
    nl: g.tx - neck / 2,
    nr: g.tx + neck / 2,
  };
}

/** left / right edge of the funnel at height y */
function edgesAt(y: number, f: ReturnType<typeof frameAt>, W: number): [number, number] {
  const k = f.curve * sine(y / f.ty);
  return [lerp(0, f.nl, k), lerp(W, f.nr, k)];
}

/**
 * `v` holds two numbers per strip: v0 (edge far from the icon) and v1 (edge
 * near the icon), both 0..1 along the page height measured away from the icon.
 * `out` receives 8 numbers per strip: TLx,TLy, TRx,TRy, BRx,BRy, BLx,BLy
 * (viewport px, always in real top-to-bottom orientation).
 * A strip that is already inside the icon gets zero height.
 */
export function genieQuads(p: number, g: GenieGeo, v: Float64Array, N: number, out: Float64Array): void {
  const { W, H, flip } = g;
  const f = frameAt(p, g);
  const rest = p <= 0;

  for (let i = 0; i < N; i++) {
    const o = i * 8;
    let fy = f.top + v[i * 2] * f.height;
    let ny = f.top + v[i * 2 + 1] * f.height;
    if (!rest) {
      fy = Math.min(fy, f.ty); // swallowed by the icon
      ny = Math.min(ny, f.ty);
    }
    const [fl, fr] = edgesAt(fy, f, W);
    const [nl, nr] = edgesAt(ny, f, W);
    if (!flip) {
      out[o] = fl; out[o + 1] = fy; //   TL
      out[o + 2] = fr; out[o + 3] = fy; // TR
      out[o + 4] = nr; out[o + 5] = ny; // BR
      out[o + 6] = nl; out[o + 7] = ny; // BL
    } else {
      out[o] = nl; out[o + 1] = H - ny;
      out[o + 2] = nr; out[o + 3] = H - ny;
      out[o + 4] = fr; out[o + 5] = H - fy;
      out[o + 6] = fl; out[o + 7] = H - fy;
    }
  }
}

/** SVG path of the visible window silhouette, used for its shadow and rim light */
export function genieOutline(p: number, g: GenieGeo, steps = 32): string {
  const f = frameAt(p, g);
  const y0 = Math.min(f.top, f.ty);
  const y1 = p <= 0 ? g.H : Math.min(f.top + f.height, f.ty);
  if (y1 - y0 < 0.5) return "";
  const left: string[] = [];
  const right: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const y = lerp(y0, y1, i / steps);
    const [l, r] = edgesAt(y, f, g.W);
    const sy = (g.flip ? g.H - y : y).toFixed(1);
    left.push(`${l.toFixed(1)} ${sy}`);
    right.push(`${r.toFixed(1)} ${sy}`);
  }
  return `M${left.join("L")}L${right.reverse().join("L")}Z`;
}

const f5 = (n: number) => (Math.abs(n) < 1e-9 ? "0" : n.toFixed(5));

/**
 * CSS transform that maps a w×h box (transform-origin 0 0) onto the quad
 * stored at out[o..o+7] (projective map from the unit square, Heckbert).
 */
export function quadTransform(q: Float64Array, o: number, w: number, h: number): string {
  const x0 = q[o], y0 = q[o + 1], x1 = q[o + 2], y1 = q[o + 3];
  const x2 = q[o + 4], y2 = q[o + 5], x3 = q[o + 6], y3 = q[o + 7];
  // a strip already inside the icon keeps a hair of height, so the matrix stays
  // invertible and the browser can interpolate between keyframes
  const thin = Math.abs(y3 - y0) < 0.05 && Math.abs(y2 - y1) < 0.05;
  const b2 = thin ? y1 + 0.05 : y2;
  const b3 = thin ? y0 + 0.05 : y3;
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + b2 - b3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - b2, dy2 = b3 - b2;
  const det = dx1 * dy2 - dx2 * dy1;

  let a: number, b: number, d: number, e: number, g = 0, hh = 0;
  if ((Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) || Math.abs(det) < 1e-9) {
    a = x1 - x0; b = x3 - x0; d = y1 - y0; e = b3 - y0;
  } else {
    g = (sx * dy2 - dx2 * sy) / det;
    hh = (dx1 * sy - sx * dy1) / det;
    a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3;
    d = y1 - y0 + g * y1; e = b3 - y0 + hh * b3;
  }

  // pure translation (page at rest) → plain integer-friendly translate, keeps text crisp
  if (g === 0 && hh === 0 && Math.abs(b) < 1e-6 && Math.abs(d) < 1e-6 && Math.abs(a - w) < 1e-6 && Math.abs(e - h) < 1e-6) {
    const tx = Math.abs(x0 - Math.round(x0)) < 1e-6 ? Math.round(x0) : x0;
    const ty = Math.abs(y0 - Math.round(y0)) < 1e-6 ? Math.round(y0) : y0;
    return `translate3d(${tx}px,${ty}px,0)`;
  }
  return (
    `matrix3d(${f5(a / w)},${f5(d / w)},0,${f5(g / w)},` +
    `${f5(b / h)},${f5(e / h)},0,${f5(hh / h)},0,0,1,0,${f5(x0)},${f5(y0)},0,1)`
  );
}
