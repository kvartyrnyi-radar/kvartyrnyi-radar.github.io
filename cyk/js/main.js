// Strona: przewijanie prowadzi kamerę, a tekst i zegarek chodzą w tym samym rytmie.
import * as T from './three.module.min.js';
import { createStage, clamp, mix, ease } from './stage.js';
import * as sound from './sound.js';

const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
const { min, max, abs, exp, sin, round, PI } = Math;
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
const smooth = t => t * t * (3 - 2 * t);

// ================= POZY =================
// H, W: ile milimetrów musi zmieścić kadr; sx, sy: przesunięcie w ułamkach okna; ink: 0 rubin, 1 łosoś
const BASE = { rx: 0, ry: 0, rz: 0, H: 60, W: 50, x: 0, y: 0, z: 0, sx: 0, sy: 0, e: 0, k: 0, lid: 0, oil: 0, solo: 0, ink: 0, amb: .42, env: 1.05, at: null };
const NUM = Object.keys(BASE).filter(k => k !== 'at');
const { PI: Pi } = Math, TURN = Pi * 2;
const poses = (wide, s, fit) => {
  const K = s.knoll, G = s.gem, bench = { k: 1, e: 1, ink: 1, amb: .75, env: 1.1 };
  return wide ? {
    hero: { rx: -.28, ry: -.42, rz: -.07, H: 61.5, W: vh < 560 ? 126 : 104, sx: between('start', 'h1', .505, .02, .08), sy: .015 },
    sluch: { rx: -.2, ry: 3.42, H: 63, W: 84, sx: .19, sy: -.02, env: .85 },
    sluch2: { rx: -.06, ry: 3.56, H: 63, W: 84, sx: .19, sy: -.02, env: .85 },
    wybuch: { rx: .3, ry: 4.12, H: 112, W: 164, e: 1, sx: .03, sy: .05, z: 0 },
    wybuch2: { rx: .24, ry: 4.02, H: 108, W: 158, e: 1, sx: .03, sy: .05 },
    ruby: { rx: -.1, ry: 3.3, H: 18, W: 27, e: 1, lid: -1, at: 'ruby', sx: .1, sy: .03, env: .9 },
    wlos: { rx: .26, ry: 4.02, H: 21, W: 30, e: 1, lid: -1, at: 'wlos', sx: .12, sy: .05 },
    balans: { rx: .2, ry: 4.2, H: 21, W: 29, e: 1, lid: -1, at: 'balans', sx: .14, sy: .04 },
    sprezyna: { rx: .34, ry: 4.36, H: 36, W: 46, e: 1, lid: -1, at: 'sprezyna', sx: .14, sy: .04 },
    calosc: { rx: .4, ry: 5.2, H: 112, W: 164, e: 1 },
    stol: { ...bench, ry: 5.4, rx: .3, H: K.h / .7, W: K.w / .93, sy: -.115 },
    krople: { ...bench, ry: 5.4, rx: .3, H: 10.5, W: 14, x: G.cell[0], y: G.cell[1], sx: .17, sy: .02, solo: 1 },
    odjazd: { ...bench, ry: 5.4, rx: .3, H: K.h / .82, W: K.w / .82 },
    sklad: { rx: -.26, ry: TURN - .5, rz: .06, H: 62, W: 84, sx: .17 },
    regul: { rx: -.2, ry: 3.36, H: 43, W: 75, sx: .28, sy: -.02, lid: -1 },
    cena: { rx: -.2, ry: TURN - .42, rz: .05, H: 68, W: 114, sx: .26 },
    koniec: { rx: -.24, ry: TURN - .36, rz: -.05, H: 62, W: vh < 560 ? 126 : 92, sx: between('koniec', 'h2', .55, -.1, -.032), sy: .015 },
  } : {
    hero: { rx: -.3, ry: -.4, rz: .1, W: 53, sx: -.012, ...fit('start', 'h1') },
    sluch: { rx: -.2, ry: 3.42, W: 52, env: .85, ...fit('sluch', '.txt') },
    sluch2: { rx: -.06, ry: 3.56, W: 52, env: .85, ...fit('sluch', '.txt') },
    wybuch: { rx: 1.12, ry: 3.6, H: 158, W: 72, e: 1, sy: .1 },
    wybuch2: { rx: 1.04, ry: 3.55, H: 154, W: 70, e: 1, sy: .1 },
    ruby: { rx: -.1, ry: 3.3, H: 34, W: 17, e: 1, lid: -1, at: 'ruby', sy: .15, env: .9 },
    wlos: { rx: .34, ry: 3.9, H: 32, W: 16, e: 1, lid: -1, at: 'wlos', sy: .13 },
    balans: { rx: .34, ry: 4.08, H: 34, W: 17, e: 1, lid: -1, at: 'balans', sy: .13 },
    sprezyna: { rx: .5, ry: 4.15, H: 46, W: 24, e: 1, lid: -1, at: 'sprezyna', sy: .13 },
    calosc: { rx: 1.1, ry: 5.4, H: 140, W: 66, e: 1 },
    stol: { ...bench, ry: 5.4, rx: .6, H: K.h / .72, W: K.w / .92, sy: -.1 },
    krople: { ...bench, ry: 5.4, rx: .6, H: 15, W: 7.4, x: G.cell[0], y: G.cell[1], sy: .14, solo: 1 },
    odjazd: { ...bench, ry: 5.4, rx: .6, H: K.h / .8, W: K.w / .84 },
    sklad: { rx: -.26, ry: TURN - .5, rz: .06, W: 52, ...fit('sklad', '.txt') },
    regul: { rx: -.2, ry: 3.36, W: 50, lid: -1, ...fit('regul', '.txt', 90) },
    cena: { rx: -.2, ry: TURN - .42, rz: .05, W: 54, ...fit('cena', 'form', vh < 700 ? 40 : 0, 30) },
    koniec: { rx: -.24, ry: TURN - .34, rz: .06, W: 54, sx: -.012, ...fit('koniec', 'h2', vh < 700 ? 60 : 0) },
  };
};
// sekcja, ułamek jej przypiętej części, dodatek w wysokościach okna, poza
const SCRIPT = [
  ['start', 0, 0, 'hero'], ['sluch', 0, -.1, 'sluch'], ['sluch', 1, 0, 'sluch2'],
  ['srodek', 0, -.12, 'wybuch'], ['srodek', .16, 0, 'wybuch2'],
  ['srodek', .26, 0, 'ruby'], ['srodek', .37, 0, 'ruby'], ['srodek', .46, 0, 'wlos'], ['srodek', .56, 0, 'wlos'], ['srodek', .65, 0, 'balans'], ['srodek', .74, 0, 'balans'], ['srodek', .83, 0, 'sprezyna'], ['srodek', .91, 0, 'sprezyna'],
  ['srodek', 1, .12, 'calosc'], ['stol', 0, -.04, 'stol'], ['stol', 1, 0, 'stol'],
  ['olej', 0, -.05, 'krople'], ['olej', 1, .08, 'krople'], ['sklad', 0, -.3, 'odjazd'], ['sklad', .82, 0, 'sklad'], ['sklad', 1, 0, 'sklad'],
  ['regul', 0, -.06, 'regul'], ['regul', 1, 0, 'regul'], ['cena', 0, -.06, 'cena'], ['cena', 1, 0, 'cena'], ['koniec', 0, 0, 'koniec'],
];

// ================= LITERY =================
// Jedna z trzech liter jest zawsze najszersza. Co sekundę szerokość przeskakuje na następną.
const words = $$('.word').map(el => ({ el, i: $$('i', el) }));
const ruler = document.body.appendChild(Object.assign(document.createElement('span'), { ariaHidden: 'true' }));
ruler.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;font:900 200px/1 Anybody';
const adv = {}; let sets = [], step = 0;
function measureLetters() {
  for (const c of 'CYK') adv[c] = [50, 75, 100, 125, 150].map(w => { ruler.style.fontVariationSettings = `"wdth" ${w}`; ruler.textContent = c; return ruler.getBoundingClientRect().width / 200; });
}
const width = (c, w) => { const q = (clamp(w, 50, 150) - 50) / 25, i = min(3, q | 0); return mix(adv[c][i], adv[c][i + 1], q - i); };
function fitWords() {
  const W = words[0].el.clientWidth, vh = innerHeight, tall = innerWidth / vh < 1.05, head = tall ? .1 * vh : max(.135 * vh, 60);
  let px = (tall ? .34 : .5) * vh / .7, big = 150; const least = b => max(...[0, 1, 2].map(i => [...'CYK'].reduce((s, c, j) => s + width(c, i === j ? b : 52), 0)));
  if (!tall) { const a = $('.aside'); px = min(px, (a.getBoundingClientRect().top - a.closest('.pin').getBoundingClientRect().top - head - 22) / .7); } // w niskim oknie litery kończą się nad tekstem
  while (least(big) * px > W * .97 && big > 92) big -= 2;
  px = min(px, W * .97 / least(big));
  sets = [0, 1, 2].map(i => { let a = 50, b = 150; for (let n = 0; n < 18; n++) { const m = (a + b) / 2; [...'CYK'].reduce((s, c, j) => s + width(c, i === j ? big : m), 0) * px < W * .975 ? a = m : b = m; } return [0, 1, 2].map(j => i === j ? big : a); });
  const top = head - px * .097;
  for (const w of words) { w.el.style.fontSize = px + 'px'; w.el.style.paddingTop = top + 'px'; }
  showWord(step, true);
}
function showWord(i, now) {
  for (const w of words) w.i.forEach((el, j) => {
    const to = `"wdth" ${sets[i % 3][j].toFixed(1)}`; if (now || calm) { el.getAnimations().forEach(a => a.cancel()); el.style.fontVariationSettings = to; return; }
    const from = getComputedStyle(el).fontVariationSettings; el.getAnimations().forEach(a => a.cancel()); el.style.fontVariationSettings = to;
    if (w.near) el.animate([{ fontVariationSettings: from }, { fontVariationSettings: to }], { duration: 260, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  });
}

// ================= START =================
const theme = $('meta[name=theme-color]'), canvas = $('#scene'), cx = { ruby: [184, 15, 46], salmon: [255, 196, 180], night: [18, 5, 8], pink: [255, 208, 194], wine: [142, 11, 36], lume: [201, 255, 176], room: [255, 220, 210] };
const blend3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const st = { ...BASE, turn: 0, slide: 0, reg: 0, wind: 0, run: 1, dark: 0, fog: 0, scratch: 0, fly: 0, bg: new T.Color('#b80f2e'), hover: null, t: 0, tx: 0, ty: 0 };
const sec = {}; let stage, keys = [], pos = scrollY, vh = innerHeight, wide = true, lastW = 0, P = {}, focus = {};
const v0 = new T.Vector3(), v1 = new T.Vector3();

// w pionie zegarek zajmuje dokładnie to miejsce, które zostaje nad tekstem
const fit = (id, q, up = 0, pad = 0) => {
  const pin = $('.pin', sec[id].el), t = 58 - up, h = max(170, $(q, pin).getBoundingClientRect().top - pin.getBoundingClientRect().top - 14 - pad - t);
  return { H: 53 * vh / h, sy: .5 - (t + h / 2) / vh };
};
// w poziomie staje w połowie drogi między nagłówkiem a tekstem z prawej
const between = (id, q, mid, lo, hi) => { const r = document.createRange(), pin = $('.pin', $('#' + id)); r.selectNodeContents($(q + ' .ln:last-child', pin)); return clamp((r.getBoundingClientRect().right + $('.aside', pin).getBoundingClientRect().left) / 2 / innerWidth - mid, lo, hi); };
function plan(force) {
  const w = innerWidth, h = touch ? canvas.clientHeight : innerHeight; if (!force && touch && w === lastW) return; lastW = w;
  vh = $('.pin').clientHeight; wide = w / h > 1.05;
  stage.resize(w, h, dpr, w / h * (wide ? .93 / .7 : .92 / .72)); fitWords();
  for (const s of $$('section')) sec[s.id] = { el: s, pin: $('.pin', s), top: s.offsetTop, h: s.offsetHeight };
  const hear = $('#hear'); hear.style.top = sec.sluch.top + 'px'; hear.style.height = sec.sluch.h + 'px';
  fitSelects(); const p = poses(wide, stage, fit); P = {}; for (const k in p) P[k] = { ...BASE, ...p[k] };
  keys = SCRIPT.map(([id, t, d, name]) => ({ y: sec[id].top + t * (sec[id].h - vh) + d * vh, p: P[name] }));
  for (const c of [wave, tape]) c.fit(); namePart(part, true);
}
function sample(y, out) {
  let i = 0; while (i < keys.length - 2 && y > keys[i + 1].y) i++;
  const a = keys[i], b = keys[i + 1], q = smooth(clamp((y - a.y) / (b.y - a.y || 1)));
  for (const k of NUM) out[k] = mix(a.p[k], b.p[k], q); out.H = max(out.H, out.W / stage.size.a);
  a.p.at ? stage.where(focus[a.p.at], out, v0) : v0.set(0, 0, 0); b.p.at ? stage.where(focus[b.p.at], out, v1) : v1.set(0, 0, 0); v0.lerp(v1, q);
  out.x += v0.x; out.y += v0.y; out.z += v0.z; return out;
}
const inside = (id, m = .5) => { const s = sec[id]; return s && pos > s.top - vh * m && pos < s.top + s.h - vh * (1 - m); };
const local = id => { const s = sec[id]; return (pos - s.top) / (s.h - vh); };

// ================= CZĘŚCI NA STOLE =================
const pname = $('#pname'), pinfo = $('#pinfo'), blank = [pname.textContent, touch ? 'Dotknij dowolnej, powiemy, co robi.' : pinfo.textContent]; let part = null, tour = 0;
function setWidth(el, room, lo = 50, hi = 118) { // napis zawsze wypełnia ten sam wiersz: długie nazwy zwężają się, krótkie rosną
  for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; el.style.fontStretch = m + '%'; el.scrollWidth > room ? hi = m : lo = m; } el.style.fontStretch = lo + '%';
}
function namePart(p, force) {
  if (p === part && !force) return; part = p; pname.textContent = p ? p.name : blank[0].replace(/^\d+/, stage.parts.length); pinfo.textContent = p ? p.info : blank[1];
  pname.style.width = 'max-content'; const box = pname.parentElement, room = wide ? (box.clientWidth - innerWidth * .04) * 60 / 94 : box.clientWidth; setWidth(pname, room); pname.style.width = '';
}

// ================= DŹWIĘK W OBRAZIE =================
const paper = el => { const g = el.getContext('2d'), o = { el, g, w: 1, h: 1, fit() { const r = el.getBoundingClientRect(), d = min(2, devicePixelRatio); o.w = r.width; o.h = r.height; el.width = max(1, r.width * d); el.height = max(1, r.height * d); g.setTransform(d, 0, 0, d, 0, 0); } }; return o; };
const wave = paper($('#wave')), tape = paper($('#tape')), hash = n => { const x = sin(n * 127.1) * 43758.5453; return x - Math.floor(x) - .5; };
const pulse = u => { let v = 0; for (const [at, a] of [[0, .42], [.09, .3], [.21, 1]]) if (u > at) v += a * exp(-(u - at) * 13); return v; };
function drawWave(beats, fg) { // zapis z mikrofonu: pięć uderzeń na sekundę
  const { g, w, h } = wave; g.clearRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = w < 500 ? 2 : 3; g.lineJoin = 'bevel'; g.beginPath();
  const n = w < 500 ? 4 : 9; for (let x = 0; x <= w; x += 4) { const b = beats - (1 - x / w) * n, i = Math.floor(b), a = pulse(b - i) * (i & 1 ? .82 : 1) + .012, y = a * h * .5 * (.35 + abs(sin(x * 2.3 + i * 5)) * .65) * (x / 4 & 1 ? 1 : -1); g.lineTo(x, h / 2 + y); } g.stroke();
}
let err = 47;
function drawTape(beat, fg) { // chronokomparator: każda kropka to jedno uderzenie, nachylenie to błąd chodu
  const { g, w, h } = tape, n = round(w / 4.2), k = w / n; g.clearRect(0, 0, w, h); g.fillStyle = fg;
  for (let i = 0; i <= n; i++) { const b = beat - n + i, y = h / 2 - (i / n - .5) * err / 60 * h * 1.05 + hash(b) * h * .022 + (b & 1 ? 1 : -1) * h * .055; g.fillRect(i * k - 1.5, y - 1.5, 3, 3); }
}

// ================= REGULATOR =================
const reg = $('#reg'), rate = $('#rate'); let good = false, notch = 0;
function setRate() {
  err = round(47 + reg.value * .6); const ok = err >= -4 && err <= 6;
  rate.innerHTML = ok ? `<b>Cyk.</b> <span>${err > 0 ? '+' : err < 0 ? '−' : ''}${abs(err)} s na dobę. To norma chronometru.</span>` : `<b>${err > 0 ? '+' : '−'}${abs(err)}</b> <span>sekund na dobę</span>`;
  const q = round(reg.value / 6); if (q !== notch) { notch = q; sound.snap(1.6); } if (ok && !good) sound.clink(6, 0); good = ok; tape.dirty = true;
}
reg.addEventListener('input', setRate);

// ================= WYCENA =================
const PRICE = { automat: 460, reczny: 380, chrono: 780, stary: 540 };
const FAULT = {
  spieszy: [.3, '3 dni', 'Pewnie wystarczy regulacja.'],
  pozni: [1, '3 tygodnie', 'To zwykle stary olej, czyli pełny serwis.'],
  stoi: [1, '3 tygodnie', 'Pełny serwis. Nowa sprężyna jest w cenie.'],
  para: [.45, '2 dni', 'Przynieś go dziś, rdza nie czeka. Osuszymy i wymienimy uszczelki.'],
  rysy: [.5, '7 dni', 'Szkło mineralne wymieniamy, akrylowe da się wypolerować.'],
};
const kind = $('#kind'), fault = $('#fault'), cost = $('#cost'); let shown = 140, wanted = 140;
function setPrice() { const [m, t, why] = FAULT[fault.value]; wanted = round(PRICE[kind.value] * m / 10) * 10; $('#when').textContent = t; $('#why').textContent = why; if (!stage) cost.textContent = shown = wanted; fitSelects(); }
function fitSelects() { if (CSS.supports('field-sizing', 'content')) return; for (const s of [kind, fault]) { const c = getComputedStyle(s); ruler.style.font = c.font; ruler.style.letterSpacing = c.letterSpacing; ruler.style.fontVariationSettings = 'normal'; ruler.textContent = s.selectedOptions[0].text; s.style.width = Math.ceil(ruler.getBoundingClientRect().width) + 4 + 'px'; } ruler.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none;font:900 200px/1 Anybody'; }
kind.addEventListener('change', setPrice); fault.addEventListener('change', setPrice);

// ================= ŚWIATŁO, DŹWIĘK, SKOKI =================
const light = $('#light'), snd = $('#sound'), listen = $('#listen'); let dark = 0;
light.addEventListener('click', () => { dark = dark ? 0 : 1; light.textContent = dark ? 'Zapal światło' : 'Zgaś światło'; light.setAttribute('aria-pressed', !!dark); sound.snap(.8); });
const flip = async () => { const on = await sound.toggle(); snd.textContent = on ? 'Wycisz' : 'Włącz dźwięk'; listen.textContent = on ? 'Wycisz' : 'Posłuchaj'; snd.setAttribute('aria-pressed', on); };
snd.addEventListener('click', flip); listen.addEventListener('click', flip);
let jump = 0; const from = { ...BASE };
function go(id) { // skrót przez całą stronę: zegarek przelatuje prosto do nowej pozy
  Object.assign(from, st); jump = calm ? 0 : 1; const y = sec[id].top; scrollTo({ top: y, behavior: 'instant' }); pos = y; history.replaceState(null, '', '#' + id);
  const h = $('h1,h2,select', sec[id].el); h && (h.tabIndex < 0 && (h.tabIndex = -1), h.focus({ preventScroll: true }));
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && stage) { e.preventDefault(); go(a.hash.slice(1)); } });
$('#cena form').addEventListener('submit', e => { e.preventDefault(); stage ? go('koniec') : $('#koniec').scrollIntoView(); });

// ================= WSKAŹNIK =================
const ptr = { x: 0, y: 0, px: -1, py: -1, tx: 0, ty: 0, spin: 0, v: 0, drag: null };
addEventListener('pointermove', e => {
  ptr.px = e.clientX; ptr.py = e.clientY; if (e.pointerType === 'mouse') { ptr.tx = e.clientX / innerWidth - .5; ptr.ty = e.clientY / innerHeight - .5; }
  if (ptr.drag !== null) { ptr.v = (e.clientX - ptr.drag) * .009; ptr.spin += ptr.v; ptr.drag = e.clientX; }
});
const grab = e => { if (e.target.closest('a,button,input,select')) return; ptr.drag = e.clientX; };
for (const id of ['start', 'koniec']) $('#' + id).addEventListener('pointerdown', grab);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { ptr.drag = null; });
$('#stol').addEventListener('click', e => { if (touch) { tour = 1e9; ptr.px = e.clientX; ptr.py = e.clientY; namePart(stage.pick(e.clientX, e.clientY)); st.hover = part; } });
document.addEventListener('pointerleave', () => { ptr.px = -1; });

// ================= NAPISY =================
const caps = $$('[data-t]').map(el => { const [a, b] = el.dataset.t.split(' ').map(Number); return { el, a, b, id: el.closest('section').id, part: el.dataset.part, on: 0 }; }), lead = $('#lead'), line = $$('path', lead), dot = $('circle', lead);
function captions(dt) {
  let act = null;
  for (const c of caps) { const t = inside(c.id, 1) ? local(c.id) : -9, on = t >= c.a && t < c.b; if (on !== !!c.on) { c.on = on ? 1 : 0; c.el.classList.toggle('on', on); if (on) { c.t = 0; !calm && widen($('h2,h3', c.el)); } } if (on) act = c; }
  if (!act || !act.part) { lead.style.opacity = 0; return; }
  act.t = min(1, act.t + dt * 2.6); const b = act.el.getBoundingClientRect(), p = stage.where(focus[act.part], st, v1), [x, y] = stage.project(p.x, p.y, p.z), q = calm ? 1 : ease(act.t);
  const x0 = wide ? b.right : b.left + b.width * .5, y0 = wide ? b.top + b.height * .5 : b.top, mx = wide ? x0 + (x - x0) * .3 : x0, my = wide ? y0 : y0 + (y - y0) * .4;
  const l1 = Math.hypot(mx - x0, my - y0), l = l1 + Math.hypot(x - mx, y - my); for (const n of line) { n.setAttribute('d', `M${x0} ${y0}L${mx} ${my}L${x} ${y}`); n.style.strokeDasharray = `${l * q} ${l}`; } dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.style.opacity = q > .97 ? 1 : 0; lead.style.opacity = 1;
}
const widen = el => { for (const [i, l] of (el.children.length ? [...el.children] : [el]).entries()) l.animate([{ fontStretch: '50%' }, { fontStretch: getComputedStyle(l).fontStretch }], { duration: 420, delay: i * 200, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }); };
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.was) { e.target.was = 1; !calm && widen(e.target); } if (!e.isIntersecting) e.target.was = 0; }), { threshold: .6 });
$$('h2:not(.sr):not(#pname)').forEach(h => h.closest('[data-t]') || seen.observe(h));

// ================= KLATKA =================
let dpr = min(devicePixelRatio || 1, 2), last = 0, intro = 0, born = 0, colour = '', slow = [], span = 0, was = 0, back = 0, cap = 0;
// Wolne klatki: zmniejszamy rozdzielczość. Jeśli to nic nie daje, winny jest limit klatek (np. oszczędzanie baterii), więc wraca ostry obraz.
function tune(m) {
  if (cap) { if (m < cap * 1.4) return; cap = was = 0; }
  let to = 0; if (was && m > was * .93) { to = back; cap = m; } else if (m > .031 && dpr > .7) { back = dpr; was = m; to = max(.7, dpr * .8); } else was = 0;
  if (to) { dpr = to; stage.resize(stage.size.w, stage.size.h, dpr, stage.size.w / stage.size.h * (wide ? .93 / .7 : .92 / .72)); }
}
function flat() { // bez karty graficznej zostaje zwykła strona z obrazem
  stage = null; canvas.replaceWith(canvas.cloneNode()); root.removeAttribute('style'); root.classList.remove('night'); document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'flat.css' }));
}
function loop(now) {
  if (!stage) return; requestAnimationFrame(loop);
  const raw = (now - last) / 1000, dt = min(.05, raw); last = now; st.t += dt;
  if (raw < .25) { slow.push(raw); span += raw; if (slow.length > 49 || (span > 1.2 && slow.length > 9)) { tune(slow.sort((a, b) => a - b)[slow.length >> 1]); slow = []; span = 0; } }
  pos = calm ? scrollY : mix(scrollY, pos, exp(-dt * 7.5));
  sample(pos, st);
  if (jump > 0) { jump = max(0, jump - dt / 1.15); const q = ease(jump); for (const k of NUM) st[k] = mix(st[k], from[k], q); }

  // ruch dłoni, obrót przeciąganiem i wlot części na początku
  ptr.x += (ptr.tx - ptr.x) * (1 - exp(-dt * 5)); ptr.y += (ptr.ty - ptr.y) * (1 - exp(-dt * 5));
  if (ptr.drag === null) { ptr.spin *= exp(-dt * 1.6); }
  const free = 1 - st.k, open = inside('start') || inside('koniec'); st.ry += (ptr.x * .34 + (open ? ptr.spin : 0)) * free; st.rx += ptr.y * .26 * free; if (!calm) st.ry += sin(st.t * .5) * .035 * free * (1 - st.e);
  if (intro > 0) { born ||= now; intro = max(0, 1 - (now - born) / 2500); const q = ease(clamp(intro * 1.25 - .02)); st.fly = clamp(intro * 1.09 - .09); st.ry -= q * 1.5; st.rx += q * .3; st.H *= 1 + q * .35; } else st.fly = 0;

  // zegarek tyka tylko wtedy, gdy jest złożony; w wycenie udaje usterkę
  const act = inside('cena') ? fault.value : '', d = 1 - exp(-dt * 4); stage.time.rate = act === 'spieszy' ? 45 : act === 'pozni' ? .12 : 1; if (!act) stage.time.extra = 0;
  st.run = st.e < .02 && st.k < .02 && !st.fly && act !== 'stoi' ? 1 : 0; st.fog += ((act === 'para') - st.fog) * d; st.scratch += ((act === 'rysy') - st.scratch) * d;
  st.reg += (reg.value / 100 - st.reg) * (1 - exp(-dt * 12)); st.wind = pos / vh * 1.6;
  st.dark += (dark - st.dark) * (1 - exp(-dt * (dark ? 5 : 9)));
  const hand = !touch && ptr.px >= 0, f = 1 - exp(-dt * 14); // po ciemku kursor świeci jak latarka
  st.tx += ((hand ? ptr.px : innerWidth * (.5 + .34 * sin(st.t * .8))) - st.tx) * f; st.ty += ((hand ? ptr.py : vh * (.42 + .2 * sin(st.t * 1.3))) - st.ty) * f;

  // kolory strony i metalu zmieniają się razem
  const bg = blend3(blend3(cx.ruby, cx.salmon, st.ink), cx.night, st.dark), fg = blend3(blend3(cx.pink, cx.wine, st.ink > .5 ? 1 : 0), cx.lume, st.dark), key = [...bg, ...fg].map(round).join();
  const ink = `rgb(${fg.map(round)})`; if (key !== colour) { colour = key; root.style.setProperty('--bg', `rgb(${bg.map(round)})`); root.style.setProperty('--fg', ink); root.classList.toggle('night', st.dark > .5); const tint = st.dark > .5 ? '#120508' : st.ink > .5 ? '#ffc4b4' : '#b80f2e'; if (theme.content !== tint) theme.content = tint; }
  const am = blend3(cx.ruby, cx.room, st.ink); st.bg.setRGB(am[0] / 255, am[1] / 255, am[2] / 255, T.SRGBColorSpace);

  // na telefonie tekst znika, zanim wjedzie na zegarek
  for (const id in sec) { const s = sec[id], o = wide || id === 'koniec' ? 1 : clamp(1 - (scrollY - s.top - s.h + vh) / (.24 * vh)); if (o !== s.o) { s.o = o; s.pin.style.opacity = o === 1 ? '' : o; } }

  // część pod palcem
  if (inside('stol', .12) && st.k > .97) {
    if (touch) { tour += dt; if (tour < 1e8 && tour > 1.7) { tour = 0; const p = stage.parts[(Math.random() * stage.parts.length) | 0]; namePart(p); st.hover = p; } }
    else { const p = ptr.px < 0 ? null : stage.pick(ptr.px, ptr.py); namePart(p); st.hover = p; }
  } else if (part || st.hover) { namePart(null); st.hover = null; }

  st.oil = P.krople && inside('olej', 1) ? clamp((local('olej') + .12) / 1.05) : 0;
  stage.view(st.H, st.x, st.y, st.sx, st.sy, st.z); stage.frame(dt, st); captions(dt);
  words[0].near = pos < vh * 1.1; words[1].near = pos > sec.koniec.top - vh * 1.1;
  if (inside('sluch', 1)) drawWave(stage.time.shown * 5, ink);
  if (inside('regul', 1)) { const b = stage.time.beat; if (b !== tape.beat || tape.dirty || tape.ink !== ink) { tape.beat = b; tape.ink = ink; tape.dirty = false; drawTape(b, ink); } }
  if (shown !== wanted) { const s = max(10, round(abs(wanted - shown) / 60) * 10); shown = abs(wanted - shown) <= s ? wanted : shown + Math.sign(wanted - shown) * s; cost.textContent = shown; }
}

// ================= BUDOWA =================
async function start() {
  await Promise.all([document.fonts.load('900 40px Anybody', 'CYK'), document.fonts.load('400 20px Brygada')]).catch(() => {});
  measureLetters(); fitWords(); words[0].near = true;
  const next = () => { if (!calm && !document.hidden) showWord(step = (step + 1) % 3); }, idle = setInterval(next, 1000); // litery tykają, zanim zegarek się zbuduje
  try { stage = await createStage(canvas, { hi: !touch && innerWidth > 820 }); } catch (e) { return flat(); }
  const by = n => stage.parts.find(p => p.name === n), N = stage.parts.length;
  focus = { ruby: stage.parts.filter(p => p.group === 3)[2], wlos: by('Włos'), balans: by('Balans'), sprezyna: by('Sprężyna napędowa') };
  $$('[data-n]').forEach(e => { e.textContent = N; });
  $('#plist').innerHTML = [...new Map(stage.parts.map(p => [p.name, p.info]))].map(([n, i]) => `<li>${n}. ${i}</li>`).join('');
  stage.onBeat = i => { sound.tick(i); if (i % 5 === 0) next(); };
  stage.onLand = p => sound.clink(p.bb.max.x - p.bb.min.x, clamp((p.cell[0] / stage.knoll.w) * 1.4, -1, 1));
  plan(true); setPrice(); shown = wanted; cost.textContent = shown; setRate();
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => stage && plan(), 80); });
  if (location.hash && sec[location.hash.slice(1)]) scrollTo(0, sec[location.hash.slice(1)].top);
  await stage.ready(); pos = scrollY; intro = !calm && pos < innerHeight * .3 ? 1 : 0; canvas.addEventListener('webglcontextrestored', () => location.reload());
  sample(pos, st); stage.view(st.H, st.x, st.y, st.sx, st.sy, st.z); if (stage.warm(st) > 300) return flat(); last = performance.now(); // ponad 300 ms na klatkę to liczenie bez karty graficznej
  clearInterval(idle); canvas.classList.add('on'); requestAnimationFrame(loop);
}
start();
