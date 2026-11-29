/**
 * Geometry of the macOS "Genie" warp (pure maths, no DOM – easy to test).
 *
 * The page is cut into thin horizontal strips. Every strip is mapped onto a
 * *quad* whose corners sit exactly on the two genie curves (left and right
 * edge of the funnel), so the silhouette is continuous and the pixels inside
 * each strip get squeezed with a real perspective transform (matrix3d). That
 * is how the Mac does it: a mesh warp, not a scale.
 *
 *   p = 0  page at rest        p = 1  fully sucked into the icon
 *
 * Minimise plays p 0 → 1, open plays p 1 → 0 (the exact reverse).
 * If the icon is in the upper half of the screen (a top navbar link) the
 * whole thing is mirrored vertically so the page always flows the short way.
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

/**
 * `v` holds two numbers per strip: v0 (edge far from the icon) and v1 (edge
 * near the icon), both 0..1 along the page height measured away from the icon.
 * `out` receives 8 numbers per strip: TLx,TLy, TRx,TRy, BRx,BRy, BLx,BLy
 * (viewport px, always in real top-to-bottom orientation).
 */
export function genieQuads(p: number, g: GenieGeo, v: Float64Array, N: number, out: Float64Array): void {
  const { W, H, flip } = g;
  const tyM = flip ? H - g.ty : g.ty; // icon y in "icon is below" space
  const mm = Math.min(1, Math.max(0.015, (g.iconW * 0.78) / W)); // neck width as a fraction of the page

  // lower edge reaches the icon first, upper edge follows later
  const yB = lerp(H, tyM, sine(p / 0.6));
  const yT = Math.min(lerp(0, tyM, smooth((p - 0.14) / 0.86)), yB);

  const bend = sine(p / 0.55); // how far the funnel has formed
  const close = smooth((p - 0.42) / 0.58); // final squeeze of the whole body into the icon

  let xl = 0;
  let xr = 0;
  let yy = 0;
  const edge = (t: number) => {
    const s = bend * smooth(t); // S-curve along the page
    const wf = (1 - (1 - mm) * s) * (1 - (1 - mm) * close);
    const w = Math.max(W * wf, W * mm * 0.5);
    const c = s + close - s * close; // 0 → keep x-centre, 1 → icon x-centre
    const cx = lerp(W / 2, g.tx, c);
    xl = cx - w / 2;
    xr = cx + w / 2;
    yy = lerp(yT, yB, t);
  };

  for (let i = 0; i < N; i++) {
    const o = i * 8;
    edge(v[i * 2]);
    const fxl = xl,
      fxr = xr,
      fy = yy;
    edge(v[i * 2 + 1]);
    const nxl = xl,
      nxr = xr,
      ny = yy;
    if (!flip) {
      out[o] = fxl; out[o + 1] = fy; //   TL
      out[o + 2] = fxr; out[o + 3] = fy; // TR
      out[o + 4] = nxr; out[o + 5] = ny; // BR
      out[o + 6] = nxl; out[o + 7] = ny; // BL
    } else {
      out[o] = nxl; out[o + 1] = H - ny;
      out[o + 2] = nxr; out[o + 3] = H - ny;
      out[o + 4] = fxr; out[o + 5] = H - fy;
      out[o + 6] = fxl; out[o + 7] = H - fy;
    }
  }
}

const f5 = (n: number) => (Math.abs(n) < 1e-9 ? "0" : n.toFixed(5));

/**
 * CSS transform that maps a w×h box (transform-origin 0 0) onto the quad
 * stored at out[o..o+7] (projective map from the unit square, Heckbert).
 */
export function quadTransform(q: Float64Array, o: number, w: number, h: number): string {
  const x0 = q[o], y0 = q[o + 1], x1 = q[o + 2], y1 = q[o + 3];
  const x2 = q[o + 4], y2 = q[o + 5], x3 = q[o + 6], y3 = q[o + 7];
  const sx = x0 - x1 + x2 - x3;
  const sy = y0 - y1 + y2 - y3;
  const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2;
  const det = dx1 * dy2 - dx2 * dy1;

  let a: number, b: number, d: number, e: number, g = 0, hh = 0;
  if ((Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) || Math.abs(det) < 1e-9) {
    a = x1 - x0; b = x3 - x0; d = y1 - y0; e = y3 - y0;
  } else {
    g = (sx * dy2 - dx2 * sy) / det;
    hh = (dx1 * sy - sx * dy1) / det;
    a = x1 - x0 + g * x1; b = x3 - x0 + hh * x3;
    d = y1 - y0 + g * y1; e = y3 - y0 + hh * y3;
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
