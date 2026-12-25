// Spacer po parterze: makieta z góry, chodzenie, prowadzenie po linii, karty pomieszczeń, link do każdego miejsca.
import * as T from './three.module.min.js';
import { U, v3, wczytajModel, pobierz, zbuduj, napisy, stopnie, lustro, zwierciadlo } from './swiat.js';

const $ = s => document.querySelector(s), KL = document.body.classList, SPOKOJ = matchMedia('(prefers-reduced-motion:reduce)').matches, MQ = matchMedia('(max-width:760px),(max-height:560px)');
const { clamp, lerp, degToRad: rad } = T.MathUtils, plyn = t => t * t * t * (t * (6 * t - 15) + 10), OKO = 1.62;
const CIEMNY = '#1e252a', TEKST = { toalety: CIEMNY, rtg: CIEMNY, apteka: CIEMNY, tk: CIEMNY };        // na jasnych kolorach ciemne litery
// gdzie stanąć w pomieszczeniu i na co patrzeć (plan: x w prawo, y w głąb)
const WIDOK = { rejestracja: [8.3, 3.7, 12.2, 9.4], pobrania: [12.7, 14.5, 16.2, 19.4], toalety: [16.5, 23.4, 14.9, 26.4], rtg: [6.7, 29.4, 2.6, 31.6], apteka: [20.5, 10.6, 25.2, 4.6], tk: [20.7, 29.9, 25, 32.2], usg: [20.5, 20.2, 25.6, 22.2], winda: [20, 15.2, 23.4, 17], lokal1: [4.5, 7.4, 1.4, 3.2], lokal2: [4.3, 10.2, .9, 16.4], diagnostyka: [18.4, 28, 10.4, 31.4], gabinet: [15.6, 33.4, 16.6, 38] };
const NAZWA_ST = { wolne: 'wolne', zajęte: 'zajęte', rezerwacja: 'rezerwacja', wspólne: 'część wspólna' };

let rn, kam, W, D, d, M, sc, lus, zwi, sch, tryb = 'makieta', wybor = null, lot = null, wstep = null, maly = MQ.matches, w = 1, h = 1, gotowe = false, skala = 1, odbicia = true;
const orb = { az: -17, el: 50, od: 80, x: 14, y: 18.6, taz: -17, tel: 50, tod: 80, tx: 14, ty: 18.6, baza: 80 };
const ja = { x: 8.96, y: -4.5, z: OKO, k: 0, p: -.04, dk: 0, dp: 0, pietro: 0 }; let trasa = null, jazda = null, klawisze = {}, tor = [];

// ---------- mapa przejść ----------
const N = {};
function bity(b) { const s = atob(b), n = N.nx * N.ny, o = new Uint8Array(n); for (let i = 0; i < n; i++) o[i] = s.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; return o; }
function przygotujMape(c) {
  Object.assign(N, c); N.parter = bity(c.b); N.mury = bity(c.m); N.gora = new Uint8Array(N.nx * N.ny); const kol = [[11.9, 13.6], [11.9, 25.6], [11.9, 31], [17.6, 13.6], [17.6, 19.6], [17.6, 25.6], [17.6, 31]];
  for (let i = 0; i < N.nx; i++) for (let j = 0; j < N.ny; j++) { const x = N.x0 + (i + .5) * N.r, y = N.y0 + (j + .5) * N.r; N.gora[i * N.ny + j] = x > 5.9 && x < 19.1 && y > 11.5 && y < 32 && !(x > 7.3 && x < 11.35 && y > 16 && y < 24.9) && !kol.some(k => Math.abs(x - k[0]) < .5 && Math.abs(y - k[1]) < .5) ? 1 : 0; }
  N.odl = [N.parter, N.gora].map(m => { const o = new Float32Array(m.length).fill(9), a = N.ny; for (let i = 0; i < m.length; i++) if (!m[i]) o[i] = 0; const f = (i, k, v) => { if (k >= 0 && k < o.length && o[k] + v < o[i]) o[i] = o[k] + v; }; for (let i = 0; i < o.length; i++) { f(i, i - 1, .1); f(i, i - a, .1); f(i, i - a - 1, .141); f(i, i - a + 1, .141); } for (let i = o.length - 1; i >= 0; i--) { f(i, i + 1, .1); f(i, i + a, .1); f(i, i + a + 1, .141); f(i, i + a - 1, .141); } return o; });
}
const kom = (x, y) => { const i = Math.floor((x - N.x0) / N.r), j = Math.floor((y - N.y0) / N.r); return i < 0 || j < 0 || i >= N.nx || j >= N.ny ? -1 : i * N.ny + j; };
const mozna = (x, y) => { const k = kom(x, y); return k >= 0 && !!(ja.pietro ? N.gora : N.parter)[k]; };
const mur = (x, y) => { const k = kom(x, y); return k < 0 || !!N.mury[k]; };
const prosto = (a, b, zapas = 0) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / .07), o = N.odl[ja.pietro]; for (let i = 0; i <= n; i++) { const x = lerp(a[0], b[0], i / (n || 1)), y = lerp(a[1], b[1], i / (n || 1)), k = kom(x, y); if (k < 0 || !(ja.pietro ? N.gora : N.parter)[k] || (zapas && i > 5 && i < n - 5 && o[k] < zapas)) return false; } return true; };
const widac = (x0, y0, x, y) => { const l = Math.hypot(x - x0, y - y0), n = Math.ceil(l / .05); for (let i = 1; i <= n; i++) if (mur(x0 + (x - x0) * i / n, y0 + (y - y0) * i / n)) return false; return true; };
function najblizsze(x, y, r = 1.6, war) { if (mozna(x, y) && (!war || war(x, y))) return [x, y]; for (let q = .1; q <= r; q += .1) for (let a = 0; a < 6.28; a += .1 / q) { const X = x + q * Math.cos(a), Y = y + q * Math.sin(a); if (mozna(X, Y) && (!war || war(X, Y))) return [X, Y]; } return null; }
function droga(a, b) {                                                                  // A* po siatce 10 cm, potem wyprostowanie i wygładzenie
  a = najblizsze(...a); b = najblizsze(...b); if (!a || !b) return null; if (prosto(a, b, .12)) return [a, b];
  const S = kom(...a), E = kom(...b), n = N.nx * N.ny, g = new Float32Array(n).fill(1e9), z = new Int32Array(n).fill(-1), hp = [], hk = new Float32Array(n), odl = N.odl[ja.pietro], sw = ja.pietro ? N.gora : N.parter, ei = E / N.ny | 0, ej = E % N.ny;
  const heu = k => { const x = Math.abs((k / N.ny | 0) - ei), y = Math.abs(k % N.ny - ej); return Math.max(x, y) + .414 * Math.min(x, y); }, dod = k => { let i = hp.length; hp.push(k); while (i) { const p = i - 1 >> 1; if (hk[hp[p]] <= hk[k]) break; hp[i] = hp[p]; i = p; } hp[i] = k; }, zd = () => { const r = hp[0], k = hp.pop(); if (hp.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hp.length) break; if (c + 1 < hp.length && hk[hp[c + 1]] < hk[hp[c]]) c++; if (hk[hp[c]] >= hk[k]) break; hp[i] = hp[c]; i = c; } hp[i] = k; } return r; };
  g[S] = 0; hk[S] = heu(S); dod(S); const zam = new Uint8Array(n);
  while (hp.length) { const k = zd(); if (k === E) break; if (zam[k]) continue; zam[k] = 1; for (const [q, c] of [[1, 1], [-1, 1], [N.ny, 1], [-N.ny, 1], [N.ny + 1, 1.414], [N.ny - 1, 1.414], [-N.ny + 1, 1.414], [-N.ny - 1, 1.414]]) { const m = k + q; if (m < 0 || m >= n || !sw[m] || zam[m]) continue; const v = g[k] + c * (1 + 3 * Math.max(0, .45 - odl[m])); if (v < g[m]) { g[m] = v; z[m] = k; hk[m] = v + heu(m); dod(m); } } }
  if (z[E] < 0) return null; let P = []; for (let k = E; k >= 0; k = z[k]) P.push([N.x0 + ((k / N.ny | 0) + .5) * N.r, N.y0 + (k % N.ny + .5) * N.r]); P.reverse(); P[0] = a; P[P.length - 1] = b;
  const o = [P[0]]; let i = 0; while (i < P.length - 1) { let j = P.length - 1; while (j > i + 1 && !prosto(P[i], P[j], .16)) j--; if (j === i + 1) { j = Math.min(i + 4, P.length - 1); } o.push(P[j]); i = j; } return o;
}
function wygladz(P, r = .55, krok = .12) {                                              // łuki w narożach i równe odstępy
  let o = [P[0]]; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]), t1 = Math.min(r, l1 * .48) / l1, t2 = Math.min(r, l2 * .48) / l2; for (let k = 0; k <= 6; k++) { const t = k / 6, p = [lerp(b[0], a[0], t1), lerp(b[1], a[1], t1)], q = [lerp(b[0], c[0], t2), lerp(b[1], c[1], t2)]; o.push([(1 - t) ** 2 * p[0] + 2 * t * (1 - t) * b[0] + t * t * q[0], (1 - t) ** 2 * p[1] + 2 * t * (1 - t) * b[1] + t * t * q[1]]); } } o.push(P[P.length - 1]);
  const L = [0]; for (let i = 1; i < o.length; i++) L.push(L[i - 1] + Math.hypot(o[i][0] - o[i - 1][0], o[i][1] - o[i - 1][1])); const dl = L[L.length - 1], n = Math.max(1, Math.round(dl / krok)), R = []; let j = 1; for (let i = 0; i <= n; i++) { const s = dl * i / n; while (j < L.length - 1 && L[j] < s) j++; const t = (s - L[j - 1]) / (L[j] - L[j - 1] || 1); R.push([lerp(o[j - 1][0], o[j][0], t), lerp(o[j - 1][1], o[j][1], t)]); } return { P: R, dl, krok: dl / n };
}
const naTrasie = (t, s) => { const i = clamp(s / t.krok, 0, t.P.length - 1), a = Math.floor(i), b = Math.min(a + 1, t.P.length - 1); return [lerp(t.P[a][0], t.P[b][0], i - a), lerp(t.P[a][1], t.P[b][1], i - a)]; };

// ---------- kamera ----------
const kierunek = (k, p) => new T.Vector3(Math.sin(k) * Math.cos(p), Math.sin(p), -Math.cos(k) * Math.cos(p)), obrot = (k, p) => new T.Quaternion().setFromEuler(new T.Euler(p, -k, 0, 'YXZ'));
const FOV = () => w / h > 1 ? 60 : 80, FOVM = 30;
function wolnePole() { return h < 560 ? { l: 250, r: wybor ? 330 : 20, t: 6, b: 58 } : maly ? { l: 6, r: 6, t: 74, b: wybor ? 330 : 178 } : { l: 352, r: wybor ? 376 : 40, t: 26, b: 30 }; }
function stanMakiety(o = orb) { const a = rad(o.az), e = rad(o.el), p = v3(o.x + o.od * Math.cos(e) * Math.sin(a), o.y - o.od * Math.cos(e) * Math.cos(a), o.od * Math.sin(e)), m = new T.Matrix4().lookAt(p, v3(o.x, o.y, 0), new T.Vector3(0, 1, 0)); return { p, q: new T.Quaternion().setFromRotationMatrix(m), f: FOVM, ox: poleX, oy: poleY }; }
const stanSpaceru = () => ({ p: v3(ja.x, ja.y, ja.z), q: obrot(ja.k, ja.p), f: FOV(), ox: 0, oy: 0 }); let poleX = 0, poleY = 0;
function dopasuj(nat) {                                                                 // odległość, przy której cały parter mieści się w wolnej części ekranu
  const f = wolnePole(), px = (f.l - f.r) / 2, py = (f.t - f.b) / 2, pw = w - f.l - f.r, ph = h - f.t - f.b, t = Math.tan(rad(FOVM) / 2), o = { ...orb, az: orb.taz, el: orb.tel, x: 14, y: 18.6 }; let lo = 30, hi = 260;
  for (let i = 0; i < 18; i++) { o.od = (lo + hi) / 2; const s = stanMakiety(o), iq = s.q.clone().invert(); let ok = true; for (const [x, y] of [[-.5, -3.5], [28.5, -3.5], [28.5, 40.5], [-.5, 40.5]]) { const c = v3(x, y, 1).sub(s.p).applyQuaternion(iq), X = c.x / -c.z / t * h / 2, Y = c.y / -c.z / t * h / 2; if (Math.abs(X) > pw / 2 || Math.abs(Y) > ph / 2) ok = false; } ok ? hi = o.od : lo = o.od; }
  orb.baza = hi; poleX = px; poleY = py; const q = wybor && tryb === 'makieta' ? POK(wybor) : null; orb.tod = hi * (q ? .86 : 1); orb.tx = q ? lerp(14, q[0], .35) : 14; orb.ty = q ? lerp(18.6, q[1], .35) : 18.6; if (nat) { orb.od = orb.tod; orb.x = orb.tx; orb.y = orb.ty; orb.az = orb.taz; orb.el = orb.tel; }
}
const POK = id => { const r = d.pokoje[id].r[0]; return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
function ustaw(s) { kam.position.copy(s.p); kam.quaternion.copy(s.q); kam.fov = s.f; const g = kam.position.y; kam.near = g > 12 ? 4 : g > 5 ? .6 : .06; kam.far = g > 12 ? 320 : 160; if (s.ox || s.oy) kam.setViewOffset(w, h, -s.ox, -s.oy, w, h); else kam.clearViewOffset(); kam.updateProjectionMatrix(); kam.updateMatrixWorld(); }
function lec(b, czas, krok, koniec, luk = 0) { const a = { p: kam.position.clone(), q: kam.quaternion.clone(), f: kam.fov, ox: kam.view?.enabled ? -kam.view.offsetX : 0, oy: kam.view?.enabled ? -kam.view.offsetY : 0 }; lot = { a, b, t: 0, czas: SPOKOJ ? .01 : czas, krok, koniec, luk, oa: naOrbicie(a), ob: naOrbicie(b) }; KL.add('leci'); }
function naOrbicie({ p, q }) { const f = new T.Vector3(0, 0, -1).applyQuaternion(q), r = p.y > 6 ? Math.min(160, (p.y - OKO) / Math.max(.2, -f.y)) : 0; return { c: p.clone().addScaledVector(f, r), r, k: Math.atan2(f.x, -f.z), n: Math.asin(clamp(f.y, -1, 1)) }; }
function oblot(l, u) {                                                                  // lot po łuku wokół celu: budynek cały czas w kadrze, kamera pochyla się dopiero na dole
  const wDol = l.oa.r >= l.ob.r, [g, d] = wDol ? [l.oa, l.ob] : [l.ob, l.oa]; if (!wDol) u = 1 - u; const f = (a, b) => plyn(clamp((u - a) / (b - a), 0, 1)), k = g.k + ((d.k - g.k) % 6.28319 + 9.42478) % 6.28319 * f(.03, .88) - 3.14159 * f(.03, .88), n = lerp(g.n, d.n, f(.52, 1)), r = lerp(g.r, d.r, f(0, .9));
  const p = g.c.clone().lerp(d.c, f(0, .72)).addScaledVector(kierunek(k, n), -r); if (g.r && !d.r) p.y += 2.3 * f(.5, .8) * (1 - f(.83, 1)); return { p, q: obrot(k, n) };      // nad ścianami, nie przez nie
}

// ---------- wybór pomieszczenia ----------
const kolor = id => d.kolory[id] || '#ffffff', litery = id => d.kolory[id] ? TEKST[id] || '#ffffff' : CIEMNY;
let wolne = false;
function zaznacz(ids) { let i = 0; for (const id of ids) for (const r of d.pokoje[id].r) { if (i < 8) { U.uPok.value[i].set(...r); U.uPokKol.value[i++].set(d.kolory[id] || '#f4f7f8'); } } for (; i < 8; i++) U.uPok.value[i].set(0, 0, 0, 0); }
const WOLNE = () => Object.keys(d.pokoje).filter(k => d.pokoje[k].s === 'wolne');
function pokazWolne(tak) { wolne = tak; if (tak) wybierz(null); KL.toggle('wolne', tak); if (tak) { zaznacz(WOLNE()); U.uPrzyg.value = .92; U.uWybor.value = 9; } else if (!wybor) U.uWybor.value = 0; for (const o of plakietki) { o.b.textContent = o.t + (tak && d.pokoje[o.id].s === 'wolne' ? `, ${d.pokoje[o.id].m} m²` : ''); o.sz = null; } const b = $('#wolne'); if (b) b.setAttribute('aria-pressed', tak); }
function wybierz(id, cicho) {
  if (id && wolne) pokazWolne(false); wybor = id; const k = $('#karta'); KL.toggle('wybrano', !!id); U.uWybor.value = id && d.nr[id] || 0; const p = id && d.pokoje[id];
  for (const b of document.querySelectorAll('#dzialy button')) { b.setAttribute('aria-pressed', b.dataset.id === id); if (b.dataset.id === id && maly) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: SPOKOJ ? 'auto' : 'smooth' }); }
  if (p) {
    zaznacz([id]); U.uPrzyg.value = .6; k.style.setProperty('--k', d.kolory[id] || CIEMNY); k.style.setProperty('--t', d.kolory[id] ? litery(id) : '#fff');
    k.querySelector('h2').textContent = p.n; k.querySelector('.metry').textContent = p.m + ' m²'; const s = k.querySelector('.status'); s.textContent = NAZWA_ST[p.s]; s.dataset.s = p.s; k.querySelector('.opis').textContent = p.o; $('#link').textContent = 'Kopiuj link do tego miejsca'; history.replaceState(history.state, '', '#' + id);
  } else history.replaceState(history.state, '', location.pathname + location.search);
  k.hidden = !p || (tryb === 'spacer' && !cicho); $('#stan').hidden = tryb === 'spacer'; if (tryb === 'makieta') dopasuj();
}
function pokojTu(x, y) { for (const [id, p] of Object.entries(d.pokoje)) for (const r of p.r) if (x > r[0] && x < r[2] && y > r[1] && y < r[3]) return id; return null; }
let gdzie = '', gdzieId = null;
function podpisz(tekst, id) { gdzieId = tekst == null ? id : null; const e = $('#gdzie'); e.disabled = !(gdzieId && d.pokoje[gdzieId].s); const t = tekst ?? (id && d.pokoje[id].n ? d.pokoje[id].n + (d.pokoje[id].s && d.pokoje[id].s !== 'wspólne' ? `, ${d.pokoje[id].m} m², ${NAZWA_ST[d.pokoje[id].s]}` : '') : ''); if (t === gdzie) return; gdzie = t; e.textContent = t; e.style.setProperty('--k', id ? kolor(id) : '#fff'); e.style.setProperty('--t', id ? litery(id) : CIEMNY); }

// ---------- tryby ----------
const LUPEK = [95, 111, 123], NIEBO = [206, 220, 229];
function dzien(e) { U.uDzien.value = e; U.uDwor.value = lerp(.4, .66, e); const [r, g, b] = LUPEK.map((c, i) => lerp(c, NIEBO[i], e) / 255); U.uTlo.value.setRGB(r, g, b, T.LinearSRGBColorSpace); rn.setClearColor(U.uTlo.value, 1); }
function tryby(t) { if (wolne) pokazWolne(false); tryb = t; KL.toggle('makieta', t === 'makieta'); KL.toggle('spacer', t === 'spacer'); KL.remove('wybiera'); $('#dokad').setAttribute('aria-expanded', false); if (t === 'spacer') $('#karta').hidden = true; }
function rada(t, ms) { const e = $('#porada'); e.textContent = t; e.classList.remove('nie'); clearTimeout(rada.t); if (ms) rada.t = setTimeout(() => e.classList.add('nie'), ms); }
function staw(x, y, cx, cy, p = -.07) { ja.x = x; ja.y = y; ja.z = OKO; ja.pietro = 0; ja.k = Math.atan2(cx - x, cy - y); ja.p = p; ja.dk = ja.dp = 0; }
function schowajWstep() { if (!wstep) return; wstep = null; U.uPie.value.set(0, 0, 0, 0); U.uLinia.value = 99; KL.remove('wstep'); dopasuj(true); }
function wejdz(id, potem) {                                                             // z góry do środka: przez drzwi od ulicy albo prosto do pomieszczenia
  schowajWstep(); trasa = jazda = null; const zewn = !id, v = id ? WIDOK[id] : [8.96, -4.6, 8.96, 6], wasBlisko = tryb === 'spacer'; staw(...v, zewn ? -.03 : -.09); if (!wasBlisko && !history.state?.s) history.pushState({ s: 1 }, '', location.href); tryby('spacer'); podpisz('', null);
  if (wasBlisko) { ustaw(stanSpaceru()); if (potem) potem(); else U.uWybor.value = 0; return; }
  U.uPie.value.set(9, 13, 18, 0);
  lec(stanSpaceru(), zewn ? 2.7 : 2.6, e => { U.uCiecie.value = !zewn ? lerp(1.3, 3.36, clamp(e * 1.35 - .3, 0, 1)) : e > .962 ? 99 : lerp(1.3, 4.02, clamp((e - .22) / .74, 0, 1)); if (zewn) { const q = clamp(e * 2.6 - 1.5, 0, 1), r = 1 - plyn(q); U.uPie.value.set(9 * r, 13 * r, 18 * r, clamp(q * 1.6, 0, 1)); } dzien(e); }, () => { U.uPie.value.set(0, 0, 0, 1); if (!potem) U.uWybor.value = 0; (potem || (() => rada(matchMedia('(pointer:coarse)').matches ? 'Dotknij podłogi, żeby tam podejść. Przeciągnij, żeby się rozejrzeć.' : 'Kliknij podłogę, żeby tam podejść. Przeciągnij, żeby się rozejrzeć.', 9000)))(); }, zewn ? 1 : 0);
}
function zGory() { trasa = jazda = null; KL.remove('prowadzi'); const w0 = wybor; if (maly && !w0) $('#dzialy').scrollLeft = 0; tryby('makieta'); podpisz('', null); $('#porada').textContent = ''; ja.pietro = 0; dopasuj(true); $('#karta').hidden = !w0; U.uWybor.value = w0 && d.nr[w0] || 0; const c0 = 3.36; lec(stanMakiety(), 2.3, e => { U.uCiecie.value = lerp(c0, 1.3, clamp(e * 1.5, 0, 1)); dzien(1 - e); }, () => { U.uCiecie.value = 1.3; }); }
function idz(P, o = {}) { if (!P || P.length < 2) return false; const t = wygladz(P); if (t.dl < .15) return false; trasa = { ...t, s: 0, v: trasa ? trasa.v : 0, vm: o.v || clamp(t.dl / 5, 1.7, 4.2), patrz: t.dl > 1.4, przod: 1.7, poch: -.07, ...o }; tor = t.P; return true; }
function doPomieszczenia(id) { const v = WIDOK[id], P = droga([ja.x, ja.y], [v[0], v[1]]); U.uWybor.value = d.nr[id] || 0; const ok = P && idz(P, { cel: v, vm: clamp(wygladz(P).dl / 9, 1.9, 3.2), poch: -.15, przod: 2.4, koniec: () => { KL.remove('prowadzi'); U.uWybor.value = 0; } }); if (ok) { KL.add('prowadzi'); podpisz('Idziemy: ' + d.pokoje[id].n, id); } else { staw(...v); U.uWybor.value = 0; } }
function prowadz(id) {                                                                  // od drzwi wejściowych po kolorowej linii
  wybierz(id, true); U.uWybor.value = d.nr[id] || 0; const v = WIDOK[id], L = d.linie[id]; $('#karta').hidden = true; const start = () => {
    ja.pietro = 0; let P; if (L) { P = L.filter(p => p[1] > -1); let naj = 0, nd = 1e9; P.forEach((p, i) => { const q = Math.hypot(p[0] - v[0], p[1] - v[1]); if (q < nd - .02) { nd = q; naj = i; } }); P = P.slice(0, naj + 1); const o = P[P.length - 1], r = droga(o, [v[0], v[1]]); P = [[8.96, -4.6], [L[0][0], -1.4], ...P, ...(r ? r.slice(1) : [])]; } else P = droga([8.96, -4.6], [v[0], v[1]]);
    KL.add('prowadzi'); podpisz('Prowadzę: ' + d.pokoje[id].n, id); rada('', 1); idz(P, { cel: v, vm: 2.5, przod: 2.9, poch: -.2, koniec: () => { KL.remove('prowadzi'); U.uWybor.value = 0; rada('Kliknij podłogę, żeby iść dalej.', 5000); } }); };
  if (tryb === 'spacer') { staw(8.96, -4.6, 8.96, 6, -.05); ustaw(stanSpaceru()); start(); } else wejdz(null, start);
}
function jedz(kier) { const x = d.schody.x[kier > 0 ? 1 : 0], P = kier > 0 ? droga([ja.x, ja.y], [x, 13.9]) : droga([ja.x, ja.y], [x, 25.5]); const S = d.schody.p, wsiadaj = () => { jazda = { kier, s: kier > 0 ? ja.y - S[0][0] : sch.dl + ja.y - S[S.length - 1][0], x }; ja.x = x; }; if (P && idz(P, { cel: kier > 0 ? [x, 13.9, x, 22] : [x, 25.5, x, 12], koniec: wsiadaj })) { trasa.patrz = true; } else wsiadaj(); }

// ---------- wskazywanie ----------
const ray = new T.Raycaster(), pt = new T.Vector2();
function promien(X, Y) { pt.set(X / w * 2 - 1, 1 - Y / h * 2); ray.setFromCamera(pt, kam); return ray.ray; }
function wskaz(X, Y) {                                                                  // punkt podłogi, do którego da się podejść
  const r = promien(X, Y), hz = ja.pietro ? 4 : 0, dx = r.direction.x, dy = -r.direction.z, l = Math.hypot(dx, dy) || 1e-6; let t = r.direction.y < -.012 ? (hz - r.origin.y) / r.direction.y * l : 26; t = Math.min(t, 26); const ux = dx / l, uy = dy / l; let ost = null, sch_ = false;
  for (let s = .2; s <= t; s += .08) { const x = ja.x + ux * s, y = ja.y + uy * s; if (!ja.pietro && mur(x, y)) { if (x > 7.6 && x < 11 && y > 14.7 && y < 24.6) sch_ = true; t = s - .45; break; } if (ja.pietro && x > 7.7 && x < 10.95 && y > 16.4 && y < 24.7) { sch_ = true; t = s; break; } if (ja.pietro && (x < 5.6 || x > 19.4 || y < 11.2 || y > 32.3)) { t = s - .4; break; } }
  if (!sch_ && !ja.pietro) { const x = ja.x + ux * t, y = ja.y + uy * t; if (x > 7.6 && x < 11 && y > 14.1 && y < 15.2) sch_ = true; }
  for (let q = t; q > .3 && !ost; q -= .4) ost = najblizsze(ja.x + ux * q, ja.y + uy * q, q === t ? 1.3 : .7, ja.pietro ? null : (x, y) => widac(ja.x, ja.y, x, y)); return { p: ost, schody: sch_ };      // cel musi być widoczny wprost, żeby klik przy ścianie nie prowadził do sąsiedniego pokoju
}
let kursor;
function ruszWskaz(e) {
  if (tryb === 'makieta' && !wciaz && e.pointerType === 'mouse' && gotowe) { const r = promien(e.clientX, e.clientY), t = (.5 - r.origin.y) / r.direction.y, id = pokojTu(r.origin.x + r.direction.x * t, -(r.origin.z + r.direction.z * t)); $('#widok').style.cursor = id && d.pokoje[id].s ? 'pointer' : ''; }
  if (tryb === 'spacer' && e.pointerType === 'mouse' && !wciaz && !lot && !jazda) { const q = wskaz(e.clientX, e.clientY); kursor.visible = !!q.p; if (q.p) kursor.position.set(q.p[0], (ja.pietro ? 4 : 0) + .012, -q.p[1]); $('#widok').style.cursor = 'pointer'; }
}
let wciaz = null; const palce = new Map();
function dol(e) { if (!gotowe) return; e.target.setPointerCapture?.(e.pointerId); palce.set(e.pointerId, [e.clientX, e.clientY]); wciaz = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, ruch: false, roz: palce.size > 1 ? rozstaw() : 0 }; if (wstep) schowajWstep(); $('#widok').focus({ preventScroll: true }); }
const rozstaw = () => { const [a, b] = [...palce.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
function ruch(e) {
  ruszWskaz(e); if (!wciaz || !palce.has(e.pointerId)) return; palce.set(e.pointerId, [e.clientX, e.clientY]); const dx = e.clientX - wciaz.x, dy = e.clientY - wciaz.y; if (Math.hypot(e.clientX - wciaz.x0, e.clientY - wciaz.y0) > 7) wciaz.ruch = true;
  if (palce.size > 1) { const r = rozstaw(); if (tryb === 'makieta' && wciaz.roz) orb.tod = clamp(orb.tod * wciaz.roz / r, orb.baza * .3, orb.baza * 1.25); wciaz.roz = r; wciaz.ruch = true; wciaz.x = e.clientX; wciaz.y = e.clientY; return; }
  if (!wciaz.ruch) return; wciaz.x = e.clientX; wciaz.y = e.clientY;
  if (tryb === 'makieta') { orb.taz = clamp(orb.taz - dx * .22, -75, 75); orb.tel = clamp(orb.tel + dy * .16, 24, 86); } else if (!lot) { const s = kam.fov / h * Math.PI / 180 * 1.05; ja.k -= dx * s; ja.p = clamp(ja.p + dy * s, -1.1, .9); ja.dk = -dx * s; ja.dp = dy * s; if (trasa) trasa.patrz = false; kursor.visible = false; }
}
function gore(e) {
  palce.delete(e.pointerId); const q = wciaz; if (palce.size) { wciaz = { ...q, roz: 0, ruch: true, x: [...palce.values()][0][0], y: [...palce.values()][0][1] }; return; } wciaz = null; if (!q || q.ruch || e.timeStamp - q.t > 600 || !gotowe || lot) return;
  if (tryb === 'makieta') { const r = promien(e.clientX, e.clientY), t = (.5 - r.origin.y) / r.direction.y, x = r.origin.x + r.direction.x * t, y = -(r.origin.z + r.direction.z * t), id = pokojTu(x, y); wybierz(id && d.pokoje[id].s ? id : null); return; }
  if (KL.contains('wybiera')) { KL.remove('wybiera'); $('#dokad').setAttribute('aria-expanded', false); return; }
  if (jazda) return; const p = wskaz(e.clientX, e.clientY); rada('', 1); if (p.schody) { jedz(ja.pietro ? -1 : 1); return; } if (p.p) { KL.remove('prowadzi'); U.uWybor.value = 0; idz(droga([ja.x, ja.y], p.p)); }
}

// ---------- interfejs ----------
function menu() {
  const n = $('#dzialy'), st = getComputedStyle(document.documentElement), pas = 11, wr = 46, H = n.clientHeight, ids = Object.keys(d.kolory), sp = tryb === 'spacer', y0 = sp && !maly ? 118 : 0; n.innerHTML = ''; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.append(s); menu.pasy = [];
  ids.forEach((id, i) => {
    const x = pas * (i + .5), y = y0 + wr * (i + .5), r = pas * (6 - i) + 9, p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', `M${x} ${H + 4}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}H${pas * 7 + 13}`); p.setAttribute('stroke', d.kolory[id]); s.append(p); const l = p.getTotalLength(); p.style.strokeDasharray = l; p.style.strokeDashoffset = gotowe ? 0 : l; menu.pasy.push([p, l]);
    const b = document.createElement('button'); b.dataset.id = id; b.style.cssText = `top:${y - 18}px;--k:${d.kolory[id]};--t:${litery(id)};transition-delay:${gotowe ? 0 : (6 - i) * 45}ms`; b.innerHTML = `${d.pokoje[id].n}<span>${d.pokoje[id].m} m²</span>`; b.setAttribute('aria-pressed', wybor === id); b.onclick = () => { schowajWstep(); if (tryb === 'spacer') { KL.remove('wybiera'); $('#dokad').setAttribute('aria-expanded', false); if (ja.pietro) staw(9, 12.6, 14, 8); doPomieszczenia(id); } else wybierz(wybor === id ? null : id); }; n.append(b);
  });
  const dodaj = (t, y, f, id) => { const b = document.createElement('button'); b.className = 'bez'; b.style.top = y + 'px'; b.textContent = t; b.onclick = f; if (id) b.id = id; n.append(b); return b; }, y1 = y0 + wr * 7 + 14, zamknij = () => { KL.remove('wybiera'); $('#dokad').setAttribute('aria-expanded', false); };
  if (!sp) { const L = WOLNE(), b = dodaj('Pokaż wolne', y1, () => { schowajWstep(); pokazWolne(!wolne); }, 'wolne'); b.innerHTML += `<span>${L.reduce((s, k) => s + d.pokoje[k].m, 0)} m²</span>`; b.setAttribute('aria-pressed', wolne); if (maly) n.prepend(b); }
  else { [...['rejestracja', 'gabinet', 'lokal1', 'lokal2'].map(id => [d.pokoje[id].n.replace(' i poczekalnia', ''), () => { if (ja.pietro) staw(9, 12.6, 14, 8); doPomieszczenia(id); }]), ja.pietro ? ['Zjedź na parter', () => jedz(-1)] : ['Wjedź na I piętro', () => jedz(1)]].forEach(([t, f], i) => dodaj(t, y1 + i * 40, () => { zamknij(); rada('', 1); U.uWybor.value = 0; f(); })); }
}
function postep(p) { menu.pasy?.forEach(([e, l], i) => { e.style.strokeDashoffset = l * (1 - clamp(p * 1.15 - (6 - i) * .02, 0, 1)); }); if (maly) document.querySelectorAll('#dzialy button').forEach((b, i) => { if (p > (i + .5) / 7.5) b.style.transform = 'none'; }); }
const plakietki = [];
function etykiety() { const e = $('#etykiety'); for (const [id, p] of Object.entries(d.pokoje)) { if (!p.s) continue; const b = document.createElement('button'), [x, y] = POK(id); const t = b.textContent = p.n.replace(' i poczekalnia', ''); if (!d.kolory[id] && !id.startsWith('lokal') && id !== 'rejestracja') b.className = 'cicha'; if (d.kolory[id]) { b.style.setProperty('--k', d.kolory[id]); b.style.setProperty('--t', litery(id)); } b.tabIndex = -1; b.onclick = () => wybierz(wybor === id ? null : id); e.append(b); plakietki.push({ b, id, t, p: v3(id === 'rejestracja' ? 13.6 : x, id === 'rejestracja' ? 8.2 : y, 1.9) }); } }
const tmp = new T.Vector3();
function ruszEtykiety() {                                                              // rzut na ekran, potem rozsunięcie tych, które na siebie nachodzą
  const L = []; for (const o of plakietki) { tmp.copy(o.p).project(kam); o.sz ??= [o.b.offsetWidth, o.b.offsetHeight]; if (!o.sz[0]) continue; o.x = (tmp.x + 1) / 2 * w; o.y = (1 - tmp.y) / 2 * h - 13 - o.sz[1] / 2; o.dy = 0; L.push(o); }
  L.sort((a, b) => a.y - b.y); for (let k = 0; k < 4; k++) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], nx = (a.sz[0] + b.sz[0]) / 2 + 3 - Math.abs(a.x - b.x), ny = (a.sz[1] + b.sz[1]) / 2 + 3 - (b.y + b.dy - a.y - a.dy); if (nx > 0 && ny > 0) { const q = Math.min(ny, nx) / 2; a.dy -= q; b.dy += q; } }
  for (const o of L) { o.b.style.transform = `translate(${(o.x - o.sz[0] / 2).toFixed(1)}px,${(o.y + o.dy - o.sz[1] / 2).toFixed(1)}px)`; o.b.style.opacity = wybor && wybor !== o.id || wolne && d.pokoje[o.id].s !== 'wolne' ? .28 : 1; }
}
let strz, slad;
function mapka() {
  const c = d.czapki.find(q => q[0] <= 1.3 && q[1] > 1.3), pr = c[2].map(r => `M${r[0]} ${D - r[1]}H${r[2]}V${D - r[3]}H${r[0]}z`).join(''), ln = Object.entries(d.linie).map(([k, L]) => `<path d="M${L.filter(p => p[1] > 0).map(p => p[0].toFixed(2) + ' ' + (D - p[1]).toFixed(2)).join('L')}" stroke="${d.kolory[k]}"/>`).join('');
  $('#mapka').innerHTML = `<svg viewBox="-1 -1 ${W + 2} ${D + 2}"><path d="M0 0H${W}V${D}H0z" fill="#fff"/><path d="M7.750 ${D - 24.4}h3.200v10h-3.200z" fill="#b9c2c7"/><g fill="none" stroke-width=".34">${ln}</g><path d="${pr}" fill="${CIEMNY}"/><path id="slad" fill="none" stroke="${CIEMNY}" stroke-width=".3" stroke-dasharray=".7 .5"/><g id="ja"><path d="M0 0L-3.200 -4.600A5.600 5.600 0 0 1 3.200 -4.600z" fill="${CIEMNY}" opacity=".22"/><circle r="1.050" fill="${CIEMNY}" stroke="#fff" stroke-width=".45"/></g></svg>`; strz = $('#ja'); slad = $('#slad');
  $('#mapka').onclick = e => { if (jazda || ja.pietro) return; const r = $('#mapka svg').getBoundingClientRect(), sk = Math.min(r.width / (W + 2), r.height / (D + 2)), x = (e.clientX - r.left - (r.width - sk * (W + 2)) / 2) / sk - 1, y = D + 1 - (e.clientY - r.top - (r.height - sk * (D + 2)) / 2) / sk, P = najblizsze(x, y, 3); if (P) { KL.remove('prowadzi'); U.uWybor.value = 0; idz(droga([ja.x, ja.y], P)); } };
}

// ---------- pętla ----------
let ost = 0, sumaT = 0, ileT = 0, tPok = 0;
function krokSpaceru(dt) {
  if (jazda) {                                                                          // jazda schodami ruchomymi
    const v = 1.25; jazda.s += jazda.kier * v * dt; const [y0, z] = sch.na(jazda.s), y = y0 + Math.min(0, jazda.s) + Math.max(0, jazda.s - sch.dl); ja.x = jazda.x; ja.y = y; ja.z = z + OKO; const cel = jazda.kier > 0 ? 0 : Math.PI; if (jazda.patrz !== false && !wciaz) { ja.k += Math.atan2(Math.sin(cel - ja.k), Math.cos(cel - ja.k)) * Math.min(1, dt * 1.6); ja.p += ((jazda.kier > 0 ? .1 : -.24) - ja.p) * Math.min(1, dt * 1.5); }
    if (jazda.kier > 0 ? jazda.s >= sch.dl : jazda.s <= 0) { ja.pietro = jazda.kier > 0 ? 1 : 0; const g = ja.pietro; jazda = null; ja.z = OKO + 4 * g; idz(g ? [[ja.x, ja.y], [ja.x, 25.9], [12.6, 28.2]] : [[ja.x, ja.y], [ja.x, 13.4], [9.2, 12.2]], { cel: g ? [12.6, 28.2, 12.8, 34] : [9.2, 12.2, 11.5, 8], vm: 1.6 }); if (g) { podpisz('I piętro', null); rada('Tak samo powstałyby wyższe kondygnacje. Kliknij schody, żeby zjechać.', 7000); } }
    return;
  }
  const kx = (klawisze.d || klawisze.arrowright && klawisze.shift ? 1 : 0) - (klawisze.a || klawisze.arrowleft && klawisze.shift ? 1 : 0), ky = (klawisze.w || klawisze.arrowup ? 1 : 0) - (klawisze.s || klawisze.arrowdown ? 1 : 0), ob = klawisze.shift ? 0 : (klawisze.arrowright || klawisze.e ? 1 : 0) - (klawisze.arrowleft || klawisze.q ? 1 : 0);
  if (ob) ja.dk = lerp(ja.dk, ob * 1.7 * dt, Math.min(1, dt * 10));
  if (kx || ky) { trasa = null; KL.remove('prowadzi'); const v = 2.3 * dt / Math.hypot(kx, ky), dx = (Math.sin(ja.k) * ky + Math.cos(ja.k) * kx) * v, dy = (Math.cos(ja.k) * ky - Math.sin(ja.k) * kx) * v; if (mozna(ja.x + dx, ja.y + dy)) { ja.x += dx; ja.y += dy; } else if (mozna(ja.x + dx, ja.y)) ja.x += dx; else if (mozna(ja.x, ja.y + dy)) ja.y += dy; if (!ja.pietro && ja.x > 7.8 && ja.x < 10.9 && ja.y > 13.75 && ky > 0 && Math.cos(ja.k) > .8) jedz(1); }
  if (!wciaz) { ja.k += ja.dk; ja.p = clamp(ja.p + ja.dp, -1.1, .9); const g = Math.exp(-dt * 7); ja.dk *= g; ja.dp *= g; }
  if (trasa) {
    const t = trasa, zost = t.dl - t.s; t.v = Math.min(t.v + 3.2 * dt, t.vm, Math.sqrt(2 * 2.6 * Math.max(zost, .002))); t.s = Math.min(t.dl, t.s + t.v * dt); [ja.x, ja.y] = naTrasie(t, t.s);
    if (t.patrz && !wciaz) { let k, p = t.poch; const f = naTrasie(t, Math.min(t.dl, t.s + t.przod)); if (t.cel && zost < 2.2) { k = Math.atan2(t.cel[2] - ja.x, t.cel[3] - ja.y); p = -.09; } else k = Math.hypot(f[0] - ja.x, f[1] - ja.y) > .25 ? Math.atan2(f[0] - ja.x, f[1] - ja.y) : ja.k; const r = Math.atan2(Math.sin(k - ja.k), Math.cos(k - ja.k)); ja.k += r * Math.min(1, dt * 3.1); ja.p += (p - ja.p) * Math.min(1, dt * 1.8); }
    if (zost < .01) { const r = t.cel && t.patrz ? Math.atan2(t.cel[2] - ja.x, t.cel[3] - ja.y) : null; if (r === null || Math.abs(Math.atan2(Math.sin(r - ja.k), Math.cos(r - ja.k))) < .02 || (t.stoj = (t.stoj || 0) + dt) > 2) { trasa = null; t.koniec?.(); } }
  }
}
let przed = null, dosc = false;
function jakosc(s) {                                                                    // wolne urządzenie: mniej pikseli, potem bez odbić; gdy to nic nie daje (np. 30 klatek w trybie oszczędzania baterii), wraca pełna jakość
  if (dosc) return; if (przed && s > przed.s * .9) { skala = przed.skala; odbicia = przed.odbicia; dosc = true; rozmiar(); return; } przed = null; if (s < .027) return;
  przed = { s, skala, odbicia }; if (skala > .9 || !odbicia && skala > .55) skala *= .8; else if (odbicia) odbicia = false; else { przed = null; dosc = true; return; } rozmiar();
}
let oszczednie = false, ruszone = 0, para = 0; for (const z of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'resize']) addEventListener(z, () => ruszone = performance.now(), { passive: true });
function klatka(t) {
  requestAnimationFrame(klatka); if (lot || wstep || trasa || jazda) ruszone = t; oszczednie = t - ruszone > 2500; if (oszczednie && (para = 1 - para)) return;      // nic się nie dzieje: co druga klatka, telefon się nie grzeje
  const dt = Math.min(.05, (t - ost) / 1000 || .016); ost = t; if (!gotowe) return; U.uCzas.value += dt; sch.krok(dt);
  if (wstep) { wstep.t += dt; const s = wstep.t, a = q => plyn(clamp(q, 0, 1)); U.uPie.value.set(7 * a((s - .95) / 1.7), 13 * a((s - .75) / 1.7), 20 * a((s - .55) / 1.7), 1 - clamp((s - 1.3) / 1, 0, 1)); U.uLinia.value = Math.max(0, (s - 1.7) * 21); const e = a((s - .3) / 3); orb.az = lerp(-40, orb.taz, e); orb.el = lerp(25, orb.tel, e); orb.od = lerp(orb.baza * 1.12, orb.tod, e); if (s > 4.1) schowajWstep(); }
  if (lot) { lot.t += dt; const u = clamp(lot.t / lot.czas, 0, 1), e = plyn(u), { a, b } = lot, s = lot.luk ? { p: a.p.clone().lerp(b.p, e), q: a.q.clone().slerp(b.q, plyn(clamp(e * 1.15 - .05, 0, 1))) } : oblot(lot, u); if (lot.luk) s.p.z += Math.sin(e * Math.PI) * 14; ustaw({ ...s, f: lerp(a.f, b.f, e), ox: lerp(a.ox, b.ox, e), oy: lerp(a.oy, b.oy, e) }); lot.krok?.(e); U.uLot.value = lot.luk ? clamp(lot.t / lot.czas * 4, 0, 1) : 0; if (lot.t >= lot.czas) { U.uLot.value = 0; const k = lot.koniec; lot = null; KL.remove('leci'); k?.(); } }
  else if (tryb === 'makieta') { if (!wstep) { const k = 1 - Math.exp(-dt * 7); for (const q of ['az', 'el', 'od', 'x', 'y']) orb[q] += (orb['t' + q] - orb[q]) * k; } ustaw(stanMakiety()); }
  else { krokSpaceru(dt); ustaw(stanSpaceru()); }
  const nisko = kam.position.y < 3.29 || ja.pietro || jazda; U.uGora.value = nisko ? 1 : 0; if (tryb === 'spacer' && !lot) U.uCiecie.value = 99; M.lampy.visible = !!nisko; M.pietra.visible = !!wstep || (tryb === 'spacer' && kam.position.z > -.6 && U.uPie.value.w > 0); U.uPokSila.value += (((wybor || wolne) && tryb === 'makieta' ? 1 : 0) - U.uPokSila.value) * Math.min(1, dt * 8); if (tryb !== 'spacer') kursor.visible = false;
  if (tryb === 'makieta' && !lot) ruszEtykiety(); else if (tryb === 'spacer') { tPok -= dt; if (tPok < 0) { tPok = .2; if (!KL.contains('prowadzi') && !lot && !jazda && !ja.pietro) podpisz(null, pokojTu(ja.x, ja.y)); slad.setAttribute('d', trasa ? 'M' + trasa.P.slice(Math.floor(trasa.s / trasa.krok)).filter((_, i) => i % 5 === 0).map(p => p[0].toFixed(1) + ' ' + (D - p[1]).toFixed(1)).join('L') : ''); } $('#mapka').style.visibility = ja.pietro || jazda ? 'hidden' : ''; strz.setAttribute('transform', `translate(${ja.x.toFixed(2)} ${(D - ja.y).toFixed(2)}) rotate(${(ja.k * 180 / Math.PI).toFixed(1)})`); }
  const od = odbicia && tryb === 'spacer' && !ja.pietro && kam.position.y < 3.29; U.uOdb.value = od ? 1 : 0; if (od) lus.rysuj(sc, kam, [M.podloga, M.linie, M.teren, M.czapki, kursor]); zwi.rysuj(kam, od && !lot && ja.x > 10 && ja.x < 19.5 && ja.y > 19 && ja.y < 26.3, [kursor]); rn.render(sc, kam);
  if (oszczednie || document.visibilityState !== 'visible') sumaT = ileT = 0; else { sumaT += dt; if (++ileT === 45) { jakosc(sumaT / 45); sumaT = ileT = 0; } }
}
function rozmiar() { w = innerWidth; h = innerHeight; maly = MQ.matches; const dpr = Math.min(devicePixelRatio || 1, maly ? 2 : 1.75) * skala; rn.setPixelRatio(dpr); rn.setSize(w, h, false); kam.aspect = w / h; lus.rozmiar(w * dpr * .5, h * dpr * .5); zwi.rozmiar(w * dpr * .75, h * dpr * .75); plakietki.forEach(o => o.sz = null); if (gotowe || M) dopasuj(!!wstep); }

// ---------- start ----------
async function start() {
  if (!window.DecompressionStream) throw new Error('stara');
  rn = new T.WebGLRenderer({ canvas: $('#widok'), antialias: true, powerPreference: 'high-performance' }); dzien(0); rn.outputColorSpace = T.LinearSRGBColorSpace; kam = new T.PerspectiveCamera(FOVM, 1, 1, 400);
  const mb = maly && Math.max(screen.width, screen.height) < 1100 ? '-m' : '', CEL = mb ? 1.35e6 : 1.75e6; let ile = 0; const plus = n => { ile += n; postep(Math.min(.94, ile / CEL)); }, obraz = async n => { const i = new Image(), u = URL.createObjectURL(await pobierz(`dane/${n}${mb}.webp`, plus)); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i; }, obr = {};
  const model = wczytajModel(plus).then(m => { d = m.d; [W, D] = d.wym; menu(); postep(Math.min(.94, ile / CEL)); return m; }); const [m, a, b, c] = await Promise.all([model, obraz('mury'), obraz('podloga'), obraz('teren'), document.fonts.load('700 40px "Atkinson Hyperlegible Next"', 'Ął')]); obr.mury = a; obr.podloga = b; obr.teren = c;
  M = zbuduj(m, obr); sc = M.scena; const UL = '#ffffff'; napisy(d, sc, [['Sienkiewicza', 21.4, -2.4, 0, -1, .58, UL, null, 4]]); sch = stopnie(d, sc); lus = lustro(rn); zwi = zwierciadlo(rn, sc, [13.862, 16.738, 26.317, 1.112, 2.088]); przygotujMape(d.chodzenie); etykiety(); mapka();
  kursor = new T.Mesh(new T.RingGeometry(.15, .2, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x1e252a, transparent: true, opacity: .8, depthWrite: false })); kursor.visible = false; kursor.renderOrder = 6; sc.add(kursor);
  KL.add('makieta'); rozmiar(); ustaw(stanMakiety()); rn.compile(sc, kam); const cel = location.hash.slice(1), jest = d.pokoje[cel]?.s; if (SPOKOJ || jest) { U.uLinia.value = 99; U.uPie.value.w = 0; } else { wstep = { t: 0 }; KL.add('wstep'); } postep(1); rn.render(sc, kam); await new Promise(r => setTimeout(r, 60)); gotowe = true; dopasuj(true); KL.remove('laduje'); KL.add('gotowe'); requestAnimationFrame(klatka); if (jest) { wybierz(cel); setTimeout(() => { if (tryb === 'makieta' && wybor === cel) wejdz(cel); }, 1400); }
}
const cv = $('#widok'); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gotowe = false; const b = $('#blad'); b.hidden = false; b.textContent = 'Przeglądarka przerwała rysowanie. Odśwież stronę.'; }); cv.addEventListener('pointerdown', dol); cv.addEventListener('pointermove', ruch); cv.addEventListener('pointerup', gore); cv.addEventListener('pointercancel', e => { palce.delete(e.pointerId); wciaz = null; }); cv.addEventListener('pointerleave', () => { if (kursor) kursor.visible = false; });
cv.addEventListener('wheel', e => { e.preventDefault(); if (!gotowe) return; schowajWstep(); if (tryb === 'makieta') orb.tod = clamp(orb.tod * Math.exp(e.deltaY * .0011), orb.baza * .3, orb.baza * 1.25); else if (!lot && !jazda && Math.abs(e.deltaY) > 5) { const s = -Math.sign(e.deltaY) * .55, x = ja.x + Math.sin(ja.k) * s, y = ja.y + Math.cos(ja.k) * s; if (mozna(x, y)) idz([[ja.x, ja.y], [x, y]], { patrz: false }); } }, { passive: false });
addEventListener('keydown', e => { if (e.target.closest?.('button,a') && (e.key === 'Enter' || e.key === ' ')) return; klawisze[e.key.toLowerCase()] = true; klawisze.shift = e.shiftKey; if (/^arrow/i.test(e.key)) e.preventDefault(); if (e.key === 'Escape' && gotowe) { if (KL.contains('wybiera')) $('#dokad').click(); else if (tryb === 'spacer') $('#gora').click(); else if (wolne) pokazWolne(false); else wybierz(null); } if (tryb === 'makieta' && gotowe && /^arrow/i.test(e.key)) { orb.taz = clamp(orb.taz + (e.key === 'ArrowLeft' ? -8 : e.key === 'ArrowRight' ? 8 : 0), -75, 75); orb.tel = clamp(orb.tel + (e.key === 'ArrowUp' ? 6 : e.key === 'ArrowDown' ? -6 : 0), 24, 86); } });
addEventListener('keyup', e => { klawisze[e.key.toLowerCase()] = false; klawisze.shift = e.shiftKey; }); addEventListener('blur', () => klawisze = {}); addEventListener('resize', () => { if (rn && M) { rozmiar(); menu(); } });
$('#wejdz').onclick = () => wejdz(null, () => { idz([[8.96, -4.6], [8.96, 4.1]], { vm: 2.4, koniec: () => rada(matchMedia('(pointer:coarse)').matches ? 'Dotknij podłogi, żeby tam podejść. Przeciągnij, żeby się rozejrzeć.' : 'Kliknij podłogę, żeby tam podejść. Przeciągnij, żeby się rozejrzeć.', 9000) }); }); const naGore = () => history.state?.s ? history.back() : zGory(); addEventListener('popstate', () => { if (gotowe && tryb === 'spacer') zGory(); }); $('#gora').onclick = naGore; $('#dokad').onclick = () => { const o = KL.toggle('wybiera'); $('#dokad').setAttribute('aria-expanded', o); if (o) menu(); };
$('#gdzie').onclick = () => { const k = $('#karta'); if (!k.hidden && wybor === gdzieId) { k.hidden = true; return; } wybierz(gdzieId, true); U.uWybor.value = 0; }; $('#prowadz').onclick = () => prowadz(wybor); $('#stan').onclick = () => wejdz(wybor); $('#zamknij').onclick = () => { if (tryb === 'makieta') wybierz(null); else $('#karta').hidden = true; };
$('#link').onclick = async e => { const u = location.origin + location.pathname + '#' + wybor; try { await navigator.clipboard.writeText(u); e.target.textContent = 'Link skopiowany'; } catch { e.target.textContent = u; } };
start().catch(e => { console.error(e); KL.add('zepsute'); const b = $('#blad'); b.hidden = false; b.textContent = /WebGL/i.test(e.message) ? 'Ta przeglądarka nie rysuje 3D (WebGL jest wyłączony). Otwórz link w innej przeglądarce albo na telefonie.' : e.message === 'stara' ? 'Ta przeglądarka jest za stara na spacer 3D. Zaktualizuj ją albo otwórz link w Chrome, Edge, Firefox lub Safari.' : 'Nie udało się wczytać modelu. Sprawdź połączenie i odśwież stronę.'; });
