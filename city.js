// Геометрія району: будинки, балкони, дерева, ліхтарі. Кожне вікно має адресу: будинок, поверх, стояк.
// Розміри в метрах. Один квартал = один район Дніпра.

export const BW = 3.2, FH = 2.9, PLINTH = 1.4, DEPTH = 11;
export const KIND = { low: { floors: 5, bays: 28 }, mid: { floors: 9, bays: 24 }, high: { floors: 16, bays: 10 } };

const PATTERN = { low: 'WNBBNWW', mid: 'BWNWBW', high: 'WBNBW' };

// кольори синьої години
const C = {
  concrete: [0.385, 0.470, 0.560], concrete2: [0.420, 0.495, 0.570], brick: [0.455, 0.400, 0.420], tower: [0.440, 0.500, 0.560],
  white: [0.640, 0.710, 0.760], blue: [0.170, 0.330, 0.510], ochre: [0.640, 0.500, 0.290], red: [0.520, 0.250, 0.190], green: [0.270, 0.420, 0.410],
  dark: [0.120, 0.190, 0.275], bark: [0.135, 0.200, 0.285], metal: [0.200, 0.280, 0.365], road: [0.420, 0.545, 0.645], shade: [0.505, 0.625, 0.720],
  lamp: [1.0, 0.800, 0.450],
};

// квартали: центр (x, z), поворот, скільки яких будинків. Порядок = порядок районів у фільтрі.
export const DISTRICTS = [
  { id: 'Соборний', low: 1, mid: 2, high: 4 },
  { id: 'Шевченківський', low: 1, mid: 2, high: 2 },
  { id: 'Центральний', low: 2, mid: 1, high: 1 },
  { id: 'Новокодацький', low: 2, mid: 2, high: 1 },
  { id: 'Індустріальний', low: 1, mid: 2, high: 1 },
  { id: 'Амур-Нижньодніпровський', low: 1, mid: 1, high: 1 },
  { id: 'Чечелівський', low: 1, mid: 1, high: 1 },
  { id: 'Самарський', low: 1, mid: 1, high: 0 },
];

// розкладка кварталів: широка для комп'ютера, висока для телефона
const PLAN = {
  wide: [[0, 0, -.14], [172, -26, .10], [-168, -30, .12], [330, -10, -.10], [-20, -190, .06], [168, -205, -.08], [-196, -200, -.05], [336, -190, .12]],
  tall: [[0, 0, -.14], [-128, -170, .10], [96, -186, -.08], [-118, -372, .08], [104, -380, -.06], [-112, -560, .05], [112, -570, -.08], [0, -745, .04]],
};

let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];

export function buildCity(shape) {
  seed = 20261222;
  const boxes = [], wins = [], buildings = [], signs = [];
  const box = (x, y, z, hx, hy, hz, yaw, c, m = 0, roll = 0) => boxes.push(x, y, z, yaw, hx, hy, hz, roll, c[0], c[1], c[2], m);

  function building(kind, X, Z, yaw, district, opt = {}) {
    const k = KIND[kind], L = k.bays * BW, H = PLINTH + k.floors * FH + .5, co = Math.cos(yaw), si = Math.sin(yaw), s0 = rnd();
    const at = (lx, ly, lz) => [X + co * lx + si * lz, ly, Z - si * lx + co * lz];
    const put = (lx, ly, lz, hx, hy, hz, c, m, roll) => { const p = at(lx, ly, lz); box(p[0], p[1], p[2], hx, hy, hz, yaw, c, m, roll); };
    const wall = kind === 'low' ? (rnd() < .55 ? C.brick : C.concrete2) : kind === 'high' ? C.tower : (rnd() < .5 ? C.concrete : C.concrete2);
    const b = { kind, X, Z, yaw, co, si, L, H, floors: k.floors, bays: k.bays, district, first: wins.length / 9, at, id: buildings.length, ...opt };
    // тінь на снігу, тіло, дах
    put(3, .03, 2.5, L / 2 + 4.5, .03, DEPTH / 2 + 5, C.shade, 6);
    put(0, H / 2, 0, L / 2, H / 2, DEPTH / 2, wall, opt.mosaic ? 2 : 1);
    for (const sg of [-1, 1]) put(0, H + .35, sg * (DEPTH / 2 - .12), L / 2, .35, .12, wall, 0), put(sg * (L / 2 - .12), H + .35, 0, .12, .35, DEPTH / 2, wall, 0);
    const rooms = kind === 'high' ? 1 : 3;
    for (let i = 0; i < rooms; i++) put((i - (rooms - 1) / 2) * L / 3.2, H + 1.5, -1.5, kind === 'high' ? 5 : 3.2, 1.5, 2.4, wall, 0);
    for (let i = 0; i < (kind === 'high' ? 3 : 6); i++) {  // антени
      const ax = (rnd() - .5) * (L - 6), az = (rnd() - .5) * 6 - 1, ah = 1.6 + rnd() * 2.6;
      put(ax, H + ah / 2 + .3, az, .05, ah / 2, .05, C.dark, 5);
      for (let j = 0; j < 3; j++) put(ax, H + ah - j * .42, az, .75 - j * .16, .035, .035, C.dark, 5);
    }
    // вікна й балкони
    const pat = PATTERN[kind], paint = [C.white, C.blue, C.ochre, C.red, C.green, wall, wall, C.white];
    const col = pick(paint);
    for (let f = 0; f < k.floors; f++) for (let i = 0; i < k.bays; i++) {
      const t = pat[i % pat.length], lx = (i + .5) * BW - L / 2, fy = PLINTH + f * FH, s = rnd();
      let w = 1.95, h = 1.55, ty = 0, dz = .02, wy = fy + 1.75;
      if (t === 'N') { w = 1.25; ty = 1; }
      if (t === 'B' && f > 0) {
        const c = rnd() < .62 ? col : pick(paint), z = DEPTH / 2;
        put(lx, fy + .06, z + .62, 1.42, .08, .62, C.concrete2, 4);
        put(lx, fy + .62, z + 1.2, 1.42, .5, .04, c, 5);
        put(lx - 1.4, fy + .62, z + .6, .03, .5, .6, c, 5); put(lx + 1.4, fy + .62, z + .6, .03, .5, .6, c, 5);
        if (rnd() < .58) { w = 2.76; h = 1.62; ty = 3; dz = 1.22; wy = fy + 1.94; put(lx, fy + 2.8, z + .62, 1.42, .05, .64, c, 4); }
        else { ty = 2; w = 2.0; h = 1.9; wy = fy + 1.62; }
      } else if (rnd() < .1) put(lx + (rnd() < .5 ? -.55 : .55), fy + .62, DEPTH / 2 + .22, .42, .29, .2, C.white, 4);
      const p = at(lx, wy, DEPTH / 2 + dz);
      wins.push(p[0], p[1], p[2], yaw, w, h, ty, s, 0);
    }
    // під'їзди
    const doors = kind === 'high' ? 1 : 4;
    for (let i = 0; i < doors; i++) {
      const lx = (i + .5) * L / doors - L / 2 + (kind === 'high' ? 0 : BW / 2);
      put(lx, 1.15, DEPTH / 2 + .06, .95, 1.15, .08, C.dark, 5); put(lx, 2.62, DEPTH / 2 + .9, 1.5, .1, .95, C.white, 4);
      put(lx, 2.42, DEPTH / 2 + .5, .28, .07, .12, C.lamp, 3); put(lx, .035, DEPTH / 2 + 2.6, 3.4, .035, 2.6, C.lamp, 7);
    }
    b.count = wins.length / 9 - b.first; buildings.push(b); return b;
  }

  function tree(x, z, h) {
    const grow = (px, py, pz, yaw, tilt, len, r, d) => {
      const dx = -Math.sin(tilt) * Math.cos(yaw), dy = Math.cos(tilt), dz = Math.sin(tilt) * Math.sin(yaw);
      box(px + dx * len / 2, py + dy * len / 2, pz + dz * len / 2, r, len / 2 + r * .6, r, yaw, C.bark, 5, tilt);
      if (d <= 0) return;
      const n = d > 2 ? 4 : d > 1 ? 3 : 2;
      for (let i = 0; i < n; i++) { const k = .55 + .45 * i / (n - 1); grow(px + dx * len * k, py + dy * len * k, pz + dz * len * k, yaw + i * 2.4 + rnd() * 1.1, tilt * .5 + .20 + rnd() * .36, len * (.58 + rnd() * .16), r * .56, d - 1); }
    };
    grow(x, 0, z, rnd() * 6.28, (rnd() - .5) * .07, h * .40, h * .0135, 3);
  }
  function lamp(x, z) {
    box(x, 3.2, z, .07, 3.2, .07, 0, C.metal, 5); box(x + .6, 6.4, z, .7, .05, .05, 0, C.metal, 5);
    box(x + 1.15, 6.3, z, .34, .07, .16, 0, C.lamp, 3); box(x + 1.1, .045, z + .4, 6.2, .02, 6.2, 0, C.lamp, 7);
  }
  function car(x, z, yaw) {
    const c = pick([C.red, C.blue, C.white, C.dark, C.green]), co = Math.cos(yaw), si = Math.sin(yaw);
    box(x, .62, z, 2.05, .36, .84, yaw, c, 4); box(x - .15 * co, 1.2, z + .15 * si, 1.1, .3, .72, yaw, C.dark, 4);
  }

  const plan = PLAN[shape];
  DISTRICTS.forEach((d, i) => {
    const [cx, cz, yaw] = plan[i], co = Math.cos(yaw), si = Math.sin(yaw);
    const at = (lx, lz) => [cx + co * lx + si * lz, cz - si * lx + co * lz];
    const add = (kind, lx, lz, o) => { const p = at(lx, lz); return building(kind, p[0], p[1], yaw + (o && o.turn || 0), i, o); };
    const own = [];
    if (i === 0) { own.push(add('mid', 0, 0, { hero: true, mosaic: true })); if (shape === 'tall') own.push(add('high', -64, 3, { solo: true })); }
    else for (let k = 0; k < d.low; k++) own.push(add('low', (k ? 10 : -6), 34 + k * 30));
    let z = i === 0 ? -44 : -4;
    for (let k = i === 0 ? 1 : 0; k < d.mid; k++, z -= 42) own.push(add('mid', k % 2 ? 9 : -5, z));
    if (i === 0) own.push(add('low', -4, z + 2)), z -= 40;
    let top = null;
    for (let k = 0; k < d.high; k++) { top = add('high', (k - (d.high - 1) / 2) * 41 + (d.high === 1 ? 14 : 0), z - (k % 2) * 9); own.push(top); }
    const host = top && d.high === 1 ? top : own.filter(b => b.kind === 'mid').pop() || own[0];
    d.center = at(0, -20); d.yaw = yaw; d.own = own.map(b => b.id);
    if (i) signs.push({ text: d.id, b: host.id, district: i });  // на Соборному вже стоїть головна вивіска
    // двір: дерева, ліхтарі, машини
    for (let k = 0; k < 9; k++) { const p = at((rnd() - .5) * 92, 15 + rnd() * 8 - (k % 3) * 42); tree(p[0], p[1], 7 + rnd() * 6); }
    for (let k = 0; k < 4; k++) { const p = at(-39 + k * 26, 17.5 - (k % 2) * 42); lamp(p[0], p[1]); }
    for (let k = 0; k < 7; k++) { const p = at((rnd() - .5) * 74, 12.4 - (k % 2) * 42); car(p[0], p[1], yaw + (rnd() - .5) * .1); }
  });
  signs.push({ text: 'КВАРТИРНИЙ РАДАР', b: buildings.find(b => b.hero).id, main: true });

  // проспект перед першим будинком і далекі силуети
  const h0 = buildings.find(b => b.hero);
  for (let k = -3; k < 5; k++) { const p = h0.at(k * 21 - 6, 0, 31); lamp(p[0], p[2]); }
  for (let k = -5; k < 7; k++) { const p = h0.at(k * 15 + rnd() * 6, 0, 24 + rnd() * 3.5); tree(p[0], p[2], 9 + rnd() * 5); }
  { const p = h0.at(0, .04, 41); box(p[0], .04, p[2], 420, .02, 5.6, h0.yaw, C.road, 6); }
  for (let k = 0; k < 6; k++) { const p = h0.at(-46 + k * 19 + rnd() * 6, 0, 36.4); car(p[0], p[2], h0.yaw); }
  for (let k = 0; k < 90; k++) {
    const a = -1.45 + 2.9 * rnd(), r = 620 + rnd() * 420, x = 60 + Math.sin(a) * r, z = -330 - Math.cos(a) * r * .8, h = 9 + rnd() * rnd() * 34;
    box(x, h, z, 14 + rnd() * 30, h, 7, (rnd() - .5) * .5, C.concrete, 8);
  }
  return { boxes: new Float32Array(boxes), wins: new Float32Array(wins), buildings, signs, hero: h0, solo: buildings.find(b => b.solo), districts: DISTRICTS };
}

// Розселення: квартира з 5-го поверху 9-поверхівки потрапляє на 5-й поверх 9-поверхівки свого району.
const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return (n ^ (n >>> 16)) >>> 0; };
export function settle(city, flats) {
  const byKey = new Map(), taken = new Int32Array(city.wins.length / 9).fill(-1), at = new Int32Array(flats.length).fill(-1);
  for (const b of city.buildings) { const k = b.district + b.kind; byKey.has(k) ? byKey.get(k).push(b) : byKey.set(k, [b]); }
  flats.forEach((x, i) => {
    const kind = x.floors <= 5 ? 'low' : x.floors <= 10 ? 'mid' : 'high', list = byKey.get(x.district + kind);
    if (!list) return;
    const F = KIND[kind].floors, row = Math.min(F, Math.max(1, x.floor)) - 1, cols = KIND[kind].bays, cap = cols * list.length;
    let h = hash(x.n) % cap;
    for (let t = 0; t < cap; t++, h = (h + 7) % cap) {
      const w = list[Math.floor(h / cols)].first + row * cols + h % cols;
      if (taken[w] < 0) { if (t > cap * .6) return; taken[w] = i; at[i] = w; return; }
    }
  });
  return { taken, at };
}
