// Квартирний Радар: живі дані, камера за прокруткою, фільтр, бірка, вічко, квитанція, лист.
import { createScene } from './scene.js';
import { settle, DISTRICTS } from './city.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
const NATALI = 'https://natali-exclusive.github.io/', OKSANA = 'https://oksana-expert.github.io/', TG = 'https://t.me/padayu322';
const num = n => Math.round(n).toLocaleString('uk-UA').replace(/\s/g, '\u00a0');
const word = (n, one, few, many) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? one : d > 1 && d < 5 && (h < 11 || h > 14) ? few : many; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = t => t * t * (3 - 2 * t);
const kyiv = (d, o) => new Intl.DateTimeFormat('uk-UA', { timeZone: 'Europe/Kyiv', ...o }).format(d);
const ago = t => {
  const m = Math.max(1, Math.round((Date.now() - t) / 6e4)), h = Math.round(m / 60), d = Math.round(h / 24);
  const say = (n, ...w) => `${n === 1 ? '' : n + '\u00a0'}${word(n, ...w)}\u00a0тому`;
  return m < 60 ? say(m, 'хвилину', 'хвилини', 'хвилин') : h < 24 ? say(h, 'годину', 'години', 'годин') : d < 14 ? say(d, 'день', 'дні', 'днів') : kyiv(t, { day: 'numeric', month: 'long' });
};
const when = d => { const day = o => kyiv(o, { day: 'numeric', month: 'long' }), hm = kyiv(d, { hour: '2-digit', minute: '2-digit' }); return day(d) === day(Date.now()) ? `сьогодні о ${hm}` : day(d) === day(Date.now() - 864e5) ? `вчора о ${hm}` : `${day(d)} о ${hm}`; };
const money = f => `${num(f.price)}\u00a0${f.deal ? 'грн' : '$'}`;
const params = f => [f.rooms ? `${f.rooms} ${word(f.rooms, 'кімната', 'кімнати', 'кімнат')}` : '', f.area ? `${num(f.area)}\u00a0м²` : '', f.floor && f.floors ? `${f.floor} поверх із ${f.floors}` : ''].filter(Boolean).map(s => s.replaceAll(' ', '\u00a0')).join(', ');
const stub = i => i.naturalWidth === 0 || /olxcdn/.test(i.src) && i.naturalWidth === 500 && i.naturalHeight === 500;  // OLX віддає сіру заглушку, коли фото вже видалено
const page = f => `${NATALI}o/${f.n}.html`;

/* ---------- дані ---------- */
let flats = [], map = null, live = false, seen = 0;
const DI = new Map(DISTRICTS.map((d, i) => [d.id, i]));
const fromSnap = a => ({ n: a[0], deal: a[1], price: a[2], rooms: a[3], floor: a[4], floors: a[5], area: a[6], district: a[7], born: a[8] * 6e4 });
const fromLive = x => ({ n: x.n, deal: x.dl === 'r' ? 1 : 0, price: x.p || 0, rooms: +x.r || 0, floor: x.l || 0, floors: x.f || 0, area: x.s || 0, district: DI.get(String(x.ds || '').trim()) ?? -1, born: x.cr ? Date.parse(x.cr) : 0, img: x.i, title: x.t, addr: x.a });
const setCount = (who, n) => $$(`[data-count=${who}]`).forEach(e => e.textContent = num(n));
const setTime = (who, d) => $$(`[data-time=${who}]`).forEach(e => e.textContent = when(d));

async function liveNatali() {
  const r = await fetch(NATALI + 'index.html', { signal: AbortSignal.timeout?.(15000) }), t = await r.text(), i = t.indexOf('const D='), e = t.indexOf('}];', i);
  if (!r.ok || i < 0 || e < 0) throw new Error('no data');
  const D = JSON.parse(t.slice(i + 8, e + 2)).map(fromLive); if (!D.length) throw new Error('empty');
  return { D, at: new Date(r.headers.get('Last-Modified') || Date.now()) };
}
async function liveOksana() {  // потрібні лише перші кілобайти: кількість стоїть у шапці сторінки
  const stop = new AbortController(), r = await fetch(OKSANA + 'index.html', { signal: stop.signal }), rd = r.body.getReader(), dec = new TextDecoder(); let t = '', m; setTimeout(() => stop.abort(), 15000);
  for (let k = 0; k < 40 && !(m = t.match(/data-n="(\d+)"[^<]*<\/[a-z]+>\s*<[^>]*>Об.єктів|>(\d{2,6})<\/[a-z]+>\s*<[^>]*>\s*Об.єктів зараз/)); k++) { const c = await rd.read(); if (c.done) break; t += dec.decode(c.value, { stream: true }); }
  const at = new Date(r.headers.get('Last-Modified') || Date.now()); stop.abort(); return { n: m ? +(m[1] || m[2]) : 0, at };
}

/* ---------- сцена й камера ---------- */
const cv = $('#city'), sec = id => document.getElementById(id);
let S = null, shape = '', keys = {}, stops = [], cam = null, mode = '', dirty = true, hours = 0;

const lerp = (a, b, t) => a + (b - a) * t, mix = (a, b, t) => ({ p: a.p.map((v, i) => lerp(v, b.p[i], t)), t: a.t.map((v, i) => lerp(v, b.t[i], t)), fov: lerp(a.fov, b.fov, t), sx: lerp(a.sx, b.sx, t), sy: lerp(a.sy, b.sy, t), haze: lerp(a.haze, b.haze, t), night: lerp(a.night, b.night, t) });
function setKeys() {
  const W = innerWidth, edge = q => $(q).getBoundingClientRect().right / W, pi = edge('.intro'), pf = edge('#flt'), pd = edge('.clock');  // де закінчується табличка з текстом
  const free = 1 - pd - .035, far = innerHeight / (2 * Math.tan(Math.PI * 16 / 180) * W * free / 81), mid = pd + .02 + free / 2;  // фасад рівно на вільне місце
  const k = (b, p, t, fov, sx = 0, sy = 0, haze = 1, night = 0) => ({ p: b.at(...p), t: b.at(...t), fov, sx, sy, haze, night }), h = S.city.hero, f = S.facade;
  keys = shape === 'tall'
    ? { hero: k(h, [92, 5, 68], [3, 20, 0], 51, -.03, .05), city: k(h, [16, 78, 250], [4, 8, -46], 44, 0, .32, .5), front: k(f, [0, 25, 158], [0, 25, 0], 37, 0, .15, .7), front2: k(f, [0, 25, 150], [0, 25, 0], 37, 0, .15, .7), night: k(h, [92, 5, 68], [3, 20, 0], 51, -.03, -.20, 1, 1) }
    : { hero: k(h, [66, 5, 86], [4, 16, -2], 36, .31 + (pi - .383) * 2, -.44), city: k(h, [44, 62, 196], [34, 6, -70], 34, .51 + (pf - .394) * 2, .04, .5), front: k(f, [0, 13, far + 11], [0, 17, 0], 32, mid * 2 - 1, -.10, .85), front2: k(f, [0, 13, far + 6], [0, 17, 0], 32, mid * 2 - 1, -.10, .85), night: k(h, [66, 5, 86], [4, 16, -2], 36, .24, -.40, 1, 1) };
}
function measure() {
  const vh = innerHeight, y = id => sec(id).offsetTop, H = id => sec(id).offsetHeight;
  stops = [[0, 'hero'], [y('filtr') - vh * .12, 'city'], [y('filtr') + H('filtr') - vh, 'city'], [y('doby') - vh * .05, 'front'], [y('doby') + H('doby') - vh, 'front2'], [y('ostanni') + vh, 'front2'], [y('nich') - vh, 'night'], [y('nich') + H('nich'), 'night']];
}
function district(i) {  // політ до району
  const d = S.city.districts[i], [x, z] = d.center, c = Math.cos(d.yaw), s = Math.sin(d.yaw), at = (lx, ly, lz) => [x + c * lx + s * lz, ly, z - s * lx + c * lz];
  return shape === 'tall' ? { ...keys.city, p: at(8, 62, 205), t: at(0, 14, -20) } : { ...keys.city, p: at(18, 54, 172), t: at(0, 17, -24) };
}
function goal(y) {
  let i = 1; while (i < stops.length - 1 && y > stops[i][0]) i++;
  const [y0, a] = stops[i - 1], [y1, b] = stops[i], get = n => n === 'city' && flt.district >= 0 ? district(flt.district) : keys[n];
  return mix(get(a), get(b), ease(clamp((y - y0) / Math.max(1, y1 - y0))));
}

/* ---------- світло ---------- */
const flt = { deal: [true, true], rooms: new Set(), max: 8, district: -1 };
const LIMIT = [[2e4, 3e4, 4e4, 5e4, 7e4, 1e5, 15e4, 25e4], [6e3, 8e3, 1e4, 12e3, 15e3, 2e4, 3e4, 5e4]];
const limit = deal => flt.max > 7 ? Infinity : LIMIT[deal][flt.max];
const fits = f => flt.deal[f.deal] && (!flt.rooms.size || flt.rooms.has(Math.min(4, f.rooms))) && f.price <= limit(f.deal) && (flt.district < 0 || f.district === flt.district);
// години від публікації, коли зникали 59 зі 109 оголошень власників (оцінка Каплана-Меєра, 19-22.12.2026)
const OFF = [5.6, 6.4, 6.6, 6.7, 7.9, 8.1, 8.4, 8.9, 10.2, 10.2, 11.4, 11.6, 24.3, 24.3, 31.9, 31.9, 32, 32, 32.1, 32.1, 32.1, 32.1, 32.2, 32.2, 32.3, 32.3, 32.3, 32.4, 32.4, 32.5, 32.5, 32.9, 32.9, 33, 33, 33, 33, 33.1, 33.1, 33.1, 33.1, 33.2, 33.2, 33.4, 33.4, 33.4, 33.4, 33.5, 33.5, 51.4, 51.4, 51.4, 51.7, 51.7, 51.7, 53.1, 53.1, 53.1, 53.1];
let offAt = [];
function prepDoby() {
  const n = S.facade.count, ids = [...Array(n).keys()]; let s = 42; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  offAt = new Array(n).fill(-1); for (let i = 0; i < 109; i++) offAt[ids[i]] = i < OFF.length ? OFF[i] : 999;
}
function relight(delay) {
  if (!S || !map) return; const F = S.facade; dirty = true;
  if (mode === 'doby') S.lights(i => { const k = i - F.first; return k >= 0 && k < F.count && offAt[k] > hours ? 1 + (k * 7 % 3 === 0) : 0; }, delay || (() => Math.random() * .25));
  else if (mode === 'nich') S.lights(i => map.taken[i] >= 0 && (i * 2654435761 >>> 0) % 100 < 13 ? 1 : 0, delay);
  else S.lights(i => { const f = map.taken[i]; return f < 0 || !fits(flats[f]) ? 0 : 1 + flats[f].deal; }, delay);
}
function sweep() {  // перше вмикання: радар на даху робить оберт
  const W = S.city.wins, [dx, , dz] = S.dish; mode = 'city';
  relight(i => { const a = Math.atan2(W[i * 9] - dx, W[i * 9 + 2] - dz); return .25 + (a / Math.PI + 1) * 1.1 + Math.random() * .35; });
}
function useFlats(list) {
  flats = list.sort((a, b) => a.n - b.n); if (S) map = settle(S.city, flats); counts();
}
function counts() {
  if (!flats.length) return;  // база ще в дорозі або не завантажилась
  const ok = flats.filter(fits), now = live ? Date.now() : seen, fresh = ok.filter(f => f.born > now - 864e5 && f.born <= now + 36e5).length;
  $('#hits').textContent = ok.length ? `Підходить ${num(ok.length)} ${word(ok.length, 'квартира', 'квартири', 'квартир')}.` : 'Жодної квартири.';
  $('#fresh').textContent = !ok.length ? 'Таку робот чекатиме й напише, щойно вона з’явиться.' : fresh ? `За останню добу ${word(fresh, 'додалася', 'додалося', 'додалося')} ${fresh}.` : 'За останню добу нових не було, робот чекає.';
}

/* ---------- фільтр ---------- */
$('#ds').innerHTML = DISTRICTS.map((d, i) => `<button type="button" class="win" data-ds="${i}" aria-pressed="false">${d.id.replace('Амур-Нижньодніпровський', 'Амур-Нижньодн.')}</button>`).join('');
$('#dsel').innerHTML = '<option value="-1">Усі райони Дніпра</option>' + DISTRICTS.map((d, i) => `<option value="${i}">${d.id}</option>`).join('');
function drawFilter() {
  $$('[data-deal]').forEach(b => b.setAttribute('aria-pressed', flt.deal[b.dataset.deal])); $$('[data-rooms]').forEach(b => b.setAttribute('aria-pressed', flt.rooms.has(+b.dataset.rooms)));
  $$('[data-ds]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ds === flt.district)); $('#dsel').value = flt.district;
  const [s, r] = flt.deal; $('#maxout').textContent = flt.max > 7 ? 'будь-яка' : 'до ' + [s && `${num(limit(0))} $`, r && `${num(limit(1))} грн`].filter(Boolean).join(' або ');
  hideTag(); counts(); relight();
}
$('#flt').addEventListener('click', e => {
  const b = e.target.closest('.win'); if (!b) return; const d = b.dataset;
  if (d.deal) { const i = +d.deal; if (flt.deal[i] && !flt.deal[1 - i]) flt.deal = [true, true]; else flt.deal[i] = !flt.deal[i]; }
  if (d.rooms) flt.rooms.has(+d.rooms) ? flt.rooms.delete(+d.rooms) : flt.rooms.add(+d.rooms);
  if (d.ds) flt.district = flt.district === +d.ds ? -1 : +d.ds;
  drawFilter();
});
$('#max').addEventListener('input', e => { flt.max = +e.target.value; drawFilter(); });
$('#dsel').addEventListener('change', e => { flt.district = +e.target.value; drawFilter(); });
$('#want').addEventListener('click', () => {
  const f = $('#ask'), rooms = [...flt.rooms].sort().map(r => r === 4 ? '4+' : r).join(', '), [s, r] = flt.deal;
  f.city.value = 'Дніпро'; f.area.value = flt.district >= 0 ? DISTRICTS[flt.district].id : '';
  f.what.value = [rooms && `${rooms} ${rooms === '1' ? 'кімната' : 'кімнати'}`, flt.max < 8 && $('#maxout').textContent].filter(Boolean).join(' ');
  $('[data-k=sale]').setAttribute('aria-pressed', s); $('[data-k=rent]').setAttribute('aria-pressed', r); busy();
});

/* ---------- бірка на вікні ---------- */
const tag = $('#tag'), wire = $('#wire'); let shown = -1;
function hideTag() { if (shown < 0) return; shown = -1; tag.hidden = wire.hidden = true; if (S) S.pick = -1; dirty = true; }
function showTag(w) {
  const f = flats[map.taken[w]]; if (!f) return hideTag(); shown = w; S.pick = w; dirty = true;
  const img = f.img ? `<img class="ph sk" alt="Фото квартири" src="${esc(f.img.replace(/;s=\d+x\d+/, ';s=600x400'))}" referrerpolicy="no-referrer">` : '';
  tag.innerHTML = `${img}<p class="pp">${money(f)}${f.deal ? '/міс' : ''}</p><p>${params(f)}</p><p>${DISTRICTS[f.district].id} район${f.born ? `, ${ago(f.born)}` : ''}</p><a href="${page(f)}" target="_blank" rel="noopener">Відкрити на сайті Наталі</a><button type="button" class="x" aria-label="Закрити">×</button>`;
  tag.hidden = false; const i = $('img', tag); if (i) { i.onload = () => { i.classList.remove('sk'); if (stub(i)) { i.remove(); place(); } }; i.onerror = () => { i.remove(); place(); }; } place();
}
function place() {
  if (shown < 0) return; const W = S.city.wins, [x, y, z] = S.project([W[shown * 9], W[shown * 9 + 1], W[shown * 9 + 2]]);
  if (z < 0 || x < -40 || x > innerWidth + 40 || y < -40 || y > innerHeight + 40) return hideTag();
  if (innerWidth <= 720) { wire.hidden = true; tag.style.transform = ''; return; }
  const w = tag.offsetWidth, h = tag.offsetHeight, left = x + 70 + w > innerWidth - 16, tx = left ? x - 70 - w : x + 70, ty = clamp(y - h * .4, 74, Math.max(74, innerHeight - h - 16)), ex = left ? tx + w : tx, ey = clamp(y, ty + 20, ty + h - 20), L = Math.hypot(ex - x, ey - y);
  tag.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`; wire.hidden = false; wire.style.width = L + 'px'; wire.style.transform = `translate(${x}px,${y}px) rotate(${Math.atan2(ey - y, ex - x)}rad)`;
}
tag.addEventListener('click', e => { if (e.target.closest('.x')) hideTag(); });
addEventListener('keydown', e => { if (e.key === 'Escape') hideTag(); });
const free = e => S && map && mode === 'city' && e.target.closest('.scene') && !e.target.closest('.plate,a,button,h2');
document.addEventListener('click', e => { if (!free(e)) return; const w = S.hit(e.clientX, e.clientY, mouse ? 5 : 16); w >= 0 && S.isLit(w) && map.taken[w] >= 0 ? showTag(w) : hideTag(); });
if (mouse) { let t = 0; document.addEventListener('pointermove', e => { par = [e.clientX / innerWidth - .5, e.clientY / innerHeight - .5]; if (t) return; t = requestAnimationFrame(() => { t = 0; const w = free(e) ? S.hit(e.clientX, e.clientY, 3) : -1, on = w >= 0 && S.isLit(w); document.body.style.cursor = on ? 'pointer' : ''; const p = on ? w : shown; if (S && S.pick !== p) { S.pick = p; dirty = true; } }); }); }

/* ---------- цикл ---------- */
let last = 0, par = [0, 0], pn = [0, 0], slow = 0, frames = 0, odd = false;
function sync() {
  const y = scrollY, vh = innerHeight, d = sec('doby'), top = d.offsetTop, H = d.offsetHeight, end = sec('nich').offsetTop;
  const m = y > end - vh * 1.4 ? 'nich' : y > top - vh * .45 ? 'doby' : 'city';
  if (m !== mode) { mode = m; hideTag(); relight(m === 'doby' ? () => Math.random() * .7 : null); }
  if (m === 'doby') {
    const t = 60 * clamp(((y - top) / (H - vh) - .06) / .82), now = Math.round(t);
    if (Math.abs(t - hours) > .02) {
      hours = t; $('#hrs').textContent = now; $('#hrsw').textContent = word(now, 'година', 'години', 'годин'); const gone = OFF.filter(o => o <= t).length;
      $('#left').textContent = gone ? `Зникло ${gone} зі 109` : 'Світяться всі 109'; relight();
    }
  }
  $('#top').classList.toggle('solid', y > vh * .5 && y < end - 70); $('#top').classList.toggle('night', y >= end - 70); return y < sec('ostanni').offsetTop || y > end - vh;
}
let ly = 0; addEventListener('scroll', () => { const y = scrollY, h = $('#top'); if (Math.abs(y - ly) > 6) { h.classList.toggle('away', y > ly && y > innerHeight && innerWidth <= 720); ly = y; } }, { passive: true });
function frame(now) {
  requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min(.05, (now - last) / 1000 || .016), gap = now - last; last = now;
  const on = sync(); if (!S || !on) return;
  const g = goal(scrollY), k = calm || !cam ? 1 : 1 - Math.exp(-dt * 5.5); cam = cam ? mix(cam, g, k) : g;
  pn = pn.map((v, i) => lerp(v, calm ? 0 : par[i], Math.min(1, dt * 3)));
  const moving = Math.hypot(...g.p.map((v, i) => v - cam.p[i])) > .02 || Math.abs(g.sx - cam.sx) > .001 || Math.hypot(pn[0] - par[0], pn[1] - par[1]) > .004;
  const lit = S.step(dt); odd = !odd; if (!moving && !lit && !dirty && (calm || odd)) return; dirty = false;
  const c = { ...cam, p: [cam.p[0] + pn[0] * 5, cam.p[1] - pn[1] * 2.4, cam.p[2]] }; S.haze = cam.haze; S.night = cam.night; S.camera(c); S.draw(); place();
  if (moving && gap < 200) { slow += gap; if (++frames === 40) { if (slow / frames > 27 && S.scale > .55) { S.scale *= .8; S.resize(); dirty = true; } slow = frames = 0; } }
}
function build() {
  const sh = innerWidth / innerHeight < .8 ? 'tall' : 'wide'; if (sh === shape) return; shape = sh;
  try { S = createScene(cv, { shape, reduced: calm }); } catch (e) { console.error(e); S = null; }
  if (!S) return document.body.classList.add('nogl');
  setKeys(); prepDoby(); cam = null; mode = ''; dirty = true; if (flats.length) map = settle(S.city, flats);
}
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S = null; cv.classList.remove('on'); document.body.classList.add('nogl'); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = shape; if (S) { const sh = innerWidth / innerHeight < .8 ? 'tall' : 'wide'; if (sh !== w) { hideTag(); build(); } else { S.resize(); setKeys(); } } measure(); dirty = true; }, 120); });

/* ---------- останні знахідки ---------- */
const NOTE = $('#feednote').textContent; let waiting = true;
function feed() {
  const list = [...flats].sort((a, b) => b.n - a.n), day = list.filter(f => f.born > (live ? Date.now() : seen) - 2 * 864e5), src = (day.length > 7 ? day : list).slice(0, 6), pic = (f, s) => f.img ? `<img class="ph sk" loading="lazy" referrerpolicy="no-referrer" alt="Фото квартири" src="${esc(f.img.replace(/;s=\d+x\d+/, ';s=' + s))}">` : '<div class="ph"></div>';
  if (!src.length) return; const f = src[0], where = f.district >= 0 ? `Дніпро, ${DISTRICTS[f.district].id} район` : 'Дніпро';
  $('#post').innerHTML = `${pic(f, '800x600')}<div class="tx"><p class="t">Нова квартира ${f.deal ? 'в оренду' : 'на продаж'} №${f.n}</p><p>${where}</p><p class="pp">${money(f)}${f.deal ? '/міс' : ''}</p><p>${params(f)}</p>${f.born ? `<p>Опубліковано ${ago(f.born)}</p>` : ''}<p class="c">Телефонуйте: ваше ім’я, ваш номер</p></div>`;
  $('#rows').innerHTML = src.slice(1).map(f => `<li>${pic(f, '400x300')}<div class="tx"><p class="pp"><a href="${page(f)}" target="_blank" rel="noopener">${money(f)}${f.deal ? '/міс' : ''}</a></p><p>${params(f)}</p><p class="w">${f.district >= 0 ? DISTRICTS[f.district].id + ' район' : 'Дніпро'}${f.born ? ', ' + ago(f.born) : ''}</p></div></li>`).join('');
  $$('#post img,#rows img').forEach(i => { const ok = () => { i.classList.remove('sk'); if (stub(i)) i.replaceWith(Object.assign(document.createElement('div'), { className: 'ph' })); }; i.onload = ok; i.onerror = ok; if (i.complete) ok(); });
  $('#post').removeAttribute('aria-busy'); $('#rows').removeAttribute('aria-busy');
  $('#feednote').textContent = live ? NOTE : waiting ? `Жива база ще вантажиться, поки що це її знімок: ${when(seen)}.` : `Сайт Наталі зараз не відповідає, тому це знімок бази: ${when(seen)}.`;
}

/* ---------- вічко ---------- */
{ const door = $('#door'), lens = $('#lens'); let X = .72, Y = .6, touched = false, drag = false;
  const set = (x, y) => { X = clamp(x, .04, .96); Y = clamp(y, .06, .94); door.style.setProperty('--x', X * 100 + '%'); door.style.setProperty('--y', Y * 100 + '%'); };
  const to = e => { const r = door.getBoundingClientRect(); set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  door.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || drag) { touched = true; to(e); } });
  lens.addEventListener('pointerdown', e => { drag = touched = true; lens.setPointerCapture(e.pointerId); to(e); }); ['pointerup', 'pointercancel'].forEach(t => lens.addEventListener(t, () => drag = false));
  lens.addEventListener('keydown', e => { const d = { ArrowLeft: [-.05, 0], ArrowRight: [.05, 0], ArrowUp: [0, -.07], ArrowDown: [0, .07] }[e.key]; if (d) { e.preventDefault(); touched = true; set(X + d[0], Y + d[1]); } });
  $('#flip').addEventListener('click', e => { const o = door.classList.toggle('open'); e.target.setAttribute('aria-pressed', o); e.target.textContent = o ? 'Зачинити двері' : 'Відчинити двері навстіж'; $('.own', door).setAttribute('aria-hidden', !o); });
  const path = innerWidth <= 720 ? [[.5, .2], [.42, .62], [.5, .80]] : [[.24, .4], [.66, .3], [.70, .66]];
  new IntersectionObserver((en, ob) => { if (!en[0].isIntersecting) return; ob.disconnect(); if (calm) return set(...path[2]); const t0 = performance.now(); (function go(t) { if (touched) return; const p = clamp((t - t0) / 3400) * 2, i = Math.min(1, Math.floor(p)), q = ease(p - i); set(lerp(path[i][0], path[i + 1][0], q), lerp(path[i][1], path[i + 1][1], q)); if (p < 2) requestAnimationFrame(go); })(t0); }, { threshold: .45 }).observe(door);
}

/* ---------- квитанція ---------- */
{ let m = 6; const fee = $('#fee'), draw = () => {
    const f = +fee.value.replace(/\D/g, ''), n = Math.floor((f - 1500) / 500); $('#mon').textContent = m; $('#msum').textContent = num(m * 500); $('#tot').textContent = num(1500 + m * 500); $('#totl').textContent = `Разом за ${m} ${word(m, 'місяць', 'місяці', 'місяців')}`;
    $('#pays').textContent = n > 0 ? `${num(n)} ${word(n, 'місяць', 'місяці', 'місяців')}` : 'лише підключення'; };
  $('#less').onclick = () => { m = Math.max(1, m - 1); draw(); }; $('#more').onclick = () => { m = Math.min(36, m + 1); draw(); };
  fee.addEventListener('input', draw); fee.addEventListener('blur', () => { fee.value = num(+fee.value.replace(/\D/g, '') || 20000); draw(); }); draw(); }

/* ---------- лист ---------- */
const ask = $('#ask'), isBusy = () => /дн[іе]пр/i.test(ask.city.value) && /новокод/i.test(ask.area.value);
function busy() { $('#busy').hidden = !isBusy(); }
function letter() {
  const v = n => ask[n].value.trim(), on = k => $(`[data-k=${k}]`).getAttribute('aria-pressed') === 'true', what = [on('sale') && 'продаж', on('rent') && 'оренду'].filter(Boolean).join(' і ');
  return `Добрий день! ${v('name') ? `Мене звати ${v('name')}, я працюю` : 'Я працюю'} з нерухомістю${v('city') ? ` в місті ${v('city')}` : ''}.${v('area') ? ` Мій район: ${v('area')}.` : ''}${what || v('what') ? ` Шукаю ${[what, v('what')].filter(Boolean).join(', ')}.` : ''} Покажіть, будь ласка, як Квартирний Радар працюватиме в мене.`;
}
ask.addEventListener('input', busy);
$$('.ck').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
ask.addEventListener('submit', e => { e.preventDefault(); open(`${TG}?text=${encodeURIComponent(letter())}`, '_blank', 'noopener'); });
$('#copy').onclick = async e => { const b = e.target; try { await navigator.clipboard.writeText(letter()); b.textContent = 'Текст скопійовано'; } catch { b.textContent = 'Не вдалося скопіювати'; } setTimeout(() => b.textContent = 'Скопіювати текст', 2600); };
$('#tear').innerHTML = Array.from({ length: 11 }, () => `<a href="${TG}" target="_blank" rel="noopener"><span>@padayu322</span></a>`).join('');
$('#tear').addEventListener('click', e => { const a = e.target.closest('a'); if (a) setTimeout(() => a.classList.add('torn'), 30); });

/* ---------- база не завантажилась ---------- */
function noData() {
  document.body.classList.add('nodata');
  $('.live').textContent = 'Живу базу зараз не вдалося завантажити. Оновіть сторінку за хвилину.';
  $('#hits').textContent = 'База не завантажилась.'; $('#fresh').textContent = 'Оновіть сторінку за хвилину.';
  $('#feednote').textContent = 'Базу зараз не вдалося завантажити. Оновіть сторінку за хвилину.';
}

/* ---------- старт ---------- */
measure(); requestAnimationFrame(frame);
const snap = fetch('data/snapshot.json').then(r => r.json()), sign = Promise.race([document.fonts.load("800 semi-expanded 40px 'Science Gothic'", 'КВАРТИРНИЙ'), new Promise(r => setTimeout(r, 1800))]).catch(() => 0);
const fromNatali = liveNatali(), fromOksana = liveOksana(); fromNatali.catch(() => 0); fromOksana.catch(() => 0);
(async () => {
  const [j] = await Promise.all([snap.catch(() => null), sign]); await new Promise(r => requestAnimationFrame(r)); build();
  if (j && !live) { seen = Date.parse(j.at); useFlats(j.flats.map(fromSnap)); }
  if (S) { cv.classList.add('on'); if (map) sweep(); }
  let oksana = false;
  const old = () => {  // поки живих даних немає, показуємо знімок з його датою
    if (!j) return;
    if (!live) { setCount('natali', j.natali); setTime('natali', new Date(j.at)); counts(); feed(); }
    if (!oksana) { setCount('oksana', j.oksana); setTime('oksana', new Date(j.oksanaAt)); }
  };
  const slow = setTimeout(old, Math.max(0, 2500 - performance.now()));  // рахуємо від відкриття сторінки
  await Promise.allSettled([
    fromNatali.then(v => { live = true; const first = !map; useFlats(v.D); setCount('natali', flats.length); setTime('natali', v.at); feed(); if (S) first ? sweep() : relight(() => .4 + Math.random() * 1.6); }),
    fromOksana.then(v => { if (v.n) { oksana = true; setCount('oksana', v.n); setTime('oksana', v.at); } })]);
  clearTimeout(slow); waiting = false; if (flats.length) old(); else noData();
  measure();
})();
addEventListener('load', measure); document.fonts.ready.then(measure);
window.radar = { get S() { return S; }, get cam() { return cam; }, keys: () => keys, flt, draw: () => { dirty = true; } };
