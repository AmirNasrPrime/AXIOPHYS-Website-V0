/* ============================================================================
   PRIME-CAE · the reference structure
   ----------------------------------------------------------------------------
   One compact, deliberately generic three-interface structural bracket, shared
   by every 2D figure on the site. Geometry, extrusion, response field, element
   mesh and sample population all come from this single definition, so every
   figure is demonstrably describing the same engineering object.

   The part is public-safe on purpose: it is a structural bracket and nothing
   more. It names no programme and resembles no specific component.
   ========================================================================== */
import { clamp, lerp, rng } from './dom.js';
import { ramp, withAlpha } from './color.js';

/* ---------------------------------------------------------- geometry ----- */
/* design units, x right, y down. Three attachment interfaces: one upper, two
   lower, joined through a central hub by three ribs. */
export const BOSS = [
  { x:  0.02, y: -0.63, r: 0.216, hole: 0.118 },   /* upper            */
  { x:  0.73, y:  0.44, r: 0.216, hole: 0.118 },   /* lower right      */
  { x: -0.71, y:  0.44, r: 0.232, hole: 0.128 },   /* lower left       */
];
export const HUB = { x: 0.01, y: 0.07, r: 0.098 };

/* the envelope reads 1.24 : 1 — substantial, never elongated */
export const BK_EXT = { x0: -1.01, x1: 0.97, y0: -0.90, y1: 0.70 };

const BK_CEN   = { x: (BOSS[0].x + BOSS[1].x + BOSS[2].x) / 3,
                   y: (BOSS[0].y + BOSS[1].y + BOSS[2].y) / 3 };
const BK_DEPTH = [-0.050, -0.038];      /* back face, relative to the front  */
const BK_TILT  = -0.055;                /* three-quarter engineering view    */
const BK_SQUASH = 0.93;

const bkNorm = v => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };

/* element edges over a contour field read against the field, not the page */
export const MESH_ON_FIELD = 'rgba(255,255,255,.32)';

/* -------------------------------------------------------------- view ----- */
/**
 * Maps the design space into a screen box and enters it as a canvas transform,
 * so every figure gets the same camera, centre, scale and orientation.
 */
export function bracketView(ctx, box, fill = 0.96) {
  const S = Math.min(box.w / (BK_EXT.x1 - BK_EXT.x0),
                     box.h / (BK_EXT.y1 - BK_EXT.y0)) * fill;
  const MX = (BK_EXT.x0 + BK_EXT.x1) / 2, MY = (BK_EXT.y0 + BK_EXT.y1) / 2;
  const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
  return {
    S, cx, cy,
    px: v => v / S,                                    /* screen px → design */
    enter() {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.transform(1, BK_TILT, 0, BK_SQUASH, 0, 0);
      ctx.scale(S, S);
      ctx.translate(-MX, -MY);
    },
    exit() { ctx.restore(); },
    to(x, y) {                                          /* design → screen   */
      const u = x - MX, v = y - MY;
      return [cx + S * u, cy + S * (BK_TILT * u + BK_SQUASH * v)];
    },
  };
}

/* -------------------------------------------------------------- path ----- */
/* rounded polygon: filleted corners, so the internal openings read as cast
   and machined rather than cut out of a sheet */
function bkRoundPoly(ctx, pts, rad) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    const d1 = [p0[0] - p1[0], p0[1] - p1[1]], d2 = [p2[0] - p1[0], p2[1] - p1[1]];
    const l1 = Math.hypot(d1[0], d1[1]) || 1, l2 = Math.hypot(d2[0], d2[1]) || 1;
    const u1 = [d1[0] / l1, d1[1] / l1], u2 = [d2[0] / l2, d2[1] / l2];
    const ang = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1));
    const half = Math.max(Math.tan(ang / 2), 1e-3);
    const t = Math.min(rad[i] / half, 0.47 * l1, 0.47 * l2);
    const r = Math.min(t * half, 3);
    const a = [p1[0] + u1[0] * t, p1[1] + u1[1] * t];
    const b = [p1[0] + u2[0] * t, p1[1] + u2[1] * t];
    if (i === 0) ctx.moveTo(a[0], a[1]); else ctx.lineTo(a[0], a[1]);
    ctx.arcTo(p1[0], p1[1], b[0], b[1], r);
  }
  ctx.closePath();
}

/* one weight-relief window, bounded by two ribs and one outer arm */
function bkWindow(ctx, A, B, opt) {
  const cx = (HUB.x + A.x + B.x) / 3, cy = (HUB.y + A.y + B.y) / 3;
  const toward = (px, py, d) => {
    const u = bkNorm([cx - px, cy - py]);
    return [px + u[0] * d, py + u[1] * d];
  };
  const wH = toward(HUB.x, HUB.y, HUB.r + 0.054 - 0.026 * opt);
  const wA = toward(A.x, A.y, A.r * 0.52 + 0.180 - 0.062 * opt);
  const wB = toward(B.x, B.y, B.r * 0.52 + 0.180 - 0.062 * opt);
  const bow = 0.052 + 0.036 * opt;
  const mid = (p, q, k) => {
    const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const u = bkNorm([mx - cx, my - cy]);
    return [mx + u[0] * k, my + u[1] * k];
  };
  bkRoundPoly(ctx,
    [wH, mid(wH, wA, bow), wA, mid(wA, wB, bow * 1.15), wB, mid(wB, wH, bow)],
    [0.085, 0.34, 0.075, 0.44, 0.075, 0.34]);
}

/**
 * The complete section: outer boundary, three bores, three relief windows.
 * `opt` (0..1) drives the structural optimisation — deeper waists, thinner
 * ribs, larger openings — while the interfaces stay exactly where they were.
 * Fill it with the even-odd rule.
 */
export function bracketPath(ctx, opt = 0) {
  const waist = 0.078 + 0.048 * opt;
  const N = [];
  for (let i = 0; i < 3; i++) {
    const A = BOSS[i], B = BOSS[(i + 1) % 3];
    const d = bkNorm([B.x - A.x, B.y - A.y]);
    let n = [d[1], -d[0]];
    if (n[0] * ((A.x + B.x) / 2 - BK_CEN.x) + n[1] * ((A.y + B.y) / 2 - BK_CEN.y) < 0)
      n = [-n[0], -n[1]];
    N.push({ n, d, L: Math.hypot(B.x - A.x, B.y - A.y) });
  }
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const A = BOSS[i], B = BOSS[(i + 1) % 3], { n, d, L } = N[i];
    const ax = A.x + n[0] * A.r, ay = A.y + n[1] * A.r;
    const bx = B.x + n[0] * B.r, by = B.y + n[1] * B.r;
    if (i === 0) ctx.moveTo(ax, ay);
    ctx.bezierCurveTo(
      ax + d[0] * L * 0.30 - n[0] * waist, ay + d[1] * L * 0.30 - n[1] * waist,
      bx - d[0] * L * 0.30 - n[0] * waist, by - d[1] * L * 0.30 - n[1] * waist,
      bx, by);
    const a1 = Math.atan2(n[1], n[0]);
    let a2 = Math.atan2(N[(i + 1) % 3].n[1], N[(i + 1) % 3].n[0]);
    while (a2 < a1) a2 += Math.PI * 2;
    ctx.arc(B.x, B.y, B.r, a1, a2);
  }
  ctx.closePath();

  for (const b of BOSS) {
    ctx.moveTo(b.x + b.hole, b.y);
    ctx.arc(b.x, b.y, b.hole, 0, Math.PI * 2);
  }
  for (let i = 0; i < 3; i++) bkWindow(ctx, BOSS[i], BOSS[(i + 1) % 3], opt);
}

/* ------------------------------------------------------------- solid ----- */
const bkMix = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
const BK_STEEL_BACK = [ 76,  92, 110], BK_STEEL_NEAR = [148, 165, 182];

/** soft contact shadow — gives the part weight on the page */
export function bracketShadow(ctx, a = 0.16) {
  const g = ctx.createRadialGradient(0.02, 0.70, 0.02, 0.02, 0.70, 0.95);
  g.addColorStop(0, `rgba(20,44,74,${a})`);
  g.addColorStop(0.55, `rgba(20,44,74,${a * 0.34})`);
  g.addColorStop(1, 'rgba(20,44,74,0)');
  ctx.save(); ctx.translate(0.02, 0.70); ctx.scale(1, 0.16); ctx.translate(-0.02, -0.70);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0.02, 0.70, 0.95, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Sweep the complete section, including the openings, from back to front.
 * The field moves with the material, so a point on the rim keeps its value
 * along the depth of the wall. Only the lighting changes with depth. */
export function bracketExtrude(ctx, opt = 0, field = null) {
  const steps = field ? 20 : 11;
  for (let k = steps; k >= 1; k--) {
    const u = k / steps;
    ctx.save();
    ctx.translate(BK_DEPTH[0] * u, BK_DEPTH[1] * u);
    bracketPath(ctx, opt);
    ctx.fillStyle = field || bkMix(BK_STEEL_NEAR, BK_STEEL_BACK, u * 0.92);
    ctx.fill('evenodd');
    if (field) {
      ctx.fillStyle = `rgba(3,16,35,${0.13 + 0.25 * u})`;
      ctx.fill('evenodd');
    }
    ctx.restore();
  }
}

/** machined aluminium front face */
export function bracketMetal(ctx, opt = 0) {
  bracketPath(ctx, opt);
  const g = ctx.createLinearGradient(-1.0, -0.9, 0.95, 0.7);
  [[0, '#F4F8FB'], [.20, '#C6D4E1'], [.40, '#E9EFF5'], [.60, '#A5B7C8'],
   [.80, '#D9E3EC'], [1, '#8B9EB1']].forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g;
  ctx.fill('evenodd');

  ctx.save();
  bracketPath(ctx, opt); ctx.clip('evenodd');
  const s = ctx.createRadialGradient(-0.45, -0.55, 0.05, -0.45, -0.55, 1.5);
  s.addColorStop(0, 'rgba(255,255,255,.55)');
  s.addColorStop(0.55, 'rgba(255,255,255,.10)');
  s.addColorStop(1, 'rgba(150,175,200,0)');
  ctx.fillStyle = s;
  ctx.fillRect(BK_EXT.x0, BK_EXT.y0, BK_EXT.x1 - BK_EXT.x0, BK_EXT.y1 - BK_EXT.y0);
  ctx.restore();
}

/** Machined bore walls belong to the metal base, underneath the field. */
export function bracketBoreWalls(ctx, opt = 0) {
  for (const b of BOSS) {
    ctx.save();
    ctx.beginPath(); ctx.arc(b.x, b.y, b.hole, 0, Math.PI * 2); ctx.clip();
    ctx.translate(BK_DEPTH[0], BK_DEPTH[1]);
    bracketPath(ctx, opt);
    const g = ctx.createLinearGradient(b.x - b.hole, b.y - b.hole, b.x + b.hole, b.y + b.hole);
    g.addColorStop(0, '#41556B');
    g.addColorStop(0.55, '#7C8DA0');
    g.addColorStop(1, '#AFBDCB');
    ctx.fillStyle = g;
    ctx.fill('evenodd');
    ctx.restore();
  }
}

/** The raised ring stays visible above the metal or the response field. */
export function bracketRings(ctx, V) {
  for (const b of BOSS) {
    ctx.lineWidth = V.px(1.5);
    ctx.strokeStyle = 'rgba(255,255,255,.72)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.hole, Math.PI * 0.55, Math.PI * 1.75); ctx.stroke();
    ctx.strokeStyle = 'rgba(28,52,80,.42)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.hole, Math.PI * 1.75, Math.PI * 2.55); ctx.stroke();
    ctx.lineWidth = V.px(1.1);
    ctx.strokeStyle = 'rgba(255,255,255,.34)';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.hole + (b.r - b.hole) * 0.30, 0, Math.PI * 2); ctx.stroke();
  }
}

/** crisp edge definition: dark contour, light inboard highlight */
export function bracketEdges(ctx, V, opt = 0, contour = 'rgba(26,52,82,.55)') {
  ctx.save();
  bracketPath(ctx, opt); ctx.clip('evenodd');
  ctx.translate(-0.010, -0.009);
  bracketPath(ctx, opt);
  ctx.lineWidth = V.px(2.4); ctx.strokeStyle = 'rgba(255,255,255,.60)';
  ctx.stroke();
  ctx.restore();

  bracketPath(ctx, opt);
  ctx.lineWidth = V.px(1.35); ctx.strokeStyle = contour;
  ctx.stroke();
}

/** the whole solid part in one call */
export function bracketSolid(ctx, V, opt = 0) {
  bracketShadow(ctx);
  bracketExtrude(ctx, opt);
  bracketMetal(ctx, opt);
  bracketBoreWalls(ctx, opt);
  bracketRings(ctx, V);
  bracketEdges(ctx, V, opt);
}

/* ------------------------------------------------------------- field ----- */
let BK_SPOTS = null;
function bkSpots() {
  if (BK_SPOTS) return BK_SPOTS;
  const s = [];
  BOSS.forEach((b, i) => {
    const t = bkNorm([HUB.x - b.x, HUB.y - b.y]);          /* bearing side  */
    const rr = b.hole + (b.r - b.hole) * 0.45;
    s.push({ x: b.x + t[0] * rr, y: b.y + t[1] * rr, w: 0.80, s: 0.122 });
    BOSS.forEach((o, j) => {                               /* arm junctions */
      if (j === i) return;
      const d = bkNorm([o.x - b.x, o.y - b.y]);
      s.push({ x: b.x + d[0] * b.r * 0.74, y: b.y + d[1] * b.r * 0.74, w: 0.44, s: 0.115 });
    });
  });
  s.push({ x: HUB.x, y: HUB.y, w: 0.42, s: 0.155 });
  BK_SPOTS = s;
  return s;
}

const BK_PATHS = (() => {
  const p = [];
  for (const b of BOSS) p.push([HUB.x, HUB.y, b.x, b.y]);
  for (let i = 0; i < 3; i++) {
    const a = BOSS[i], b = BOSS[(i + 1) % 3];
    p.push([a.x, a.y, b.x, b.y]);
  }
  return p;
})();

function bkSegDist(px, py, s) {
  const vx = s[2] - s[0], vy = s[3] - s[1];
  const t = clamp(((px - s[0]) * vx + (py - s[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1);
  return Math.hypot(px - (s[0] + vx * t), py - (s[1] + vy * t));
}

/** illustrative structural response: load paths plus interface concentrations */
export function bracketStress(x, y, smooth = false, opt = 0) {
  let f = 0.09;
  for (const q of bkSpots()) {
    const sg = q.s * (smooth ? 1.45 : 1);
    const dx = x - q.x, dy = y - q.y;
    f += q.w * (smooth ? 0.90 : 1) * Math.exp(-(dx * dx + dy * dy) / (2 * sg * sg));
  }
  let d = 9;
  for (const s of BK_PATHS) d = Math.min(d, bkSegDist(x, y, s));
  f += 0.24 * Math.max(0, 1 - d / 0.44);
  return clamp(f - 0.11 * opt, 0, 1);
}

/* the field is expensive per pixel and never changes, so it is rasterised once
   per variant and drawn as an image from then on */
const BK_FIELDS = {};
export function bracketFieldImage(smooth = false, opt = 0) {
  const key = `${smooth ? 'a' : 'p'}${Math.round(opt * 4)}`;
  if (BK_FIELDS[key]) return BK_FIELDS[key];
  const W = 180, H = Math.round(W * (BK_EXT.y1 - BK_EXT.y0) / (BK_EXT.x1 - BK_EXT.x0));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = BK_EXT.x0 + (i + 0.5) / W * (BK_EXT.x1 - BK_EXT.x0);
      const y = BK_EXT.y0 + (j + 0.5) / H * (BK_EXT.y1 - BK_EXT.y0);
      const col = ramp(bracketStress(x, y, smooth, Math.round(opt * 4) / 4));
      const k = (j * W + i) * 4;
      img.data[k] = col[0]; img.data[k + 1] = col[1]; img.data[k + 2] = col[2];
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  BK_FIELDS[key] = c;
  return c;
}

/* Composite once before applying the reveal or fade. Otherwise overlapping
   depth slices would turn opaque sooner than the front face. Keep just the
   latest shape for each field as the optimization animation changes it. */
const BK_SURFACES = new Map();
function bkSurfaceField(smooth, opt) {
  let surface = BK_SURFACES.get(smooth);
  const { x0, y0, x1, y1 } = BK_EXT;
  const w = x1 - x0, h = y1 - y0;
  if (!surface) {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = Math.round(canvas.width * h / w);
    surface = { canvas, opt: null };
    BK_SURFACES.set(smooth, surface);
  }
  const { canvas } = surface;
  if (surface.opt === opt) return canvas;
  const g = canvas.getContext('2d');
  g.resetTransform();
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.scale(canvas.width / w, canvas.height / h);
  g.translate(-x0, -y0);
  const image = bracketFieldImage(smooth, opt);
  const field = g.createPattern(image, 'no-repeat');
  field.setTransform(new DOMMatrix([w / image.width, 0, 0, h / image.height, x0, y0]));
  bracketExtrude(g, opt, field);
  bracketPath(g, opt);
  g.fillStyle = field;
  g.fill('evenodd');
  surface.opt = opt;
  return canvas;
}

/** Reveal or compare the whole projected part, including its inner walls. */
export function bracketField(ctx, opt = 0, { smooth = false, alpha = 1, clipTo = null } = {}) {
  ctx.save();
  if (clipTo) { ctx.beginPath(); ctx.rect(clipTo[0], clipTo[1], clipTo[2], clipTo[3]); ctx.clip(); }
  ctx.globalAlpha *= alpha;
  ctx.drawImage(bkSurfaceField(smooth, opt),
    BK_EXT.x0, BK_EXT.y0, BK_EXT.x1 - BK_EXT.x0, BK_EXT.y1 - BK_EXT.y0);
  ctx.restore();
}

/* -------------------------------------------------------------- mesh ----- */
// Keep the strokes large enough for WebKit to resolve before projection.
const BK_MESH_SCALE = 256;
const BK_ELEMENT = 0.0545;

/* Use the solid's actual lines, arcs and fillets. Sample arc length to space
   the nodes, then evaluate each node on the original curve. */
function bkRims(opt) {
  const loops = [];
  let rim;
  const last = () => rim[rim.length - 1].p;
  function curve(at, n) {
    for (let i = 1; i <= n; i++) {
      const p = at(i / n), [x, y] = last();
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d > 1e-12) rim.push({ p, length: rim[rim.length - 1].length + d, at, i, n });
    }
  }
  function lineTo(x, y) {
    const [x0, y0] = last();
    curve(t => [lerp(x0, x, t), lerp(y0, y, t)], 1);
  }
  bracketPath({
    beginPath() {},
    moveTo(x, y) { rim = [{ p: [x, y], length: 0 }]; loops.push(rim); },
    lineTo,
    closePath() { lineTo(...rim[0].p); },
    bezierCurveTo(x1, y1, x2, y2, x3, y3) {
      const [x0, y0] = last();
      curve(t => {
        const u = 1 - t;
        const cubic = (a, b, c, d) => u*u*u*a + 3*u*u*t*b + 3*u*t*t*c + t*t*t*d;
        return [cubic(x0, x1, x2, x3), cubic(y0, y1, y2, y3)];
      }, 64);
    },
    arc(x, y, r, start, end) {
      curve(t => {
        const a = lerp(start, end, t);
        return [x + r * Math.cos(a), y + r * Math.sin(a)];
      }, Math.ceil((end - start) * 24));
    },
    arcTo(x1, y1, x2, y2) {
      // Rational quadratic through both tangencies of the circular fillet.
      const [x0, y0] = last();
      const w = Math.hypot(x2 - x0, y2 - y0) / (2 * Math.hypot(x1 - x0, y1 - y0));
      curve(t => {
        const u = 1 - t, m = 2 * w * u * t;
        const arc = (a, b, c) => (u*u*a + m*b + t*t*c) / (u*u + m + t*t);
        return [arc(x0, x1, x2), arc(y0, y1, y2)];
      }, 16);
    },
  }, opt);
  return loops;
}

function bkRimNodes(rim, count) {
  const pitch = rim[rim.length - 1].length / count;
  let k = 1;
  return Array.from({ length: count }, (_, j) => {
    const d = j * pitch;
    while (rim[k].length < d) k++;
    const prev = rim[k - 1].length, { length, at, i, n } = rim[k];
    return at((i - 1 + (d - prev) / (length - prev)) / n);
  });
}

/* Incremental Delaunay triangulation. Each insertion replaces the triangles
   whose circumcircles contain the new node, keeping their perimeter edges. */
function bkDelaunay(points) {
  const n = points.length, verts = [...points, [-8, -5], [8, -5], [0, 9]];
  const faces = [];
  function add(a, b, c) {
    const [x, y] = verts[a], [bx, by] = verts[b], [cx, cy] = verts[c];
    const u = bx - x, v = by - y, w = cx - x, z = cy - y;
    const det = 2 * (u * z - v * w);
    if (Math.abs(det) < 1e-14) return;
    const ab = u*u + v*v, ac = w*w + z*z;
    const dx = (ab * z - ac * v) / det, dy = (ac * u - ab * w) / det;
    faces.push({ ids: det > 0 ? [a, b, c] : [b, a, c], x: x + dx, y: y + dy, r2: dx*dx + dy*dy });
  }
  add(n, n + 1, n + 2);
  points.forEach(([x, y], i) => {
    const edges = new Map();
    for (let k = faces.length - 1; k >= 0; k--) {
      const f = faces[k], dx = x - f.x, dy = y - f.y;
      if (dx*dx + dy*dy > f.r2 + 1e-12) continue;
      for (let j = 0; j < 3; j++) {
        const a = f.ids[j], b = f.ids[(j + 1) % 3];
        const key = Math.min(a, b) * verts.length + Math.max(a, b);
        if (!edges.delete(key)) edges.set(key, [a, b]);
      }
      faces[k] = faces[faces.length - 1];
      faces.pop();
    }
    for (const [a, b] of edges.values()) add(a, b, i);
  });
  return faces.map(f => f.ids).filter(ids => ids.every(i => i < n));
}

function bkRelax(points, neighbors, passes) {
  for (let k = 0; k < passes; k++) {
    neighbors.forEach((adj, i) => {
      let x = 0, y = 0;
      for (const j of adj) { x += points[j][0]; y += points[j][1]; }
      points[i] = [x / adj.size, y / adj.size];
    });
  }
}

/* Build connectivity just once. Keep a clear band around each rim so its
   consecutive nodes share a Delaunay edge. Relax only the interior nodes. */
function bkTopology(step) {
  // Use an intermediate shape so the same triangles fit the entire morph.
  const rims = bkRims(0.35);
  const counts = rims.map(r => Math.round(r[r.length - 1].length / step));
  const loops = rims.map((r, i) => bkRimNodes(r, counts[i]));
  const boundary = loops.flat(), points = [...boundary];
  const inside = (x, y) => {
    let solid = false;
    for (const loop of loops) {
      let a = loop[loop.length - 1];
      for (const b of loop) {
        if ((a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])) {
          solid = !solid;
        }
        a = b;
      }
    }
    return solid;
  };
  const pitch = step * Math.sqrt(3) / 2;
  for (let row = -Math.ceil(1 / pitch); row * pitch < 1; row++) {
    const y = (row + 0.5) * pitch;
    for (let x = (Math.floor(-1 / step) + (row & 1) / 2) * step; x < 1; x += step) {
      if (inside(x, y) && boundary.every(([u, v]) => (x-u)**2 + (y-v)**2 > (step * 0.57)**2)) points.push([x, y]);
    }
  }
  function connect() {
    const faces = bkDelaunay(points).filter(([a, b, c]) =>
      inside((points[a][0] + points[b][0] + points[c][0]) / 3,
             (points[a][1] + points[b][1] + points[c][1]) / 3));
    const neighbors = new Map();
    for (const ids of faces) for (const i of ids) {
      if (i < boundary.length) continue;
      if (!neighbors.has(i)) neighbors.set(i, new Set());
      for (const j of ids) if (j !== i) neighbors.get(i).add(j);
    }
    return { faces, neighbors };
  }
  bkRelax(points, connect().neighbors, 6);
  const { faces, neighbors } = connect();
  // Stroke shared edges just once, even where two triangles meet.
  const edges = new Map();
  for (const ids of faces) {
    for (let i = 0; i < 3; i++) {
      const a = ids[i], b = ids[(i + 1) % 3];
      edges.set(Math.min(a, b) * points.length + Math.max(a, b), [a, b]);
    }
  }
  return { step, counts, interior: points.slice(boundary.length), faces, neighbors, edges: [...edges.values()] };
}

// Penalize long edges relative to area. The steepest penalty goes to the
// least equilateral elements. Only interior vertices are free to move.
function bkImprove(points, faces, fixed) {
  const gx = new Float64Array(points.length), gy = new Float64Array(points.length);
  const weights = new Float64Array(points.length);
  for (let pass = 0; pass < 16; pass++) {
    gx.fill(0); gy.fill(0); weights.fill(0);
    for (const ids of faces) {
      const [a, b, c] = ids;
      const u = points[b][0] - points[a][0], v = points[b][1] - points[a][1];
      const w = points[c][0] - points[a][0], z = points[c][1] - points[a][1];
      const area = u * z - v * w;
      const aspect = (u*u + v*v + w*w + z*z + (u-w)**2 + (v-z)**2) / area;
      const weight = aspect**8 / area;
      for (let i = 0; i < 3; i++) {
        const id = ids[i];
        if (id < fixed) continue;
        const p = points[id], q = points[ids[(i+1)%3]], r = points[ids[(i+2)%3]];
        const dx = 2 * (2*p[0] - q[0] - r[0]) - aspect * (q[1] - r[1]);
        const dy = 2 * (2*p[1] - q[1] - r[1]) - aspect * (r[0] - q[0]);
        gx[id] += weight * dx;
        gy[id] += weight * dy;
        weights[id] += weight * (4 + 8 * (dx*dx + dy*dy) / (aspect * area));
      }
    }
    for (let i = fixed; i < points.length; i++) {
      points[i][0] -= 0.75 * gx[i] / weights[i];
      points[i][1] -= 0.75 * gy[i] / weights[i];
    }
  }
}

let bkConnectivity;
function bkMeshGeometry(opt, step = BK_ELEMENT) {
  if (bkConnectivity?.step !== step) bkConnectivity = bkTopology(step);
  const { counts, interior, faces, neighbors, edges } = bkConnectivity;
  const points = [];
  const walls = bkRims(opt).map((rim, i) => {
    // The two rows share a staggered middle ring. Each front vertex is
    // also the very same point used by the adjacent face triangles.
    const front = [], mid = [], back = [];
    const [dx, dy] = BK_DEPTH;
    bkRimNodes(rim, counts[i] * 2).forEach((p, j) => {
      if (j % 2 === 0) {
        front.push(p);
        back.push([p[0] + dx, p[1] + dy]);
      } else {
        mid.push([p[0] + dx / 2, p[1] + dy / 2]);
      }
    });
    points.push(...front);
    return { front, mid, back };
  });
  const fixed = points.length;
  points.push(...interior);
  bkRelax(points, neighbors, 16);
  bkImprove(points, faces, fixed);
  return { points, edges, walls };
}

let bkMeshCache;
function bkMeshPaths(opt, step) {
  if (bkMeshCache?.opt === opt && bkMeshCache.step === step) return bkMeshCache;
  const { points, edges, walls } = bkMeshGeometry(opt, step);
  const face = new Path2D(), sides = new Path2D(), s = BK_MESH_SCALE;
  for (const [i, j] of edges) {
    const a = points[i], b = points[j];
    face.moveTo(a[0] * s, a[1] * s);
    face.lineTo(b[0] * s, b[1] * s);
  }
  for (const { front, mid, back } of walls) {
    sides.moveTo(mid[0][0] * s, mid[0][1] * s);
    for (let i = 1; i < mid.length; i++) sides.lineTo(mid[i][0] * s, mid[i][1] * s);
    sides.closePath();
    for (const row of [front, back]) {
      sides.moveTo(row[0][0] * s, row[0][1] * s);
      for (let i = 0; i < row.length; i++) {
        const next = row[(i + 1) % row.length];
        sides.lineTo(mid[i][0] * s, mid[i][1] * s);
        sides.lineTo(next[0] * s, next[1] * s);
      }
      sides.closePath();
    }
  }
  bkMeshCache = { opt, step, face, sides };
  return bkMeshCache;
}

/** Clip the entire mesh to the same reveal or comparison as the field. */
export function bracketMesh(ctx, V, opt = 0, {
  style = MESH_ON_FIELD, step = BK_ELEMENT, alpha = 1, clipTo = null,
} = {}) {
  const mesh = bkMeshPaths(opt, step);
  ctx.save();
  if (clipTo) { ctx.beginPath(); ctx.rect(...clipTo); ctx.clip(); }
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const s = BK_MESH_SCALE;
  ctx.lineWidth = V.px(0.85) * s;
  ctx.save();
  bracketPath(ctx, opt);
  ctx.rect(-2, -2, 4, 4);
  ctx.clip('evenodd');
  ctx.translate(...BK_DEPTH);
  bracketPath(ctx, opt); ctx.clip('evenodd');
  ctx.translate(-BK_DEPTH[0], -BK_DEPTH[1]);
  ctx.scale(1 / s, 1 / s);
  ctx.stroke(mesh.sides);
  ctx.restore();

  // Keep straight element chords inside the true curved silhouette.
  bracketPath(ctx, opt); ctx.clip('evenodd');
  ctx.scale(1 / s, 1 / s);
  ctx.stroke(mesh.face);
  ctx.restore();
}

/* ----------------------------------------------------------- samples ----- */
/* rejection sampling against a rasterised mask, so every point sits in real
   material and never on an opening or an edge */
const BK_SAMPLES = {};
export function bracketSamples(n = 90, opt = 0) {
  const key = `${n}:${Math.round(opt * 4)}`;
  if (BK_SAMPLES[key]) return BK_SAMPLES[key];
  const W = 220, H = Math.round(W * (BK_EXT.y1 - BK_EXT.y0) / (BK_EXT.x1 - BK_EXT.x0));
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sx = W / (BK_EXT.x1 - BK_EXT.x0), sy = H / (BK_EXT.y1 - BK_EXT.y0);
  g.setTransform(sx, 0, 0, sy, -BK_EXT.x0 * sx, -BK_EXT.y0 * sy);
  bracketPath(g, Math.round(opt * 4) / 4);
  g.fillStyle = '#fff'; g.fill('evenodd');
  const d = g.getImageData(0, 0, W, H).data;
  const solid = (x, y) => {
    const i = Math.round((x - BK_EXT.x0) * sx), j = Math.round((y - BK_EXT.y0) * sy);
    if (i < 3 || j < 3 || i > W - 4 || j > H - 4) return false;
    for (const [oi, oj] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]])
      if (d[((j + oj) * W + (i + oi)) * 4 + 3] < 200) return false;
    return true;
  };
  const R = rng(9137), out = [];
  for (let g2 = 0; g2 < 9000 && out.length < n; g2++) {
    const x = BK_EXT.x0 + R() * (BK_EXT.x1 - BK_EXT.x0);
    const y = BK_EXT.y0 + R() * (BK_EXT.y1 - BK_EXT.y0);
    if (!solid(x, y)) continue;
    let near = false;
    for (const p of out) if (Math.hypot(p.x - x, p.y - y) < 0.085) { near = true; break; }
    if (near) continue;
    out.push({ x, y, d: Math.hypot(x - HUB.x, y - HUB.y) });
  }
  out.sort((a, b) => a.d - b.d);
  BK_SAMPLES[key] = out;
  return out;
}

/* ------------------------------------------------------------- chrome ---- */
/** restrained construction geometry: interface axes and the reference circle */
export function bracketConstruction(ctx, V, k = 1, T = null) {
  const ink = T ? withAlpha(T.text3, 0.5) : 'rgba(60,96,140,.45)';
  ctx.save();
  ctx.lineWidth = V.px(1.2);
  ctx.strokeStyle = ink;
  ctx.setLineDash([V.px(6), V.px(8)]);
  const R = Math.hypot(BOSS[0].x - BK_CEN.x, BOSS[0].y - BK_CEN.y) * 1.16;
  ctx.globalAlpha = k;
  ctx.beginPath(); ctx.arc(BK_CEN.x, BK_CEN.y, R, 0, Math.PI * 2 * k); ctx.stroke();
  for (const b of BOSS) {
    const u = bkNorm([b.x - BK_CEN.x, b.y - BK_CEN.y]);
    ctx.beginPath();
    ctx.moveTo(BK_CEN.x, BK_CEN.y);
    ctx.lineTo(b.x + u[0] * b.r * 1.55 * k, b.y + u[1] * b.r * 1.55 * k);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** the interfaces themselves, marked as controlled features */
export function bracketMarks(ctx, V, k = 1, T = null) {
  const acc = T ? T.accent : '#1464CD';
  const s = V.px(4.5);
  ctx.save();
  [...BOSS.map(b => [b.x, b.y]), [HUB.x, HUB.y]].forEach((p, i) => {
    const a = clamp(k * 5 - i, 0, 1);
    if (a <= 0) return;
    ctx.globalAlpha = a;
    ctx.strokeStyle = acc; ctx.lineWidth = V.px(1.6);
    ctx.strokeRect(p[0] - s, p[1] - s, s * 2, s * 2);
    ctx.beginPath();
    ctx.moveTo(p[0] - s * 2.1, p[1]); ctx.lineTo(p[0] + s * 2.1, p[1]);
    ctx.moveTo(p[0], p[1] - s * 2.1); ctx.lineTo(p[0], p[1] + s * 2.1);
    ctx.lineWidth = V.px(1); ctx.stroke();
  });
  ctx.globalAlpha = 1;
  ctx.restore();
}

/** applied load at the upper interface, reactions at the two lower ones */
export function bracketLoads(ctx, V, alpha = 1) {
  const arrow = (x, y, dx, dy, col) => {
    const u = bkNorm([dx, dy]), L = 0.30;
    ctx.strokeStyle = col; ctx.lineWidth = V.px(2.2); ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - u[0] * L, y - u[1] * L); ctx.lineTo(x, y); ctx.stroke();
    const p = [-u[1], u[0]], hh = 0.055;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - u[0] * hh * 2 + p[0] * hh, y - u[1] * hh * 2 + p[1] * hh);
    ctx.lineTo(x - u[0] * hh * 2 - p[0] * hh, y - u[1] * hh * 2 - p[1] * hh);
    ctx.closePath();
    ctx.fillStyle = col; ctx.fill();
  };
  ctx.save();
  ctx.globalAlpha = alpha;
  arrow(BOSS[0].x, BOSS[0].y - BOSS[0].r * 0.2, 0.12, 1, 'rgba(240,150,80,.95)');
  const g = 'rgba(47,190,139,.85)';
  [BOSS[1], BOSS[2]].forEach(b => {
    ctx.strokeStyle = g; ctx.lineWidth = V.px(2);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(b.x + i * 0.075, b.y + b.r * 0.98);
      ctx.lineTo(b.x + i * 0.075 - 0.05, b.y + b.r * 0.98 + 0.09);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(b.x - 0.13, b.y + b.r * 0.98); ctx.lineTo(b.x + 0.13, b.y + b.r * 0.98);
    ctx.stroke();
  });
  ctx.restore();
}


/**
 * Six points on the outer boundary — one per system in the ring — so a trace
 * coming in from any direction lands on real material instead of stopping in
 * mid-air. Ordered from the upper interface, clockwise.
 */
export function bracketAnchors(opt = 0) {
  const waist = 0.078 + 0.048 * opt;
  const out = [];
  for (let i = 0; i < 3; i++) {
    const A = BOSS[i], B = BOSS[(i + 1) % 3];
    const uA = bkNorm([A.x - BK_CEN.x, A.y - BK_CEN.y]);
    out.push([A.x + uA[0] * A.r, A.y + uA[1] * A.r]);
    const d = bkNorm([B.x - A.x, B.y - A.y]);
    let n = [d[1], -d[0]];
    if (n[0] * ((A.x + B.x) / 2 - BK_CEN.x) + n[1] * ((A.y + B.y) / 2 - BK_CEN.y) < 0)
      n = [-n[0], -n[1]];
    const mx = (A.x + B.x) / 2 + n[0] * ((A.r + B.r) / 2 - waist * 0.75);
    const my = (A.y + B.y) / 2 + n[1] * ((A.r + B.r) / 2 - waist * 0.75);
    out.push([mx, my]);
  }
  return out;
}
