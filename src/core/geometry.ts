// Geometria 2D pura (SSR-GEO-*)

export interface Vec { x: number; y: number }

export const v = (x: number, y: number): Vec => ({ x, y });
export const sub = (a: Vec, b: Vec): Vec => ({ x: a.x - b.x, y: a.y - b.y });
export const add = (a: Vec, b: Vec): Vec => ({ x: a.x + b.x, y: a.y + b.y });
export const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const dist = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);
export const mid = (a: Vec, b: Vec): Vec => lerp(a, b, 0.5);

/** SSR-GEO-1: intersezione tra segmenti p1-p2 e q1-q2. t lungo p, u lungo q (0..1). */
export function segIntersect(p1: Vec, p2: Vec, q1: Vec, q2: Vec): { t: number; u: number } | null {
  const r = sub(p2, p1);
  const s = sub(q2, q1);
  const den = r.x * s.y - r.y * s.x;
  if (Math.abs(den) < 1e-9) return null;
  const qp = sub(q1, p1);
  const t = (qp.x * s.y - qp.y * s.x) / den;
  const u = (qp.x * r.y - qp.y * r.x) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { t, u };
}

/** SSR-GEO-2: distanza punto-segmento e parametro del punto più vicino. */
export function pointSegDist(p: Vec, a: Vec, b: Vec): { d: number; t: number } {
  const ab = sub(b, a);
  const len2 = ab.x * ab.x + ab.y * ab.y;
  if (len2 < 1e-12) return { d: dist(p, a), t: 0 };
  let t = ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y) / len2;
  t = Math.max(0, Math.min(1, t));
  return { d: dist(p, lerp(a, b, t)), t };
}

/** SSR-GEO-3: punto dentro poligono (ray casting), usato per il lazo di raggruppamento. */
export function pointInPolygon(p: Vec, poly: Vec[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * SSR-GEO-4: mappa coordinate normalizzate del video (0..1) sullo schermo
 * con la stessa logica di CSS object-fit: cover, con specchio opzionale.
 */
export function mapCover(
  nx: number, ny: number,
  videoW: number, videoH: number,
  viewW: number, viewH: number,
  mirror: boolean,
): Vec {
  const scale = Math.max(viewW / videoW, viewH / videoH);
  const dw = videoW * scale, dh = videoH * scale;
  const ox = (viewW - dw) / 2, oy = (viewH - dh) / 2;
  const x = (mirror ? 1 - nx : nx) * dw + ox;
  return { x, y: ny * dh + oy };
}
