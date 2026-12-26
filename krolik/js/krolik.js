// Królik na stole drukarki: składa się warstwa po warstwie, wstaje, a potem można go ruszać.
import * as T from './three.module.min.js';
const $ = s => document.querySelector(s), { PI, sin, cos, min, max, abs, exp, tan } = Math, RAD = PI / 180, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const plotno = $('#scena'), stol = $('#stol'), panel = $('#panel'), suwak = $('#warstwa'), spokojnie = matchMedia('(prefers-reduced-motion:reduce)').matches;
const NAZWY = { glowny: 'g', bialy: 'b', rozowy: 'r', ciemny: 'c' }, SIAD = -76, H = .2;
const ZESTAWY = [['#b7a4ee', '#fff9f0', '#ff8ea2', '#2a2440'], ['#7fcfb4', '#fff8ee', '#ff9a8c', '#23373a'], ['#f6ab7c', '#fff6e8', '#ef6f8b', '#4a2a22'], ['#8fc1ee', '#ffffff', '#ffb0c6', '#1f2f4a'], ['#94624a', '#f8e6d2', '#f3a6a4', '#2b1a16']];

async function start() {
  const [opis, buf] = await Promise.all([fetch('dane/krolik.json').then(r => r.json()), fetch('dane/krolik.bin').then(r => r.arrayBuffer())]), ILE = opis.warstwy.length;
  const gl = new T.WebGLRenderer({ canvas: plotno, antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance' });
  gl.setClearColor(0, 0); gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.localClippingEnabled = true;
  const scena = new T.Scene(), kam = new T.PerspectiveCamera(26, 1, 20, 2400); scena.environment = lampy(gl); scena.environmentIntensity = 1;
  const slonce = new T.DirectionalLight(0xfff3e2, 1.55), SL = new T.Vector3(-120, 230, 170); slonce.castShadow = true; Object.assign(slonce.shadow.camera, { left: -95, right: 95, top: 125, bottom: -95, near: 60, far: 560 }); slonce.shadow.mapSize.setScalar(2048); slonce.shadow.radius = 7; slonce.shadow.normalBias = .25; slonce.shadow.bias = -.0004; scena.add(slonce, slonce.target); slonce.target.position.set(0, 20, 0);
  scena.add(plyta());

  // ---------- części ----------
  const ciecie = new T.Plane(new T.Vector3(0, -1, 0), 1e3), mat = {}; for (const k in NAZWY) mat[k] = new T.MeshStandardMaterial({ roughness: k === 'ciemny' ? .28 : .5, clippingPlanes: [ciecie], clipShadows: true });
  const cale = new T.Group(), staw = {}, zaslepki = new T.Group(), porzadek = Object.keys(NAZWY); scena.add(cale, zaslepki);
  const licz = (side, op) => new T.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthTest: false, clippingPlanes: [ciecie], stencilWrite: true, stencilFunc: T.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op }), tyl = licz(T.BackSide, T.IncrementWrapStencilOp), przod = licz(T.FrontSide, T.DecrementWrapStencilOp), wzornik = [];
  for (const [nazwa, zrodlo, lustro] of [['tulow', 'tulow', 1], ['glowa', 'glowa', 1], ['lewa', 'reka', 1], ['prawa', 'reka', -1], ['nogaL', 'noga', 1], ['nogaP', 'noga', -1]]) {
    const os = opis.osie[zrodlo] || [0, 0], g = new T.Group(), w = new T.Group(); g.position.set(0, os[0], os[1]); w.position.set(0, -os[0], -os[1]); w.scale.x = lustro; const obrot = new T.Group(); obrot.add(w); g.add(obrot); cale.add(g); staw[nazwa] = obrot;
    for (const s of opis.siatki) if (s.czesc === zrodlo) {
      const geo = s.geo ||= siatka(s), m = new T.Mesh(geo, mat[s.kolor]); m.castShadow = m.receiveShadow = true; m.renderOrder = 9; w.add(m);
      const n = porzadek.indexOf(s.kolor); for (const q of [tyl, przod]) { const d = new T.Mesh(geo, q); d.renderOrder = n + 1; d.visible = false; w.add(d); wzornik.push(d); }
    }
  }
  porzadek.forEach((k, i) => { const p = new T.Mesh(new T.PlaneGeometry(90, 126), new T.MeshStandardMaterial({ roughness: .62, stencilWrite: true, stencilRef: 0, stencilFunc: T.NotEqualStencilFunc, stencilFail: T.ReplaceStencilOp, stencilZFail: T.ReplaceStencilOp, stencilZPass: T.ReplaceStencilOp })); p.material.color = mat[k].color; p.rotation.x = -PI / 2; p.receiveShadow = true; p.renderOrder = i + 1.1; p.position.y = i * .012; p.onAfterRender = r => r.clearStencil(); zaslepki.add(p); });
  function siatka(s) { const g = new T.BufferGeometry(); const p = new Float32Array(s.v * 3), q = new Int16Array(buf, s.p, s.v * 4); for (let i = 0; i < s.v; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = q[i * 4 + j] / opis.skala; g.setAttribute('position', new T.BufferAttribute(p, 3)); const n = new Float32Array(s.v * 3), r = new Int16Array(buf, s.n, s.v * 4); for (let i = 0; i < s.v; i++) for (let j = 0; j < 3; j++) n[i * 3 + j] = r[i * 4 + j] / 32767; g.setAttribute('normal', new T.BufferAttribute(n, 3)); g.setIndex(new T.BufferAttribute(new (s.b === 2 ? Uint16Array : Uint32Array)(buf, s.k, s.i), 1)); g.computeBoundingSphere(); return g; }

  // ---------- ruch: każda wartość to sprężyna ----------
  const spr = (x, w = 9, z = .62) => ({ x, v: 0, c: x, w, z }), S = { wstal: spr(0, 6.5, .72), siedzi: spr(0, 8, .8), lewa: spr(0), prawa: spr(0), skret: spr(0, 8, .6), przechyl: spr(0, 8, .5), wys: spr(0, 14, 1), kat: spr(0, 7, 1), pion: spr(0, 7, 1), widok: spr(0, 5, 1) };
  let stan = 'lezy', macha = 0, skok = 0, czas = 0, pokaz = 0, obrot = 0, nachyl = 0, rozped = 0, brudny = 1;
  const idz = k => Object.entries(k).forEach(([n, c]) => { S[n].c = c; });
  const lapki = { lewa: 0, prawa: 0 }, glowki = [[0, 0], [34, 0], [-34, 0], [0, 12]]; let glowka = 0;
  const spoczynek = () => stan === 'siedzi' ? -52 : stan === 'stoi' ? -6 : 0;
  function ustaw(nowy) {
    stan = nowy; lapki.lewa = lapki.prawa = glowka = 0; macha = 0; idz({ wstal: nowy === 'lezy' ? 0 : 1, siedzi: nowy === 'siedzi' ? 1 : 0, lewa: spoczynek(), prawa: spoczynek(), skret: 0, przechyl: 0, widok: nowy === 'lezy' ? 0 : 1 });
    if (nowy !== 'lezy') { suwak.value = ILE; opisz(); S.wys.c = ILE; }
    stol.classList.toggle('lezy', nowy === 'lezy'); $('#siad').textContent = nowy === 'siedzi' ? 'Wstań' : 'Usiądź'; $('#loz').textContent = nowy === 'lezy' ? 'Postaw' : 'Połóż na stole'; brudny = 1;
  }
  function pomachaj() { if (stan === 'lezy') { ustaw('stoi'); macha = 2.6; } else macha = 1.9; brudny = 1; }
  function opisz() { const n = +suwak.value, k = opis.warstwy[n - 1]; $('#ktora').textContent = `${n} z ${ILE}, ${k.length === 1 ? '1 kolor' : k.length + ' kolory'}`; suwak.style.setProperty('--ile', (n - 1) / (ILE - 1) * 100 + '%'); const calosc = n === ILE; document.querySelectorAll('.szpule label').forEach(l => l.classList.toggle('spi', !calosc && !k.includes(NAZWY[l.firstElementChild.dataset.k]))); if (calosc) $('#ktora').textContent = `${n} z ${ILE}`; }
  $('#machaj').onclick = () => { pokaz = -1; pomachaj(); };
  $('#siad').onclick = () => { pokaz = -1; ustaw(stan === 'siedzi' ? 'stoi' : 'siedzi'); };
  $('#loz').onclick = () => { pokaz = -1; ustaw(stan === 'lezy' ? 'stoi' : 'lezy'); };
  suwak.oninput = () => { pokaz = -1; if (stan !== 'lezy') { const v = suwak.value; ustaw('lezy'); suwak.value = v; } S.wys.c = +suwak.value; opisz(); brudny = 1; };
  const pola = [...document.querySelectorAll('.szpule input')], barwa = (p, k) => { p.value = k; p.parentElement.style.setProperty('--k', k); mat[p.dataset.k].color.set(k); brudny = 1; }; pola.forEach(p => { p.oninput = () => barwa(p, p.value); barwa(p, p.value); }); let zestaw = 0;
  $('#zestaw').onclick = () => { zestaw = (zestaw + 1) % ZESTAWY.length; pola.forEach((p, i) => barwa(p, ZESTAWY[zestaw][i])); };

  // ---------- palec i mysz ----------
  const KULE = { glowa: [[0, 56, 10, 21], [10.5, 84, 5, 9], [-13, 85, 5, 9]], lewa: [[15, 29, 5, 7], [22, 27, 5, 7], [28.5, 21.5, 5, 7.5]], nogaL: [[17, 15, 6, 8], [17.5, 5, 9, 9]], tulow: [[0, 24, 10, 13]] }; KULE.prawa = KULE.lewa.map(([x, ...r]) => [-x, ...r]); KULE.nogaP = KULE.nogaL.map(([x, ...r]) => [-x, ...r]);
  const promien = new T.Raycaster(), kula = new T.Sphere(), pkt = new T.Vector3(), traf = new T.Vector3();
  function coTam(e) { const r = plotno.getBoundingClientRect(); promien.setFromCamera({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2 }, kam); let co = null, d = 1e9; for (const n in KULE) for (const [x, y, z, q] of KULE[n]) { const o = staw[n], os = o.parent.position; kula.center.copy(o.localToWorld(pkt.set(x, y - os.y, z - os.z))); kula.radius = q; if (promien.ray.intersectSphere(kula, traf)) { const l = traf.distanceTo(kam.position); if (l < d) { d = l; co = n; } } } return co; }
  let chwyt = null;
  plotno.addEventListener('pointerdown', e => { if (e.button) return; chwyt = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), ruszyl: false }; plotno.setPointerCapture(e.pointerId); rozped = 0; });
  plotno.addEventListener('pointermove', e => { if (!chwyt) { if (e.pointerType === 'mouse') plotno.classList.toggle('nad', ![null, 'tulow'].includes(coTam(e))); return; } if (!chwyt.ruszyl && Math.hypot(e.clientX - chwyt.x0, e.clientY - chwyt.y0) > 6) { chwyt.ruszyl = true; plotno.classList.add('ciagnie'); } if (chwyt.ruszyl) { const dx = e.clientX - chwyt.x; obrot -= dx * .42; rozped = -dx * .42 * 40; if (e.pointerType === 'mouse') nachyl = clamp(nachyl + (e.clientY - chwyt.y) * .24, -30, 60); brudny = 1; } chwyt.x = e.clientX; chwyt.y = e.clientY; });
  const pusc = e => { if (chwyt && !chwyt.ruszyl && e.type === 'pointerup') { const n = coTam(e); if (n && pokaz >= 0) wstan(); else if (n) rusz(n); } if (chwyt && chwyt.ruszyl && performance.now() - chwyt.t < 30) rozped = 0; chwyt = null; plotno.classList.remove('ciagnie'); };
  plotno.addEventListener('pointerup', pusc); plotno.addEventListener('pointercancel', pusc);
  function wstan() { pokaz = -1; ustaw('stoi'); macha = 3; }
  function rusz(n) {
    if (stan === 'lezy' && +suwak.value < ILE) return; brudny = 1; macha = 0;
    if (n === 'lewa' || n === 'prawa') { lapki[n] = (lapki[n] + 1) % 3; S[n].c = [spoczynek(), -95, -165][lapki[n]]; }
    else if (n === 'glowa') { glowka = (glowka + 1) % glowki.length; idz({ skret: glowki[glowka][0], przechyl: glowki[glowka][1] }); }
    else if (stan === 'lezy') ustaw('stoi'); else if (n !== 'tulow') ustaw(stan === 'siedzi' ? 'stoi' : 'siedzi'); else skok = 1;
  }

  // ---------- klatka ----------
  const PODPORY = [['tulow', -8, 6.6, 1], ['tulow', 8, 6.6, 15], ['nogaL', 17, 0, .5], ['nogaL', 17, 0, 16.4], ['nogaL', 17, 14, 0], ['glowa', -19, 56, 0], ['glowa', 13, 101, 0], ['glowa', -20, 97, 0], ['glowa', 0, 56, 21]], w = {}, cel = new T.Vector3();
  function wymiary() { const r = stol.getBoundingClientRect(); w.w = r.width; w.h = r.height; w.p = panel.offsetHeight; stol.style.setProperty('--panel', w.p + 'px'); gl.setPixelRatio(min(devicePixelRatio || 1, 2)); gl.setSize(w.w, w.h, false); brudny = 1; }
  new ResizeObserver(wymiary).observe(stol); wymiary();
  function krok(dt) {
    let zyje = 0; if (macha > 0) { macha -= dt; const f = macha < 1.9; S.prawa.c = f ? -150 + 15 * sin((1.9 - macha) * 11) : -150; S.przechyl.c = 7; if (macha <= 0) { S.prawa.c = [spoczynek(), -95, -165][lapki.prawa]; S.przechyl.c = glowki[glowka][1]; } zyje = 1; }
    for (const s of Object.values(S)) { const n = Math.ceil(dt / .008); for (let i = 0; i < n; i++) { s.v += (s.w * s.w * (s.c - s.x) - 2 * s.z * s.w * s.v) * dt / n; s.x += s.v * dt / n; } if (abs(s.c - s.x) + abs(s.v) > .002) zyje = 1; else { s.x = s.c; s.v = 0; } }
    if (skok > 0) { skok = max(0, skok - dt * 2.6); zyje = 1; }
    if (!chwyt && abs(rozped) > 1) { obrot += rozped * dt; rozped *= exp(-dt * 4); zyje = 1; }
    return zyje;
  }
  function rysuj() {
    const s = S.wstal.x, q = S.siedzi.x; staw.lewa.rotation.x = S.lewa.x * RAD; staw.prawa.rotation.x = S.prawa.x * RAD; staw.nogaL.rotation.x = staw.nogaP.rotation.x = SIAD * q * RAD; staw.glowa.rotation.set(0, S.skret.x * RAD, S.przechyl.x * RAD, 'YZX');
    cale.rotation.x = -PI / 2 * (1 - s); cale.position.set(0, 0, mix(51, -8.7, s)); cale.updateMatrixWorld(true);
    let dol = 1e9; for (const [n, x, y, z] of PODPORY) { const o = staw[n], os = o.parent.position; dol = min(dol, o.localToWorld(pkt.set(x, y - os.y, z - os.z)).y); }
    cale.position.y = .02 - dol + 16 * sin(PI * clamp(s)) ** 2 + 13 * sin(PI * skok) ** 2;
    const h = S.wys.x * H, tnie = s < .01 && h < 24.55; ciecie.constant = tnie ? h + cale.position.y : 1e3; zaslepki.visible = tnie; wzornik.forEach(d => { d.visible = tnie; }); zaslepki.position.y = h + cale.position.y;
    // kamera: królik mieści się między napisem a panelem
    const a = S.widok.x, wol = w.h - w.p, waski = w.w < 760, gora = waski ? w.w * .33 + 62 : wol * .2, pole = max(160, wol - gora - (waski ? 6 : 18)), wys = mix(100, 116, a), szer = waski ? mix(80, 94, a) : 150, mm = max(wys / pole, szer / w.w), d = w.h * mm / (2 * tan(kam.fov * RAD / 2));
    const el = clamp(mix(56, 9, a) + nachyl, 2, 84) * RAD, az = (mix(0, 16, a) + obrot) * RAD; cel.set(0, mix(2, 50, a), 0); kam.position.set(sin(az) * cos(el), sin(el), cos(az) * cos(el)).multiplyScalar(d).add(cel); kam.lookAt(cel); slonce.position.copy(SL).applyAxisAngle(kam.up, az); scena.environmentRotation.y = az; kam.aspect = w.w / w.h; kam.near = max(10, d - 260); kam.far = d + 420; const srodek = gora + pole / 2; kam.setViewOffset(w.w, w.h, 0, w.h / 2 - srodek, w.w, w.h);
    gl.render(scena, kam);
  }
  let ost = 0, widac = true; new IntersectionObserver(l => { widac = l[0].isIntersecting; brudny = 1; }).observe(stol);
  function petla(t) {
    requestAnimationFrame(petla); const minelo = (t - ost) / 1000 || .016, dt = min(.1, minelo); ost = t; if (!widac) return;
    if (pokaz >= 0) { // na początek: druk, wstanie i machnięcie
      czas += min(.4, minelo); if (pokaz === 0) { const n = min(ILE, 1 + czas / 2.7 * ILE); S.wys.x = S.wys.c = n; if (Math.ceil(n) !== +suwak.value) { suwak.value = Math.ceil(n); opisz(); } if (n >= ILE) { pokaz = 1; czas = 0; } } else if (czas > .35) wstan(); brudny = 1;
    }
    if (krok(dt) || brudny) { brudny = 0; rysuj(); }
  }
  $('#loz').textContent = 'Postaw'; stol.classList.add('lezy'); opisz();
  if (spokojnie) { pokaz = -1; ustaw('stoi'); for (const s of Object.values(S)) s.x = s.c; }
  await gl.compileAsync(scena, kam); rysuj(); requestAnimationFrame(petla);
}

// miękkie światło z dużych lamp, bez zdjęcia otoczenia
function lampy(gl) {
  const s = new T.Scene(); s.background = new T.Color(.42, .4, .38); const p = (w, h, i, x, y, z, k = 0xffffff) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  p(9, 6, 4.4, -4, 7, 5, 0xfff6ea); p(4, 9, 2.2, 9, 2, 3, 0xeaf0ff); p(8, 3, 2.6, 0, 5, -8); p(16, 16, .5, 0, -7, 0, 0xffdf9a); const g = new T.PMREMGenerator(gl), t = g.fromScene(s, .035).texture; g.dispose(); return t;
}
// stół drukarki 256 x 256 mm
function plyta() {
  const g = new T.Group(), b = 128, r = 9, k = new T.Shape(); k.moveTo(-b + r, -b); k.lineTo(b - r, -b); k.absarc(b - r, -b + r, r, -PI / 2, 0); k.lineTo(b, b - r); k.absarc(b - r, b - r, r, 0, PI / 2); k.lineTo(-b + r, b); k.absarc(-b + r, b - r, r, PI / 2, PI); k.lineTo(-b, -b + r); k.absarc(-b + r, -b + r, r, PI, PI * 1.5);
  const c = document.createElement('canvas'), n = c.width = c.height = 2048, x = c.getContext('2d'), q = n / 256; x.fillStyle = '#3a3357'; x.fillRect(0, 0, n, n); x.strokeStyle = '#4b4370'; x.lineWidth = 3; x.beginPath(); for (let i = 32; i < 256; i += 32) { x.moveTo(i * q, 0); x.lineTo(i * q, n); x.moveTo(0, i * q); x.lineTo(n, i * q); } x.stroke(); x.fillStyle = '#8d84b8'; x.font = `600 ${8 * q}px "Atkinson Hyperlegible Next",sans-serif`; x.textAlign = 'right'; x.fillText('256 × 256 mm', n - 9 * q, n - 8 * q);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(1 / 256, 1 / 256); t.offset.set(.5, .5); const m = new T.Mesh(new T.ExtrudeGeometry(k, { depth: 3, bevelEnabled: false, curveSegments: 12 }), [new T.MeshStandardMaterial({ map: t, roughness: .86 }), new T.MeshStandardMaterial({ color: 0x241e38, roughness: .8 })]); m.rotation.x = -PI / 2; m.position.y = -3; m.receiveShadow = true; g.add(m); return g;
}
start().catch(e => { console.error(e); stol.classList.add('bez'); plotno.hidden = true; panel.hidden = true; $('.rada').hidden = true; $('#zamiast').hidden = false; });
