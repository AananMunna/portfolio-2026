/**
 * Geometry of the macOS "Genie" warp (pure maths, no DOM – easy to test).
 *
 * The real effect is a mesh warp: the window is cut into thin horizontal
 * strips and every strip gets its own width and x-centre, following an
 * S-curve that funnels the window into the Dock icon. Meanwhile the lower edge
 * reaches the icon first and the upper edge follows later, so the window
 * "pours" through the neck of the lamp.
 *
 *   p = 0  window at rest        p = 1  fully sucked into the icon
 *
 * Minimise plays p 0 → 1, open plays p 1 → 0 (the exact reverse, like macOS).
 * If the icon is in the upper half of the screen (e.g. a top navbar link) the
 * whole thing is mirrored vertically, so the page always flows through the
 * icon the short way.
 */

export type GenieGeo = {
  /** viewport size in CSS px */
  W: number;
  H: number;
  /** centre of the icon that the page is sucked into / pours out of */
  tx: number;
  ty: number;
  /** width of that icon (the funnel's neck) */
  iconW: number;
};

export type GenieStrip = {
  /** top of the source slice inside the snapshot (CSS px) and its height */
  srcY: number;
  srcH: number;
  /** destination rectangle (CSS px) */
  x: number;
  y: number;
  w: number;
  h: number;
};

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => {
  t = clamp01(t);
  return t * t * (3 - 2 * t);
};
const sine = (t: number) => (1 - Math.cos(Math.PI * clamp01(t))) / 2;

export function genieStrips(p: number, g: GenieGeo, N: number): { strips: GenieStrip[]; alpha: number } {
  const { W, H } = g;
  const flip = g.ty < H / 2;
  const tyM = flip ? H - g.ty : g.ty; // icon y in "icon is below" space
  const mm = Math.min(1, Math.max(0.02, g.iconW / W)); // neck width as a fraction of the page

  // lower edge reaches the icon first, upper edge follows later
  const yB = lerp(H, tyM, sine(p / 0.6));
  const yT = Math.min(lerp(0, tyM, smooth((p - 0.14) / 0.86)), yB);

  const bend = sine(p / 0.55); // how far the funnel has formed
  const close = smooth((p - 0.42) / 0.58); // final squeeze of the whole body into the icon

  const strips: GenieStrip[] = [];
  const sh = H / N;
  for (let i = 0; i < N; i++) {
    const v = (i + 0.5) / N; // 0 = edge far from the icon, 1 = edge nearest to it
    const s = bend * smooth(v); // S-curve along the window
    const wf = (1 - (1 - mm) * s) * (1 - (1 - mm) * close);
    const w = Math.max(W * wf, W * mm * 0.55);
    const c = s + close - s * close; // 0 → keep x-centre, 1 → icon x-centre
    const cx = lerp(W / 2, g.tx, c);

    const y0 = lerp(yT, yB, i / N);
    const y1 = lerp(yT, yB, (i + 1) / N);
    const top = flip ? H - y1 : y0;
    const h = y1 - y0;

    strips.push({
      srcY: (flip ? N - 1 - i : i) * sh,
      srcH: sh,
      x: cx - w / 2,
      y: top,
      w,
      h: h + 0.6, // tiny overlap hides hairline seams
    });
  }
  return { strips, alpha: 1 - smooth((p - 0.9) / 0.1) };
}
