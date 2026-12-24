// Zegarek: każda część to osobna bryła z własnym miejscem w mechanizmie.
// Układ: milimetry, +z patrzy w stronę tarczy, -z w stronę dekla.
import * as T from './three.module.min.js';
import { TAU, area, circ, cap, box, arc, uni, sub, runi, rsub, rint, trace, slab, lathe, coil, teeth, windows, ring, flip, toGeometry } from './geo.js';
import { glowTexture, dialTexture, labelTexture, DIAL_R } from './mats.js';

const { cos, sin, PI, hypot, atan2, sqrt } = Math;
const mv = (x, y, z = 0) => new T.Matrix4().makeTranslation(x, y, z);
const rz = (a, x = 0, y = 0, z = 0) => new T.Matrix4().makeRotationZ(a).setPosition(x, y, z);
const Q = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
const FLIP = Q(PI, 0, 0), ALONG_X = Q(0, PI / 2, 0);

// osie kół
export const P = { C: [0, 0], B: [5.2, 6.97], T: [-4.94, -5.38], F: [0, -8.6], E: [5.17, -10.48], A: [7.63, -8.55], L: [10.36, -6.41], W: [12.4, 3.0] };
const LEVER = atan2(P.L[1] - P.E[1], P.L[0] - P.E[0]);

export function* buildWatch(M, hi) {
  const H = hi ? .11 : .17, SEG = hi ? 96 : 56, tex = hi ? 2048 : 1024;
  const parts = [], proto = new Map();
  const D = (f, r = 18.6, h = H, tol) => trace(f, -r, -r, r, r, h, tol);

  // --- dodawanie części ---
  const def = (name, info, o, build) => {
    let g = o.key && proto.get(o.key);
    if (!g) {
      const m = new Map(), K = (mat, geo, mx) => { if (!geo.p.length) return; if (!m.has(mat)) m.set(mat, []); m.get(mat).push([geo, mx]); };
      const extra = []; build(K, x => extra.push(x));
      const list = [...m].map(([mat, l]) => new T.Mesh(toGeometry(l), mat)), bb = new T.Box3();
      for (const x of list) { x.geometry.computeBoundingBox(); bb.union(x.geometry.boundingBox); }
      const c = bb.getCenter(new T.Vector3()); if (o.pivot) { c.x = o.pivot[0]; c.y = o.pivot[1]; } if (o.key) c.set(0, 0, 0);
      for (const x of list) x.geometry.translate(-c.x, -c.y, -c.z);
      bb.translate(c.clone().negate());
      g = { list, c, bb, extra }; if (o.key) proto.set(o.key, g);
    }
    const obj = new T.Group(), spin = new T.Group(); obj.add(spin);
    for (const x of g.list) { const k = new T.Mesh(x.geometry, x.material); k.castShadow = k.receiveShadow = !x.material.transparent; spin.add(k); }
    for (const x of g.extra) { x.position.sub(g.c); spin.add(x); }
    const home = o.at ? new T.Vector3(...o.at) : g.c.clone();
    const p = { name, info, obj, spin, home, quat: o.q || new T.Quaternion(), ex: new T.Vector3(...(Array.isArray(o.ex) ? o.ex : [0, 0, o.ex || 0])), lay: o.lay || 'f', bb: g.bb, tag: o.tag, run: o.run, group: o.group || 0 };
    parts.push(p); return p;
  };
  const S = (K, loops, z0, z1, o, cm, sm, em = sm, mx) => { const s = slab(loops, z0, z1, o); K(cm, s.caps, mx); K(sm, s.side, mx); if (s.edge) K(em, s.edge, mx); };

  // --- wspólne elementy ---
  const screw = (r, h, rt, l) => K => {
    const w = r * .3;
    K(M.blue, lathe([[rt, -.02], [r - .06, -.02], [r, .05], [r, h * .5], [0, h * .5]], hi ? 32 : 20));
    const s = slab(trace(sub(circ(0, 0, r), box(0, 0, 4 * r, w)), -r - .1, -r - .1, r + .1, r + .1, r / 14, .003), h * .4, h, { b: r * .1, b0: 0 });
    K(M.blue, s.caps); K(M.blue, s.side); s.edge && K(M.blue, s.edge);
    const pr = [[0, -l], [rt * .7, -l]], n = Math.max(4, Math.round(l / .28)); for (let i = 0; i < n; i++) { const z = -l + (i + .2) / n * l; pr.push([rt, z], [rt * .8, z + l / n * .5]); } pr.push([rt * .8, 0]);
    K(M.steelSoft, lathe(pr, hi ? 20 : 12, { cr: 1.2 }));
  };
  const jewel = (r, gold) => K => {
    K(M.ruby, lathe([[.13, -.22], [r, -.22], [r, .2], [r - .06, .24], [r * .62, .24], [r * .3, .06], [.13, .04]], 72, { closed: true }));
    if (gold) K(M.gold, lathe([[r, -.3], [r + .42, -.3], [r + .42, .22], [r + .3, .34], [r + .12, .34], [r, .2]], 72, { closed: true }));
  };
  const wheel = (K, [x, y], z, t, n, r, h, sp, hub, rim, w, steel) => {
    const s = slab([teeth(n, r, h, 0, hi), ...windows(sp, hub, rim, w, .3, hi ? .08 : .14)], z - t / 2, z + t / 2, { b: .045, k: .5 / r, ox: r, oy: r }), m = mv(x, y);
    K(steel ? M.steelSun : M.goldSun, s.caps, m); K(steel ? M.steel : M.gold, s.side, m); s.edge && K(steel ? M.steel : M.gold, s.edge, m);
    K(steel ? M.steel : M.gold, lathe([[0, z - t * 1.1], [hub * .55, z - t * 1.1], [hub * .55, z + t * 1.1], [0, z + t * 1.1]], 28), m);
  };
  const pinion = (K, [x, y], z0, z1, n, r) => { const s = slab([teeth(n, r, r * .42, 0, hi)], z0, z1, { b: .05 }), m = mv(x, y); K(M.steelSoft, s.caps, m); K(M.steel, s.side, m); s.edge && K(M.steel, s.edge, m); };
  const arbor = (K, [x, y], z0, z1, r) => K(M.steel, lathe([[0, z0], [.11, z0], [.11, z0 + .45], [r, z0 + .55], [r, z1 - .55], [.11, z1 - .45], [.11, z1], [0, z1]], 16), mv(x, y));
  const flat = (g, R) => { for (let i = 0, j = 0; i < g.p.length; i += 3) { g.u[j++] = g.p[i] / R * .5 + .5; g.u[j++] = g.p[i + 1] / R * .5 + .5; } return g; };
  const oring = (r, t, z) => lathe(ring(t, 12, r, z), SEG, { closed: true, cr: 1.2 });

  // =============== KOPERTA ===============
  def('Szkło szafirowe', 'Klucze go nie zarysują. Beton owszem.', { ex: 52, tag: 'szklo', group: 0 }, (K, X) => {
    const p = [[17.35, 3.7]]; p.push([17.35, 4.75]); for (let i = 0; i <= 10; i++) { const r = 17.1 * (1 - i / 10); p.push([r, 5.0 + .95 * (1 - (r / 17.1) ** 2)]); }
    const over = m => { const g = new T.CircleGeometry(17, 64), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 6 - .95 * (hypot(a.getX(i), a.getY(i)) / 17) ** 2); const q = new T.Mesh(g, m); q.visible = false; return q; };
    X(over(M.fog)); X(over(M.scratch));
    K(M.glass, lathe(p, SEG, { cr: .6 })); K(M.rim, lathe([[16.85, 3.7], [17.35, 3.7], [17.35, 4.75], [17.1, 5], [16.85, 5]], SEG));
  });
  def('Uszczelka szkła', 'Po dziesięciu latach twardnieje i puszcza wodę.', { ex: 46.5 }, K => K(M.rubber, oring(17.6, .2, 3.6)));
  def('Luneta', 'Trzyma szkło. Polerujemy ją osobno.', { ex: 41 }, K => {
    K(M.steel, lathe([[18.15, 1.8], [18.7, 1.8], [18.7, 3], [21.0, 3], [21.05, 3.3], [20.3, 4.35], [20.05, 4.5]], SEG)); K(M.steelSun, flat(lathe([[20.05, 4.5], [17.95, 4.72]], SEG * 2), 21));
    K(M.steel, lathe([[17.95, 4.72], [17.6, 4.45], [17.6, 3.6], [18.15, 1.8]], SEG));
  });
  def('Koperta', 'Myjemy ją w ultradźwiękach. Polerujemy tylko, jeśli poprosisz.', { ex: 29, group: 0 }, K => {
    const lugs = [1, -1].flatMap(a => [1, -1].map(b => cap(a * 10.4, b * 14.5, a * 11.3, b * 24.6, 3, 1.55)));
    const f = sub(rsub(.9, runi(2.2, circ(0, 0, 21.3), ...lugs), box(0, 24.6, 18, 9, .5), box(0, -24.6, 18, 9, .5)), circ(0, 0, 18.75));
    const s = slab(trace(f, -23.5, -27, 23.5, 27, hi ? .2 : .4, .003), -5.4, 3, { b: .42, k: 1 / 9 });
    for (const g of [s.caps, s.side, s.edge]) for (let i = 0; i < g.p.length; i += 3) { // uszy opadają w stronę nadgarstka
      const y = g.p[i + 1], a = Math.max(0, Math.abs(y) - 16), d = -.052 * a * a, k = -.104 * a * Math.sign(y); g.p[i + 2] += g.p[i + 2] > 0 ? d : d * .45;
      const n = g.n, q = hypot(n[i], n[i + 1] - k * n[i + 2], n[i + 2]); n[i] /= q; n[i + 1] = (n[i + 1] - k * n[i + 2]) / q; n[i + 2] /= q;
    }
    K(M.brushed, s.caps); K(M.steelSoft, s.side); K(M.steel, s.edge);
    K(M.steel, lathe([[2.2, 20.8], [2.2, 22.3], [1.2, 22.3]], 28), new T.Matrix4().makeRotationY(PI / 2).setPosition(0, 0, -1.1));
  });
  def('Koronka', 'Najczęściej dotykana część zegarka i najkrótsza droga dla wody.', { at: [22.3, 0, -1.1], q: ALONG_X, ex: [21, 0, 0], lay: 's', key: 'koronka' }, K => {
    S(K, [teeth(34, 3.25, .34, 0, hi)], .35, 3.5, { b: .22 }, M.steelSun, M.steel); K(M.steel, lathe([[0, -.6], [1.7, -.6], [1.7, .2], [2.9, .35], [0, .35]], 40));
    K(M.steelSoft, lathe([[2.4, 3.5], [2.4, 3.62], [0, 3.72]], 40));
  });
  def('Uszczelka koronki', 'Wymieniamy przy każdym serwisie.', { at: [22, 0, -1.1], q: ALONG_X, ex: [15.5, 0, 0], key: 'uszk' }, K => K(M.rubber, lathe(ring(.28, 12, 1.5, 0), 40, { closed: true, cr: 1.2 })));
  def('Wałek naciągowy', 'Przenosi ruch palców na sprężynę.', { at: [15.6, 0, -1.1], q: ALONG_X, ex: [12, 0, 0], lay: 's', key: 'walek' }, K => K(M.steel, lathe([[0, -6], [.35, -6], [.4, -5.2], [.72, -5.1], [.72, -2.2], [.85, -2.1], [.85, .1], [.5, .2], [.5, .7], [.85, .8], [.85, 1.8], [.62, 1.9], [.62, 6.8], [0, 6.8]], 24)));

  // =============== WSKAZÓWKI I TARCZA ===============
  const leaf = (y0, y1, w) => { const h = (y1 - y0) / 2, m = (y0 + y1) / 2, R = (h * h + w * w) / (2 * w); return rint(.05, circ(R - w, m, R), circ(w - R, m, R)); };
  const hand = (z, len, w, hub) => (K, X) => {
    const f = runi(.5, circ(0, 0, hub), cap(0, 0, 0, len * .4, .34), leaf(hub * .9, len, w));
    const s = slab(trace(sub(f, circ(0, 0, .45)), -2.4, -2.4, 2.4, len + .4, .05, .003), z, z + .3, { b: .15, b0: 0 });
    K(M.blue, s.caps); K(M.blue, s.side); K(M.blue, s.edge);
    const l = slab(trace(leaf(hub * .9 + len * .1, len * .9, w * .52), -2, 0, 2, len, .05, .003), z + .28, z + .34, {}); K(M.lume, l.caps); K(M.lume, l.side);
    const g = new T.Mesh(new T.PlaneGeometry(len * 1.5, len * 1.5), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      map: glowTexture(256, (c, N) => { const k = N / (len * 1.5); c.beginPath(); c.ellipse(0, 0, w * .5 * k, len * .4 * k, 0, 0, TAU); c.fill(); }) }));
    g.position.set(0, len * .5, z + .36); g.userData.glow = 1; X(g);
  };
  const SEC = def('Wskazówka sekundowa', 'Najlżejsza z trzech. Krzywa ociera o tarczę i zatrzymuje zegarek.', { pivot: P.F, ex: 25, run: 'sec', lay: 'n' }, K => S(K, trace(sub(runi(.2, circ(...P.F, .62), cap(P.F[0], P.F[1] - 1.9, P.F[0], P.F[1] + 4.3, .16, .06), circ(P.F[0], P.F[1] - 1.9, .42)), circ(...P.F, .16)), -1.4, -12, 1.4, -3.8, .04, .003), 2, 2.16, { b: .05, b0: 0 }, M.blue, M.blue));
  const HOUR = def('Wskazówka godzinowa', 'Stal barwiona ogniem. Przy 290 stopniach robi się niebieska.', { pivot: P.C, ex: 22, run: 'hour', lay: 'n' }, hand(2.4, 10.6, .98, 1.35));
  const MIN = def('Wskazówka minutowa', 'Zdejmujemy ją przez folię, żeby nie porysować tarczy.', { pivot: P.C, ex: 28, run: 'min', lay: 'n' }, hand(3.0, 15.6, .82, 1.1));
  yield 'wskazówki';
  const bat = []; for (let i = 0; i < 12; i++) if (i !== 6) i ? bat.push([i, 0]) : bat.push([0, .82], [0, -.82]);
  def('Tarcza', 'Jej nie myjemy nigdy. Zdmuchujemy pył i odkładamy pod klosz.', { pivot: P.C, ex: 17 }, (K, X) => {
    const map = dialTexture(tex), uv = { k: .5 / DIAL_R, ox: DIAL_R, oy: DIAL_R };
    const face = (r, a) => { const m = M.goldSun.clone(); m.onBeforeCompile = M.goldSun.onBeforeCompile; m.color.set('#ffffff'); m.map = map; m.metalness = .86; m.roughness = r; if (a !== undefined && m.isMeshPhysicalMaterial) m.anisotropy = a; return m; };
    const s = slab([ring(DIAL_R - .1, SEG * 2), ring(5.1, SEG, ...P.F, true), ring(.95, 24, 0, 0, true)], 1.36, 1.7, { b: .06, ...uv });
    const half = d => ({ ...s.caps, i: s.caps.i.filter((_, n) => s.caps.n[s.caps.i[n - n % 3] * 3 + 2] * d > 0) }), back = M.goldSun.clone(); back.onBeforeCompile = M.goldSun.onBeforeCompile; back.color.set('#d98766');
    K(face(.34), half(1)); K(back, half(-1)); K(M.gold, s.side); K(M.steel, s.edge); // druk jest tylko z przodu, z tyłu goła miedź i dwie nóżki
    for (const a of [2.2, 5.5]) K(M.gold, lathe([[0, .25], [.3, .25], [.36, .4], [.36, 1.1], [.7, 1.36], [0, 1.36]], 20), mv(16.2 * cos(a), 16.2 * sin(a)));
    const q = slab([ring(5.2, SEG, ...P.F), ring(.4, 20, ...P.F, true)], 1.3, 1.45, uv); K(face(.3, .3), q.caps); K(M.gold, q.side);
    const bar = slab([[[-.46, 11.5], [.46, 11.5], [.46, 15.5], [-.46, 15.5]]], 1.7, 2.2, { b: .14, b0: 0 }), lum = slab([[[-.2, 11.85], [.2, 11.85], [.2, 15.15], [-.2, 15.15]]], 2.18, 2.24, {});
    for (const [i, dx] of bat) { const m = rz(-i / 12 * TAU).multiply(mv(dx, 0)); K(M.steel, bar.caps, m); K(M.steel, bar.side, m); K(M.steel, bar.edge, m); K(M.lume, lum.caps, m); K(M.lume, lum.side, m); }
    const g = new T.Mesh(new T.PlaneGeometry(DIAL_R * 2, DIAL_R * 2), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
      map: glowTexture(tex / 2, (c, N) => { const k = N / 2 / DIAL_R; for (const [i, dx] of bat) { c.save(); c.rotate(i / 12 * TAU); c.fillRect((dx - .2) * k, -15.15 * k, .4 * k, 3.3 * k); c.restore(); } }) }));
    g.position.z = 2.26; g.userData.glow = 1; X(g);
  });
  yield 'tarcza';

  // =============== PRZEKŁADNIA WSKAZAŃ I KORONKA ===============
  def('Koło godzinowe', 'Dwa obroty na dobę.', { pivot: P.C, ex: 12.5, run: 'hour' }, K => { wheel(K, P.C, .95, .24, 48, 3.9, .3, 4, 1.7, 3.1, .5); K(M.gold, lathe([[.95, .8], [1.3, .8], [1.3, 2.3], [.95, 2.3]], 32, { closed: true })); });
  def('Koło zmianowe', 'Tłumaczy minuty na godziny.', { pivot: [4.35, 1.5], ex: [3, 1, 9.5], run: 'mw' }, K => { wheel(K, [4.35, 1.5], .4, .22, 36, 3.1, .3, 0, 1, 1.2, .5); pinion(K, [4.35, 1.5], .5, 1.05, 10, .85); });
  def('Ćwiertnik', 'Niesie wskazówkę minutową. Obraca się raz na godzinę.', { pivot: P.C, ex: 8, run: 'min', lay: 's' }, K => { pinion(K, P.C, .15, .75, 12, 1.4); K(M.steel, lathe([[.42, 0], [.85, 0], [.85, 2.9], [.7, 3.2], [.42, 3.2]], 28, { closed: true })); });
  def('Koło nastawcze', 'Pracuje tylko wtedy, gdy ustawiasz godzinę.', { pivot: [8.5, .3], ex: [4, 0, 6] }, K => wheel(K, [8.5, .3], .38, .34, 20, 1.75, .32, 0, 1, 1.2, .5, 1));
  def('Zębnik naciągowy', 'Obraca się, kiedy nakręcasz.', { at: [14.4, 0, -1.1], q: ALONG_X, ex: [7, 0, 0], lay: 'x', key: 'zebnik' }, K => { S(K, [teeth(18, 1.95, .42, 0, hi), ring(.9, 24, 0, 0, true)], -.7, .5, { b: .08 }, M.steelSun, M.steel); S(K, [teeth(12, 1.55, .3, 0, hi), ring(.9, 24, 0, 0, true)], -1.1, -.7, { b: .05 }, M.steelSoft, M.steel); });
  def('Sprzęgło', 'Przełącza koronkę między nakręcaniem a ustawianiem.', { at: [11.8, 0, -1.1], q: ALONG_X, ex: [3, 0, 0], lay: 's', key: 'sprzeglo' }, K => { S(K, [teeth(14, 1.6, .4, 0, hi), ring(.8, 24, 0, 0, true)], -1.2, -.4, { b: .07 }, M.steelSoft, M.steel); K(M.steel, lathe([[.8, -.4], [1.05, -.4], [1.05, .3], [1.6, .3], [1.6, .9], [.8, .9]], 32, { closed: true })); });
  def('Dźwignia nastawcza', 'Klika, gdy wyciągasz koronkę.', { ex: [2, 2, 5] }, K => S(K, trace(sub(runi(.5, circ(14.9, 3.2, 1.15), cap(14.9, 3.2, 13.1, .9, .75, .4), cap(14.9, 3.2, 16.4, 1.2, .7, .35), circ(12.7, 1.0, .5)), circ(14.9, 3.2, .4)), 11, -1, 18, 6, .06), .1, .55, { b: .07 }, M.steelSun, M.steel));
  def('Dźwignia sprzęgła', 'Przesuwa sprzęgło po wałku.', { ex: [1, 3, 4] }, K => S(K, trace(sub(runi(.6, circ(8.6, 6.4, 1.05), cap(8.6, 6.4, 11.4, 4.3, .65, .5), cap(11.4, 4.3, 11.9, .8, .5, .34)), circ(8.6, 6.4, .36)), 6, -1, 14, 9, .06), .1, .5, { b: .07 }, M.steelSun, M.steel));
  def('Sprężynka dźwigni', 'Grubość kartki papieru. Lubi wyskoczyć spod pęsety.', { ex: [-1, 5, 6] }, K => S(K, trace(runi(.2, arc(3.6, .13, .3, 2.6, 8.6, 3), circ(8.6 + 3.6 * cos(2.6), 3 + 3.6 * sin(2.6), .5)), 3, 1, 14, 9, .05), .12, .4, {}, M.steelSoft, M.steel));
  def('Mostek nastawczy', 'Trzyma razem cały mechanizm koronki.', { ex: [2, 2, 9] }, K => S(K, trace(sub(rsub(.4, runi(1, circ(15.2, 5.4, 1.5), cap(15.2, 5.4, 9.2, 7.6, 1.3, 1.1), cap(12.6, 6.4, 13.4, 3.4, .9, .5)), box(12.2, 8.6, 1.6, 2, .4)), circ(15.2, 5.4, .5), circ(9.4, 7.5, .5)), 6, 1, 18.5, 10.5, .06), .62, 1, { b: .09, k: 1 / 8 }, M.stripes, M.steel));
  for (const [x, y] of [[15.2, 5.4], [9.4, 7.5]]) def('Śruba', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [x, y, 1], ex: [2, 2, 12.5], lay: 's', key: 's1', tag: 'sruba' }, screw(.75, .42, .34, 1.5));
  yield 'koronka';

  // =============== PŁYTA ===============
  def('Płyta główna', 'Podstawa. Wszystko inne jest do niej przykręcone.', { pivot: P.C, ex: 0, lay: 'b' }, K => {
    const uv = { k: 1 / 9.6 }, holes = [ring(.42, 24, 0, 0, true), ring(.3, 20, ...P.T, true), ring(.5, 24, ...P.F, true), ring(.3, 20, ...P.E, true), ring(.3, 20, ...P.A, true), ring(.6, 24, ...P.L, true), ring(1.3, 32, ...P.B, true)];
    for (const [x, y] of [[-14.2, 4.2], [-4.2, 14.6], [14.7, -.4], [-13.2, -9.2], [-4.2, -15.2], [4.2, -15.6], [9, -13.6]]) holes.push(ring(.4, 18, x, y, true));
    let s = slab([ring(18, SEG * 2), ...holes], -1, 0, { b: .16, b0: 0, ...uv }); K(M.pearl, s.caps); K(M.steelSoft, s.side); K(M.steel, s.edge);
    const slot = box(16, 0, 11, 4.4, .8);
    s = slab(D(sub(rsub(.5, circ(0, 0, 18), circ(...P.B, 8.05), circ(...P.L, 5.75), runi(1, circ(...P.E, 3.1), circ(...P.A, 1.7)), circ(0, 0, 2.4), circ(...P.T, 2), slot), ...[[-14.2, 4.2], [-4.2, 14.6], [14.7, -.4], [-13.2, -9.2], [-4.2, -15.2], [4.2, -15.6], [9, -13.6]].map(q => circ(...q, .4)))), -2.2, -1, { b: 0, b0: .2, ...uv }); K(M.pearl, s.caps); K(M.steelSoft, s.side); K(M.steel, s.edge);
    s = slab(D(rsub(.4, circ(0, 0, 18), circ(0, 0, 4.6), circ(4.35, 1.5, 3.7), runi(1, circ(14.6, 3.4, 4.2), circ(9.4, 6.4, 3.4), box(14, 0, 11, 4.6, .8)), circ(...P.F, 2.2), circ(...P.T, 2), circ(...P.L, 2.6))), 0, .75, { b: .2, b0: 0, ...uv }); K(M.pearl, s.caps); K(M.steelSoft, s.side); K(M.steel, s.edge);
  });
  yield 'płyta';

  // =============== NAPĘD ===============
  const [bx, by] = P.B;
  def('Bęben sprężyny', 'W środku mieści się energia na prawie dwie doby.', { pivot: P.B, ex: [2.5, 3.5, -5], run: 'barrel', lay: 'b' }, K => {
    const m = mv(bx, by), s = slab([teeth(84, 7.75, .42, 0, hi), ring(7, SEG, 0, 0, true)], -1.95, -1.35, { b: .06, k: .5 / 7.75, ox: 7.75, oy: 7.75 }); K(M.goldSun, s.caps, m); K(M.gold, s.side, m); K(M.gold, s.edge, m);
    K(M.gold, lathe([[.9, -1.35], [7, -1.35], [7.1, -1.45], [7.1, -4.3], [6.7, -4.3], [6.7, -1.75], [.9, -1.75]].reverse(), SEG, { closed: true }), m);
  });
  def('Sprężyna napędowa', 'Rozwinięta ma około czterdziestu centymetrów. Wymieniamy ją zawsze.', { pivot: P.B, ex: [2.5, 3.5, -11], lay: 'b' }, K => K(M.steelSoft, coil(t => 1.5 + 5.05 * t ** .8, 9, .17, 2.1, hi ? 48 : 30), mv(bx, by, -2.95)));
  def('Wałek bębna', 'Nawija się na nim sprężyna.', { pivot: P.B, ex: [2.5, 3.5, -15], lay: 's' }, K => { K(M.steel, lathe([[0, -7], [.75, -7], [.75, -5.2], [1.1, -5.1], [1.1, -4.2], [1.45, -4.1], [1.45, -1.9], [1.1, -1.8], [1.1, -.6], [0, -.6]], 28), mv(bx, by)); });
  def('Pokrywa bębna', 'Wchodzi na wcisk, z cichym pstryknięciem.', { pivot: P.B, ex: [2.5, 3.5, -17.5], lay: 'b' }, K => { const s = slab([ring(6.95, SEG), ring(1.2, 28, 0, 0, true)], -4.62, -4.3, { b: .1, k: .5 / 6.95, ox: 6.95, oy: 6.95 }), m = mv(bx, by); K(M.goldSun, s.caps, m); K(M.gold, s.side, m); K(M.gold, s.edge, m); });
  def('Koło sekundowe', 'Jeden obrót na minutę.', { pivot: P.F, ex: -6, run: 'fourth', lay: 'b' }, K => { wheel(K, P.F, -2.7, .22, 80, 5, .3, 5, 1.1, 4.25, .5); pinion(K, P.F, -4.1, -3.1, 10, .78); arbor(K, P.F, -6.5, 1.98, .26); });
  def('Koło pośrednie', 'Jeden obrót na siedem i pół minuty.', { pivot: P.T, ex: [-2, -1, -9], run: 'third', lay: 'b' }, K => { wheel(K, P.T, -3.6, .22, 75, 5.25, .32, 5, 1.2, 4.45, .55); pinion(K, P.T, -5.35, -4.5, 10, .92); arbor(K, P.T, -6.5, -.2, .28); });
  def('Koło środkowe', 'Jeden obrót na godzinę.', { pivot: P.C, ex: -13.5, run: 'min', lay: 'b' }, K => { wheel(K, P.C, -4.95, .26, 80, 6.4, .34, 5, 1.5, 5.45, .65); pinion(K, P.C, -2.4, -1.5, 12, 1.2); arbor(K, P.C, -6.6, .6, .42); });
  yield 'koła';

  // =============== WYCHWYT ===============
  def('Koło wychwytowe', 'Piętnaście zębów. To stąd słychać tykanie.', { pivot: P.E, ex: [1, -2, -8], run: 'escape', lay: 'b' }, K => {
    const l = [], R = 2.72; for (let i = 0; i < 15; i++) for (const [a, r] of [[0, .73], [6.5, .73], [9.5, .82], [12.4, .985], [16.6, 1], [15, .9], [14.2, .82], [15.5, .75], [18, .73]]) { const t = (i * 24 + a) * PI / 180; l.push([R * r * cos(t), R * r * sin(t)]); }
    const s = slab([l, ...windows(4, .62, 1.62, .34, .15, .05)], -4.06, -3.76, { b: .04, k: .5 / R, ox: R, oy: R }), m = mv(...P.E); K(M.steelSun, s.caps, m); K(M.steel, s.side, m); K(M.steel, s.edge, m);
    pinion(K, P.E, -3.1, -2.4, 8, .56); arbor(K, P.E, -6.5, -.2, .2);
  });
  def('Kotwica', 'Pięć razy na sekundę zatrzymuje cały mechanizm i puszcza go dalej.', { pivot: P.A, ex: [2, -1, -11], run: 'fork', lay: 'b' }, K => {
    const m = rz(LEVER, ...P.A), f = sub(runi(.18, cap(0, 0, 2.5, 0, .3, .2), circ(2.75, 0, .5), cap(0, 0, -.5, 1.2, .42, .36), cap(0, 0, -.5, -1.2, .42, .36), circ(0, 0, .5)), circ(3.05, 0, .3), box(3.25, 0, .5, .42));
    const s = slab(trace(f, -2, -2.4, 3.6, 2.4, .04, .003), -4.08, -3.74, { b: .05, k: .3 }); K(M.steelSun, s.caps, m); K(M.steel, s.side, m); K(M.steel, s.edge, m);
    for (const q of [1, -1]) { const j = slab(trace(box(-.92, 1.18 * q, .95, .34, .05, .42 * q), -2, -2, 1, 2, .03, .002), -4.14, -3.7, { b: .04 }); K(M.ruby, j.caps, m); K(M.ruby, j.side, m); K(M.ruby, j.edge, m); }
    K(M.steel, lathe([[0, -4.6], [.1, -4.6], [.1, -4.3], [.2, -4.2], [.2, -3], [.1, -2.9], [.1, -2.4], [0, -2.4]], 14), m);
  });
  const pb = [[5.84, -6.27], [9.42, -10.83]];
  def('Mostek kotwicy', 'Najmniejszy z mostków.', { ex: [2, -1, -14], lay: 'b' }, K => S(K, trace(sub(runi(.7, circ(...pb[0], 1.05), circ(...pb[1], 1.05), circ(...P.A, .95), cap(...pb[0], ...pb[1], .55)), circ(...pb[0], .4), circ(...pb[1], .4), circ(...P.A, .5)), 4, -13, 11.5, -4, .06), -4.5, -4.2, { b: .02, b0: .1, k: 1 / 8 }, M.stripes, M.steel));
  for (const q of pb) def('Śruba', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [...q, -4.48], q: FLIP, ex: [2, -1, -17], lay: 's', key: 's2', tag: 'sruba' }, screw(.62, .34, .3, 1.7));
  yield 'wychwyt';

  // =============== MOSTKI ===============
  const O = -5.4, U = -6.7, disc = circ(0, 0, 17.3), uvS = { k: 1 / 8.8 };
  const sB = [[-14.2, 4.2], [-4.2, 14.6], [14.7, -.4]], sT = [[-13.2, -9.2], [-4.2, -15.2], [4.2, -15.6]];
  const engrave = (w, h, x, y, a, draw) => { const t = labelTexture(1024, Math.round(1024 * h / w), draw), m = M.gold.clone(); m.onBeforeCompile = M.gold.onBeforeCompile; m.alphaMap = t; m.transparent = true; m.polygonOffset = true; m.polygonOffsetFactor = -2; const q = new T.Mesh(new T.PlaneGeometry(w, h), m); q.position.set(x, y, U - .012); q.rotation.set(0, PI, a); return q; };
  def('Mostek bębna', 'Paski na wierzchu to szlif genewski.', { ex: -20, lay: 'b' }, (K, X) => {
    S(K, D(sub(rint(.9, disc, (x, y) => 22.2 - hypot(x + 10, y + 22), (x, y) => 5.95 - hypot(x - P.L[0], y - P.L[1])), circ(0, 0, 1.05), circ(...P.B, .8), circ(...P.W, .5), ...sB.map(q => circ(...q, .95)))).filter(l => area(l) < 0 || area(l) > 40), U, O, { b: 0, b0: .32, ...uvS }, M.stripes, M.steelSoft, M.steel);
    X(engrave(11, 5.2, -9.2, 9.2, -.5, (g, sp) => { g.font = '850 250px Anybody'; g.save(); g.scale(1.45, 1); sp(g, 'CYK', 353, 255, 14); g.restore(); g.font = '650 74px Anybody'; sp(g, '17 KAMIENI', 512, 372, 14); sp(g, '18 000 A/H', 512, 460, 14); }));
  });
  def('Mostek przekładni', 'Trzy palce, trzy łożyska.', { ex: -21, lay: 'b' }, K => S(K, D(sub(rint(.3, runi(1.7, arc(15.75, 1.55, -2.58, -1.27), cap(...P.T, -11.6, -9.6, 1.75, 2.1), circ(...P.T, 1.9), cap(...P.F, -2.6, -14, 1.6, 1.9), circ(...P.F, 1.8), cap(...P.E, 4.4, -14.6, 1.6, 1.7), circ(...P.E, 1.75)), disc), circ(...P.T, 1.05), circ(...P.F, 1.05), circ(...P.E, 1.05), ...sT.map(q => circ(...q, .95)))), U, O, { b: 0, b0: .32, ...uvS }, M.stripes, M.steelSoft, M.steel));
  const foot = [9, -13.6];
  def('Mostek balansu', 'Trzyma oś balansu z dokładnością do setnej milimetra.', { ex: [1, -1, -27], lay: 'b' }, K => S(K, D(sub(rint(.3, runi(1.6, circ(...P.L, 2.15), cap(...P.L, ...foot, 1.35, 2), circ(foot[0], foot[1], 2.7)), disc), circ(...P.L, .95), circ(...foot, .95))), -7.9, -6.55, { b: 0, b0: .32, ...uvS }, M.stripes, M.steelSoft, M.steel));
  const big = screw(1.12, .62, .45, 3);
  sB.forEach((q, i) => def('Śruba mostka', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [...q, U + .25], q: FLIP, ex: -27 - i * .8, lay: 's', key: 's3', tag: 'sruba' }, big));
  sT.forEach((q, i) => def('Śruba mostka', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [...q, U + .25], q: FLIP, ex: -28 - i * .8, lay: 's', key: 's3', tag: 'sruba' }, big));
  def('Śruba balansu', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [...foot, -7.65], q: FLIP, ex: [1, -1, -35], lay: 's', key: 's3', tag: 'sruba' }, big);
  yield 'mostki';

  // =============== NACIĄG ===============
  def('Koło zapadkowe', 'Obraca się przy nakręcaniu i napina sprężynę.', { pivot: P.B, ex: -25.5, run: 'ratchet', lay: 'b' }, K => { const s = slab([teeth(54, 4.95, .42, 0, hi)], -7.25, -6.78, { b: .1, k: .5 / 4.95, ox: 4.95, oy: 4.95 }), m = mv(bx, by); K(M.steelSun, s.caps, m); K(M.steel, s.side, m); K(M.steel, s.edge, m); });
  def('Śruba koła zapadkowego', 'Odkręcamy ją dopiero po spuszczeniu sprężyny.', { at: [bx, by, -7.22], q: FLIP, ex: -31, lay: 's', key: 's4', tag: 'sruba' }, screw(1.55, .6, .5, 1.6));
  def('Koło naciągowe', 'Skręca ruch koronki o dziewięćdziesiąt stopni.', { pivot: P.W, ex: [2, -1, -25.5], run: 'crown', lay: 'b' }, K => { const s = slab([teeth(36, 3.42, .42, .5, hi), ring(1.5, 32, 0, 0, true)], -7.25, -6.78, { b: .1, k: .5 / 3.42, ox: 3.42, oy: 3.42 }), m = mv(...P.W); K(M.steelSun, s.caps, m); K(M.steel, s.side, m); K(M.steel, s.edge, m); K(M.steel, lathe([[0, -7.35], [1.45, -7.35], [1.45, -6.75], [0, -6.75]], 36), m); });
  def('Śruba koła naciągowego', 'Ma lewy gwint. Kto o tym nie wie, ten ją urywa.', { at: [...P.W, -7.32], q: FLIP, ex: [2, -1, -31], lay: 's', key: 's5', tag: 'sruba' }, screw(1.02, .46, .4, 1.5));
  const kl = [-2.5, 9];
  def('Zapadka', 'Nie pozwala sprężynie się cofnąć. Terkot przy nakręcaniu to ona.', { ex: [-3, 1, -25], lay: 'b' }, K => S(K, trace(sub(runi(.5, circ(...kl, 1.15), cap(...kl, .1, 9.1, .75, .22), cap(...kl, -3.4, 7.4, .5, .3)), circ(...kl, .45)), -5.5, 6, 1.5, 11, .05), -7.15, -6.76, { b: .08, k: .2 }, M.steelSun, M.steel));
  def('Sprężynka zapadki', 'Dociska zapadkę do zębów.', { ex: [-5, 0, -24.5], lay: 'b' }, K => S(K, trace(runi(.2, arc(2.6, .13, 2.5, 4.9, -3.2, 9.9), circ(-3.2 + 2.6 * cos(2.5), 9.9 + 2.6 * sin(2.5), .55)), -7, 6, 0, 13, .05), -7.05, -6.78, {}, M.steelSoft, M.steel));
  def('Śruba zapadki', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [...kl, -7.12], q: FLIP, ex: [-3, 1, -30], lay: 's', key: 's1', tag: 'sruba' }, screw(.75, .42, .34, 1.5));
  yield 'naciąg';

  // =============== BALANS ===============
  const [lx, ly] = P.L;
  def('Balans', '432 000 uderzeń na dobę.', { pivot: P.L, ex: [1, -1, -16], run: 'balance', lay: 'b' }, K => {
    const m = mv(lx, ly), f = runi(.5, (x, y) => Math.abs(hypot(x, y) - 4.42) - .36, ...[0, 1, 2].map(i => cap(0, 0, 4.4 * cos(i * TAU / 3), 4.4 * sin(i * TAU / 3), .42, .3)), circ(0, 0, .95));
    const s = slab(trace(f, -5, -5, 5, 5, hi ? .07 : .12, .004), -5.3, -4.72, { b: .1, k: .5 / 4.8, ox: 4.8, oy: 4.8 }); K(M.goldSun, s.caps, m); K(M.gold, s.side, m); K(M.gold, s.edge, m);
    const sc = lathe([[0, 0], [.24, 0], [.24, .1], [.34, .12], [.34, .42], [.28, .48], [0, .48]], 14); for (let i = 0; i < 18; i++) if (i % 6) { const a = i / 18 * TAU; K(M.goldDark, sc, new T.Matrix4().makeRotationFromQuaternion(Q(0, PI / 2, 0)).premultiply(new T.Matrix4().makeRotationZ(a)).setPosition(lx + 4.7 * cos(a), ly + 4.7 * sin(a), -5.01)); }
    K(M.steel, lathe([[0, -7.7], [.09, -7.7], [.1, -7.2], [.32, -7.1], [.32, -5.4], [.6, -5.3], [.6, -4.6], [.34, -4.5], [.34, -4.15], [1.15, -4.15], [1.15, -3.95], [.3, -3.95], [.3, -1.1], [.1, -1], [.09, -.4], [0, -.4]], 24), m);
    K(M.ruby, lathe([[0, -3.9], [.16, -3.9], [.16, -3.2], [0, -3.2]], 14), mv(lx - .85 * cos(LEVER), ly - .85 * sin(LEVER)));
  });
  const HAIR = def('Włos', 'Cieńszy od ludzkiego włosa. Krzywy oznacza minuty błędu dziennie.', { pivot: P.L, ex: [1, -1, -21.5], lay: 'b', run: 'hair' }, K => { K(M.hair, coil(t => .62 + 2.75 * t, 11, .075, .34, hi ? 56 : 36), mv(lx, ly, -5.95)); K(M.gold, lathe([[.3, -6.2], [.62, -6.2], [.62, -5.7], [.3, -5.7]], 24, { closed: true }), mv(lx, ly)); });
  const fa = atan2(foot[1] - ly, foot[0] - lx);
  def('Przesuwka regulacyjna', 'Skraca albo wydłuża włos. Tak ustawia się chód zegarka.', { pivot: P.L, ex: [1, -1, -31.5], run: 'regulator', lay: 'b' }, K => { const m = rz(fa, lx, ly); S(K, trace(sub(runi(.35, circ(0, 0, 1.5), cap(0, 0, 4.7, 0, .42, .1), cap(0, 0, -2.3, 0, .5, .34)), circ(0, 0, 1.02)), -3, -2, 5.2, 2, .045, .003), -8.2, -7.94, { b: .07, b0: .07, k: .2 }, M.steelSun, M.steel, M.steel, m); });
  const lyre = K => { K(M.ruby, lathe([[0, -.1], [.78, -.1], [.78, .12], [.6, .2], [0, .26]], 36)); K(M.gold, lathe([[.78, -.3], [.98, -.3], [.98, .22], [.78, .22]], 36, { closed: true })); const s = slab(trace(uni(arc(.5, .06, .5, 2.64), arc(.5, .06, -2.64, -.5), cap(.43, .24, .85, .1, .06), cap(-.43, .24, -.85, .1, .06), cap(.43, -.24, .85, -.1, .06), cap(-.43, -.24, -.85, -.1, .06)), -1, -1, 1, 1, .03, .002), .24, .3, {}); K(M.gold, s.caps); K(M.gold, s.side); };
  def('Amortyzator balansu', 'Ratuje oś balansu, kiedy zegarek spadnie.', { at: [...P.L, -8.02], q: FLIP, ex: [1, -1, -36], lay: 'f', key: 'lyre' }, lyre);
  def('Amortyzator balansu', 'Ratuje oś balansu, kiedy zegarek spadnie.', { at: [...P.L, .1], ex: [1, -1, 4], lay: 'f', key: 'lyre' }, lyre);
  yield 'balans';

  // =============== KAMIENIE ===============
  const stone = 'Syntetyczny rubin. Prawie się nie ściera, zwykle zostaje na miejscu.';
  for (const k of ['C', 'T', 'F', 'E']) def('Kamień łożyskowy', stone, { at: [...P[k], U - .02], q: FLIP, ex: -24.5, key: 'j1', tag: 'kamien', group: 3 }, jewel(.62, 1));
  def('Kamień łożyskowy', stone, { at: [...P.A, -4.42], q: FLIP, ex: [2, -1, -15.5], key: 'j2', tag: 'kamien' }, jewel(.5, 0));
  for (const k of ['C', 'T', 'F', 'E', 'A']) def('Kamień łożyskowy', stone, { at: [...P[k], .02], ex: 3.2, key: 'j3', tag: 'kamien' }, jewel(.6, 0));

  // =============== DEKIEL ===============
  def('Pierścień mocujący', 'Trzyma mechanizm pośrodku koperty.', { ex: -40, lay: 'b' }, K => K(M.steelSoft, lathe([[18.05, -4.9], [18.7, -4.9], [18.7, -2.4], [18.05, -2.4]], SEG, { closed: true })));
  const cl = [[130, 1], [200, 2]];
  for (const [a] of cl) { const t = a * PI / 180, c = cos(t), s = sin(t); def('Docisk', 'Łączy mechanizm z kopertą.', { ex: -23.5, lay: 'b' }, K => S(K, trace(sub(cap(c * 16.1, s * 16.1, c * 18.2, s * 18.2, 1.3, .8), circ(c * 16.1, s * 16.1, .5)), c * 17 - 3, s * 17 - 3, c * 17 + 3, s * 17 + 3, .06), -7.1, -6.74, { b: .08, k: .2 }, M.steelSun, M.steel)); def('Śruba docisku', 'Barwiona ogniem. Zostaje z zegarkiem, dopóki trzyma gwint.', { at: [c * 16.1, s * 16.1, -7.08], q: FLIP, ex: -29, lay: 's', key: 's1', tag: 'sruba' }, screw(.75, .42, .34, 1.5)); }
  def('Uszczelka dekla', 'Nowa przy każdym otwarciu.', { ex: -46 }, K => K(M.rubber, oring(18.9, .3, -5.5)));
  const lid = def('Dekiel', 'Po zamknięciu sprawdzamy go pod ciśnieniem.', { pivot: P.C, ex: -52, lay: 'b', tag: 'dekiel' }, (K, X) => {
    K(M.steel, lathe([[15.4, -9], [15.1, -8.75], [15.1, -8.4], [17.7, -8.4], [17.7, -5.6], [18.4, -5.6], [18.4, -5.4], [20.7, -5.4], [20.75, -6.2], [19.9, -8.4]].reverse(), SEG)); K(M.steelSun, flat(lathe([[19.9, -8.4], [15.4, -9]].reverse(), SEG * 2), 21));
    const t = labelTexture(tex, tex, g => { const N = tex / 2, k = N / 20; g.translate(N, N); g.font = `650 ${1.15 * k}px Anybody`; g.textAlign = 'center'; const s = 'CYK  ZEGARMISTRZ   STAL 316L   SZAFIR   5 BAR   NR 0022   '; [...s].forEach((c, i) => { g.save(); g.rotate(i / s.length * TAU); g.fillText(c, 0, -16.2 * k); g.restore(); }); });
    const m = M.rubber.clone(); m.onBeforeCompile = M.rubber.onBeforeCompile; m.color.set('#5b5f68'); m.metalness = 1; m.roughness = .5; m.alphaMap = t; m.transparent = true; m.polygonOffset = true; m.polygonOffsetFactor = -2;
    const q = new T.Mesh(new T.RingGeometry(15.4, 18.2, SEG), m), uv = q.geometry.attributes.uv, ps = q.geometry.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / 40 + .5, ps.getY(i) / 40 + .5);
    for (let i = 0; i < ps.count; i++) ps.setZ(i, (hypot(ps.getX(i), ps.getY(i)) - 15.4) * -.1333); // równolegle do stożka dekla
    q.position.set(0, 0, -9.025); q.rotation.y = PI; X(q);
  });
  def('Szkło dekla', 'Żeby było widać, jak pracuje balans.', { ex: -59, tag: 'szklo2' }, K => { K(M.glass, lathe([[15, -8.3], [15, -8.65], [14.8, -8.9], [0, -9]].reverse(), SEG, { cr: .6 })); K(M.rim, lathe([[14.5, -8.9], [14.8, -8.9], [15, -8.65], [15, -8.3], [14.5, -8.3]], SEG)); });
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU; def('Śruba dekla', 'Dokręcamy na krzyż, jak koło w samochodzie.', { at: [19 * cos(a), 19 * sin(a), -8.27], q: FLIP, ex: -66, lay: 's', key: 's6', tag: 'sruba' }, screw(.95, .5, .5, 2.2)); }
  for (const y of [1, -1]) def('Teleskop', 'Trzyma pasek. Za parę złotych, a gubi się od niego cały zegarek.', { at: [0, y * 23.4, -3.4], q: ALONG_X, ex: [0, y * 1.5, 60], lay: 's', key: 'tele' }, K => K(M.steelSoft, lathe([[0, -9.6], [.35, -9.6], [.35, -8.8], [.75, -8.8], [.75, -8.5], [.55, -8.4], [.55, -7.9], [.8, -7.8], [.8, 7.8], [.55, 7.9], [.55, 8.4], [.75, 8.5], [.75, 8.8], [.35, 8.8], [.35, 9.6], [0, 9.6]], 20)));
  yield 'dekiel';
  return parts;
}
