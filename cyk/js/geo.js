// Geometria: pola odległości 2D, obrysy i bryły. Jednostką jest milimetr.
import { BufferGeometry, BufferAttribute, ShapeUtils, Vector2, Vector3, Matrix3 } from './three.module.min.js';

export const TAU = Math.PI * 2;
const { hypot, min, max, abs, cos, sin, atan2, sqrt } = Math;

// --- kształty: wartość ujemna to środek ---
export const circ = (x, y, r) => (px, py) => hypot(px - x, py - y) - r;
export const cap = (ax, ay, bx, by, ra, rb = ra) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  return (px, py) => {
    let t = ((px - ax) * dx + (py - ay) * dy) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return hypot(px - ax - dx * t, py - ay - dy * t) - ra - (rb - ra) * t;
  };
};
export const box = (x, y, w, h, r = 0, a = 0) => {
  const c = cos(a), s = sin(a);
  return (px, py) => {
    const X = px - x, Y = py - y, u = abs(X * c + Y * s) - w / 2 + r, v = abs(Y * c - X * s) - h / 2 + r;
    return hypot(max(u, 0), max(v, 0)) + min(max(u, v), 0) - r;
  };
};
export const arc = (R, w, a0, a1, cx = 0, cy = 0) => (px, py) => {
  const x = px - cx, y = py - cy, m = (a0 + a1) / 2, h = (a1 - a0) / 2;
  let d = atan2(y, x) - m; d = atan2(sin(d), cos(d));
  if (abs(d) <= h) return abs(hypot(x, y) - R) - w;
  const e = d > 0 ? a1 : a0;
  return hypot(x - R * cos(e), y - R * sin(e)) - w;
};
const rmin = (a, b, k) => max(k, min(a, b)) - hypot(max(k - a, 0), max(k - b, 0));
const rmax = (a, b, k) => min(-k, max(a, b)) + hypot(max(k + a, 0), max(k + b, 0));
export const uni = (...f) => (x, y) => { let d = 1e9; for (const g of f) d = min(d, g(x, y)); return d; };
export const sub = (a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = max(d, -g(x, y)); return d; };
export const runi = (k, a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = rmin(d, g(x, y), k); return d; };
export const rsub = (k, a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = rmax(d, -g(x, y), k); return d; };
export const rint = (k, a, ...f) => (x, y) => { let d = a(x, y); for (const g of f) d = rmax(d, g(x, y), k); return d; };

// --- obrys pola: maszerujące kwadraty, wnętrze zawsze po lewej ---
export function trace(f, x0, y0, x1, y1, h = .12, tol = .005) {
  const nx = Math.ceil((x1 - x0) / h), ny = Math.ceil((y1 - y0) / h), W = nx + 1;
  const v = new Float32Array(W * (ny + 1));
  for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) v[k] = f(x0 + i * h, y0 + j * h) || 1e-6;
  const next = new Map();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * W + i;
    const c = (v[k] < 0) | (v[k + 1] < 0) << 1 | (v[k + W + 1] < 0) << 2 | (v[k + W] < 0) << 3;
    if (!c || c === 15) continue;
    const B = 2 * k, T = 2 * (k + W), L = 2 * k + 1, R = 2 * k + 3;
    switch (c) {
      case 1: next.set(B, L); break; case 2: next.set(R, B); break; case 4: next.set(T, R); break; case 8: next.set(L, T); break;
      case 3: next.set(R, L); break; case 6: next.set(T, B); break; case 12: next.set(L, R); break; case 9: next.set(B, T); break;
      case 5: next.set(B, L); next.set(T, R); break; case 10: next.set(R, B); next.set(L, T); break;
      case 7: next.set(T, L); break; case 11: next.set(R, T); break; case 13: next.set(B, R); break; case 14: next.set(L, B); break;
    }
  }
  const pt = e => {
    const k = e >> 1, i = k % W, j = (k - i) / W, p = v[k];
    if (e & 1) { const q = v[k + W]; return [x0 + i * h, y0 + (j + p / (p - q)) * h]; }
    const q = v[k + 1]; return [x0 + (i + p / (p - q)) * h, y0 + j * h];
  };
  const loops = [];
  while (next.size) {
    const s = next.keys().next().value, l = []; let e = s;
    do { l.push(pt(e)); const n = next.get(e); next.delete(e); e = n; } while (e !== undefined && e !== s);
    if (l.length > 5) loops.push(simplify(l, tol));
  }
  return loops;
}
function simplify(l, tol) {
  let far = 0, m = 0;
  l.forEach((p, i) => { const d = hypot(p[0] - l[0][0], p[1] - l[0][1]); if (d > m) { m = d; far = i; } });
  const keep = new Uint8Array(l.length); keep[0] = keep[far] = 1;
  const n = l.length, st = [[0, far], [far, n]];
  while (st.length) {
    const [a, b] = st.pop(), A = l[a], B = l[b % n], dx = B[0] - A[0], dy = B[1] - A[1], q = hypot(dx, dy) || 1e-9;
    let w = 0, wi = -1;
    for (let i = a + 1; i < b; i++) { const d = abs((l[i][0] - A[0]) * dy - (l[i][1] - A[1]) * dx) / q; if (d > w) { w = d; wi = i; } }
    if (w > tol) { keep[wi] = 1; st.push([a, wi], [wi, b]); }
  }
  return l.filter((p, i) => keep[i]);
}
export const area = l => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j][0] * l[i][1] - l[i][0] * l[j][1]; return s / 2; };
const inside = (p, l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > p[1] !== l[j][1] > p[1] && p[0] < (l[j][0] - l[i][0]) * (p[1] - l[i][1]) / (l[j][1] - l[i][1]) + l[i][0]) c = !c; return c; };
export const ring = (r, n = 64, x = 0, y = 0, cw = false) => Array.from({ length: n }, (_, i) => { const a = (cw ? -i : i) / n * TAU; return [x + r * cos(a), y + r * sin(a)]; });
export const flip = l => l.slice().reverse();

// --- surowa siatka ---
export const G = () => ({ p: [], n: [], u: [], i: [] });
const quad = (g, a, b, c, d, na, nb, nc, nd, ua, ub, uc, ud) => {
  const k = g.p.length / 3;
  g.p.push(...a, ...b, ...c, ...d); g.n.push(...na, ...nb, ...nc, ...nd); g.u.push(...ua, ...ub, ...uc, ...ud);
  g.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
};

// --- płytka z obrysu, z fazą na krawędzi ---
export function slab(loops, z0, z1, { b = 0, b0 = b, cr = .6, k = 1, ox = 0, oy = 0 } = {}) {
  const caps = G(), side = G(), edge = G(), S = Math.SQRT1_2, cc = cos(cr);
  const out = loops.map(l => {
    const n = l.length, e = [], n0 = [], n1 = [], m = [];
    for (let i = 0; i < n; i++) { const a = l[i], c = l[(i + 1) % n], dx = c[0] - a[0], dy = c[1] - a[1], q = hypot(dx, dy) || 1e-9; e.push([dy / q, -dx / q]); }
    for (let i = 0; i < n; i++) {
      const p = e[(i + n - 1) % n], q = e[i], dot = p[0] * q[0] + p[1] * q[1];
      let ax = p[0] + q[0], ay = p[1] + q[1]; const s = hypot(ax, ay) || 1; ax /= s; ay /= s;
      const w = 1 / max(.45, ax * q[0] + ay * q[1]);
      m.push([ax * w, ay * w]);
      if (dot > cc) { n0[i] = [ax, ay]; n1[(i + n - 1) % n] = [ax, ay]; } else { n0[i] = q; n1[(i + n - 1) % n] = p; }
    }
    const at = (i, d) => [l[i][0] - m[i][0] * d, l[i][1] - m[i][1] * d];
    let len = 0; const run = [0]; for (let i = 0; i < n; i++) { const a = l[i], c = l[(i + 1) % n]; run.push(len += hypot(c[0] - a[0], c[1] - a[1])); }
    const band = (za, ia, zb, ib, nz) => {
      const c = nz ? S : 1;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, A = at(i, ia), B = at(j, ia), C = at(j, ib), D = at(i, ib);
        const p = [n0[i][0] * c, n0[i][1] * c, nz], q = [n1[i][0] * c, n1[i][1] * c, nz];
        quad(nz ? edge : side, [...A, za], [...B, za], [...C, zb], [...D, zb], p, q, q, p, [run[i], za], [run[i + 1], za], [run[i + 1], zb], [run[i], zb]);
      }
    };
    band(z0 + b0, 0, z1 - b, 0, 0);
    if (b) band(z1 - b, 0, z1, b, S);
    if (b0) band(z0, b0, z0 + b0, 0, -S);
    return { l, n, at, a: area(l) };
  });
  const holes = out.filter(o => o.a < 0);
  for (const o of out) if (o.a > 0) {
    const mine = holes.filter(h => inside(h.l[0], o.l));
    const V = (q, d) => Array.from({ length: q.n }, (_, i) => new Vector2(...q.at(i, d)));
    const faces = ShapeUtils.triangulateShape(V(o, b), mine.map(h => V(h, b)));
    for (const [z, d, s] of [[z1, b, 1], [z0, b0, -1]]) {
      const base = caps.p.length / 3;
      for (const q of [o, ...mine]) for (let i = 0; i < q.n; i++) { const [x, y] = q.at(i, d); caps.p.push(x, y, z); caps.n.push(0, 0, s); caps.u.push((x + ox) * k, (y + oy) * k); }
      for (const [x, y, w] of faces) s > 0 ? caps.i.push(base + x, base + y, base + w) : caps.i.push(base + x, base + w, base + y);
    }
  }
  return { caps, side, edge };
}

// --- bryła obrotowa wokół osi z; profil [promień, z], materiał po lewej ---
export function lathe(prof, seg = 64, { cr = .5, closed = false } = {}) {
  const g = G(), P = closed ? [...prof, prof[0]] : prof, m = P.length - 1, e = [], cc = cos(cr);
  for (let i = 0; i < m; i++) { const dr = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], q = hypot(dr, dz) || 1e-9; e.push([dz / q, -dr / q]); }
  const nrm = (i, j) => { // normalna odcinka i na końcu wspólnym z odcinkiem j
    if (closed) j = (j + m) % m;
    if (j < 0 || j >= m) return e[i];
    const d = e[i][0] * e[j][0] + e[i][1] * e[j][1]; if (d < cc) return e[i];
    const a = e[i][0] + e[j][0], b = e[i][1] + e[j][1], s = hypot(a, b) || 1; return [a / s, b / s];
  };
  let v = 0;
  for (let i = 0; i < m; i++) {
    const [ra, za] = P[i], [rb, zb] = P[i + 1], na = nrm(i, i - 1), nb = nrm(i, i + 1), w = v + hypot(rb - ra, zb - za), k = g.p.length / 3;
    for (let s = 0; s <= seg; s++) {
      const t = s / seg * TAU, c = cos(t), q = sin(t);
      g.p.push(ra * c, ra * q, za, rb * c, rb * q, zb);
      g.n.push(na[0] * c, na[0] * q, na[1], nb[0] * c, nb[0] * q, nb[1]);
      g.u.push(s / seg, v, s / seg, w);
      if (s < seg) { const o = k + s * 2; g.i.push(o, o + 2, o + 3, o, o + 3, o + 1); }
    }
    v = w;
  }
  return g;
}

// --- wstęga zwinięta w spiralę; atrybut s: 0 w środku, 1 na zewnątrz ---
export function coil(rf, turns, th, h, seg = 40, a0 = 0) {
  const g = G(), n = Math.round(turns * seg), s = []; g.s = [];
  const pt = i => { const t = i / n, a = a0 + t * turns * TAU, r = rf(t); return [r * cos(a), r * sin(a), cos(a), sin(a), t]; };
  const put = (p, d, z, nx, ny, nz) => { g.p.push(p[0] + p[2] * d, p[1] + p[3] * d, z); g.n.push(nx, ny, nz); g.u.push(p[4] * turns, z); g.s.push(p[4]); };
  const t = th / 2, H = h / 2;
  for (const [d0, zA, d1, zB, m] of [[t, -H, t, H, 1], [t, H, -t, H, 2], [-t, H, -t, -H, -1], [-t, -H, t, -H, -2]]) {
    const k = g.p.length / 3;
    for (let i = 0; i <= n; i++) {
      const p = pt(i), nx = abs(m) === 1 ? p[2] * m : 0, ny = abs(m) === 1 ? p[3] * m : 0, nz = abs(m) === 2 ? m / 2 : 0;
      put(p, d0, zA, nx, ny, nz); put(p, d1, zB, nx, ny, nz);
      if (i < n) { const o = k + i * 2; g.i.push(o, o + 2, o + 3, o, o + 3, o + 1); }
    }
  }
  return g;
}

// --- koła zębate ---
export function teeth(n, r, h, off = 0, fine = true) {
  const l = [], s = TAU / n, P = fine ? [[-.29, 1], [-.23, .5], [-.12, .1], [0, 0], [.12, .1], [.23, .5], [.29, 1]] : [[-.29, 1], [-.14, .1], [.14, .1], [.29, 1]];
  for (let i = 0; i < n; i++) for (const [a, d] of P) { const t = (i + off + a) * s, q = r - h * d; l.push([q * cos(t), q * sin(t)]); }
  return l;
}
export function windows(n, r1, r2, w, k = .35, h = .1, off = 0) {
  const s = TAU / n;
  const f = (x, y) => {
    const r = hypot(x, y); let a = atan2(y, x) - off; a = ((a % s) + s) % s - s / 2;
    return rmax(rmax(r - r2, r1 - r, k), w / 2 - r * sin(max(0, s / 2 - abs(a))), k);
  };
  return trace(f, -r2 - .3, -r2 - .3, r2 + .3, r2 + .3, h, .006).filter(l => area(l) > 0).map(flip);
}

// --- składanie siatek w jedną geometrię ---
const v3 = new Vector3(), m3 = new Matrix3();
export function toGeometry(list) {
  let np = 0, ni = 0; for (const [g] of list) { np += g.p.length / 3; ni += g.i.length; }
  const p = new Float32Array(np * 3), n = new Float32Array(np * 3), u = new Float32Array(np * 2), ix = np > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  const s = list.some(([g]) => g.s) ? new Float32Array(np) : null;
  let o = 0, q = 0;
  for (const [g, m] of list) {
    const c = g.p.length / 3, neg = m && m.determinant() < 0;
    if (m) {
      m3.getNormalMatrix(m);
      for (let i = 0; i < c; i++) {
        v3.fromArray(g.p, i * 3).applyMatrix4(m).toArray(p, (o + i) * 3);
        v3.fromArray(g.n, i * 3).applyMatrix3(m3).normalize().toArray(n, (o + i) * 3);
      }
    } else { p.set(g.p, o * 3); n.set(g.n, o * 3); }
    u.set(g.u, o * 2); if (s && g.s) s.set(g.s, o);
    for (let i = 0; i < g.i.length; i += 3) { ix[q++] = g.i[i] + o; ix[q++] = g.i[i + (neg ? 2 : 1)] + o; ix[q++] = g.i[i + (neg ? 1 : 2)] + o; }
    o += c;
  }
  const b = new BufferGeometry();
  b.setAttribute('position', new BufferAttribute(p, 3)); b.setAttribute('normal', new BufferAttribute(n, 3)); b.setAttribute('uv', new BufferAttribute(u, 2));
  if (s) b.setAttribute('aS', new BufferAttribute(s, 1));
  b.setIndex(new BufferAttribute(ix, 1));
  return b;
}
