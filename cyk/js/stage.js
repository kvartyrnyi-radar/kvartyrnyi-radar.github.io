// Scena: kamera, światło, rozkładanie części i chód mechanizmu.
import * as T from './three.module.min.js';
import { makeMaterials, studio, amb, torch, dim } from './mats.js';
import { buildWatch, P } from './watch.js';
import { TAU, lathe, toGeometry } from './geo.js';

const { PI, min, max, sin, cos, abs, hypot, floor, exp } = Math;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const pipe = new MessageChannel(), breath = () => new Promise(f => { pipe.port1.onmessage = f; pipe.port2.postMessage(0); }); // oddech dla strony między częściami
const LAMP = new T.Vector3(-55, 80, 110);
const near = a => a - TAU * Math.round(a / TAU);
const HANDLE = new T.Vector3(.8, .47, .36).normalize(); // kierunek trzonka igły
const FOV = 24, TAN = Math.tan(FOV * PI / 360);

export async function createStage(canvas, { hi, onStep }) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); // bez karty graficznej lepsza jest zwykła strona
  gl.debug.checkShaderErrors = false; gl.setClearColor(0, 0); gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 5, 900);
  scene.environment = studio(gl);
  const key = new T.DirectionalLight(0xfff4ea, 1.5); key.position.set(-55, 80, 110); key.castShadow = true;
  key.shadow.mapSize.setScalar(hi ? 2048 : 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .06; key.shadow.radius = 5;
  const lit = new T.PointLight(0xffffff, 0, 0, 0); scene.add(key, key.target, lit);
  const bench = new T.Mesh(new T.PlaneGeometry(700, 700), new T.ShadowMaterial({ color: 0x5a0a14, opacity: 0 })); bench.receiveShadow = true; scene.add(bench);

  await breath(); const M = makeMaterials(hi); await breath();
  const probe = new T.Group(), dab = new T.PlaneGeometry(1, 1); for (const m of Object.values(M)) if (m.isMaterial) probe.add(new T.Mesh(dab, m)); // próbki: karta graficzna szykuje shadery, zanim powstaną części
  gl.compile(probe, cam, scene); const it = buildWatch(M, hi); let r, n = 0;
  while (!(r = it.next()).done) { onStep && onStep(++n / 12); await breath(); }
  const parts = r.value, N = parts.length;
  parts.forEach((p, i) => { p.i = i; scene.add(p.obj); p.obj.matrixAutoUpdate = true; p.len = p.ex.length(); p.rnd = (Math.sin(i * 91.7) * 43758.5) % 1; p.hov = 0; p.kp = new T.Vector3(); p.kq = new T.Quaternion(); p.ks = 1; });
  const far = max(...parts.map(p => p.len));
  parts.forEach(p => { p.late = 1 - p.len / far; });
  const over = []; parts.forEach(p => p.spin.children.forEach(c => { if (c.material === M.fog || c.material === M.scratch) over.push(c); }));
  const glows = []; parts.forEach(p => p.spin.children.forEach(c => { if (c.userData.glow) glows.push(c); }));
  const isLid = p => p.home.z < -5.3 && hypot(p.home.x, p.home.y) > 18.9 || /dekla|Dekiel/.test(p.name);
  parts.forEach(p => { p.hold = /mocujący/.test(p.name); p.lid = p.hold || isLid(p); });

  // igła z kroplą oleju
  const needle = new T.Group(); {
    const a = new T.Mesh(toGeometry([[lathe([[0, 0], [.16, .05], [.2, .3], [.1, .55], [.12, 1.6], [.45, 9], [.45, 40], [0, 40]], 28)]]), M.steel);
    a.castShadow = true; needle.add(a); needle.visible = false; needle.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), HANDLE); needle.scale.setScalar(1.15); scene.add(needle);
  }
  const drop = new T.Mesh(new T.SphereGeometry(1, 40, 28), M.oil); drop.visible = false; scene.add(drop);

  const gem = parts.find(p => p.group === 3), tip = new T.Vector3(), cup = new T.Vector3();
  function oiling(t) {
    needle.visible = drop.visible = t > .001; if (!needle.visible) return;
    const a = ease(clamp(t / .4)) - ease(clamp((t - .56) / .34)), w = ease(clamp((t - .36) / .2));
    cup.set(0, 0, .1).applyQuaternion(gem.kq).multiplyScalar(gem.ks).add(gem.kp);
    tip.copy(cup).addScaledVector(HANDLE, .12 + 17 * (1 - a)); needle.position.copy(tip);
    const q = min(1, t * 9); drop.position.copy(tip).addScaledVector(HANDLE, .05).lerp(cup, w); drop.scale.set(mix(.36, .74, w) * q, mix(.36, .74, w) * q, mix(.4, .3, w) * q);
  }

  // ---------- ułożenie części na stole ----------
  const knoll = { w: 1, h: 1 };
  const layQ = { f: new T.Quaternion(), n: new T.Quaternion(), b: new T.Quaternion().setFromEuler(new T.Euler(0, PI, 0)), s: new T.Quaternion().setFromEuler(new T.Euler(-1.27, .0, 0)), x: new T.Quaternion().setFromEuler(new T.Euler(-.85, .35, 0)) };
  const tilt = new T.Quaternion(), box = new T.Box3(), v = new T.Vector3(), m4 = new T.Matrix4();
  function layout(aspect) {
    const items = parts.map(p => { box.copy(p.bb).applyMatrix4(m4.makeRotationFromQuaternion(layQ[p.lay])); const s = box.getSize(new T.Vector3()), c = box.getCenter(new T.Vector3()), big = max(s.x, s.y), k = 2.9 * big ** -.38; return { p, k, w: s.x * k, h: s.y * k, c: c.multiplyScalar(k), z: -box.min.z * k }; });
    items.sort((a, b) => b.h - a.h || a.p.name.localeCompare(b.p.name) || a.p.i - b.p.i);
    const gap = 3, pack = W => { const rows = []; let row = [], x = 0; for (const q of items) { if (row.length && x + q.w > W) { rows.push(row); row = []; x = 0; } row.push(q); x += q.w + gap; } rows.push(row); return { rows, H: rows.reduce((s, r) => s + max(...r.map(q => q.h)) + gap, -gap) }; };
    let best = null; for (let W = 60; W < 420; W += 2) { const b = pack(W), s = min(aspect / W, 1 / b.H), last = b.rows.at(-1).reduce((s, q) => s + q.w + gap, 0) / W, sc = s * (last > .62 ? 1 : .9 + last * .1); if (!best || sc > best.sc) best = { ...b, W, sc }; }
    let y = best.H / 2;
    for (const r of best.rows) {
      const h = max(...r.map(q => q.h)), sum = r.reduce((s, q) => s + q.w, 0), g = r.length > 1 ? min((best.W - sum) / (r.length - 1), gap * 3.2) : 0; let x = -(sum + g * (r.length - 1)) / 2;
      for (const q of r) { q.p.kp.set(x + q.w / 2 - q.c.x, y - h / 2 - q.c.y, q.z); q.p.cell = [x + q.w / 2, y - h / 2, q.w, q.h]; q.p.kq.copy(layQ[q.p.lay]).premultiply(tilt.setFromEuler(new T.Euler(-.05 + .1 * sin(q.p.i * 7.3), .1 * sin(q.p.i * 3.1 + 1), 0))); q.p.ks = q.k; x += q.w + g; }
      y -= h + gap;
    }
    knoll.w = best.W; knoll.h = best.H;
  }

  // ---------- chód ----------
  const time = { shown: 0, on: 1, power: 1, rate: 1, extra: 0, beat: 0, off: 0 };
  const now = () => { const d = new Date(); return (d.getHours() % 12) * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000; };
  time.shown = now();
  const DAY = 43200, ang = {}; let onBeat = null;
  function mechanism(dt, st) {
    const want = st.run ? 1 : 0; time.power += (want - time.power) * (1 - exp(-dt * (want ? 1.6 : 5)));
    if (want) {
      time.extra += dt * (time.rate - 1);
      const t = now() + time.extra; let d = ((t - time.shown) % DAY + DAY) % DAY; if (d > DAY / 2) d -= DAY;
      time.shown = abs(d) < .5 ? t : time.shown + d * (1 - exp(-dt * 3.2));
    }
    const b = time.shown * 5, i = floor(b), f = b - i, s = i + ease(clamp(f / .3)), four = -s / 300 * TAU, d = PI / 180;
    if (i !== time.beat) { time.beat = i; want && time.power > .35 && onBeat && onBeat(i); }
    ang.sec = ang.fourth = four; ang.escape = -four * 10; ang.third = -four * 10 / 75; ang.min = -time.shown / 3600 * TAU; ang.hour = -time.shown / DAY * TAU; ang.mw = -ang.min * 12 / 36; ang.barrel = -ang.min * 12 / 84;
    ang.fork = (i & 1 ? 1 : -1) * 5.5 * d * (2 * ease(clamp(f / .12)) - 1); ang.balance = sin(b * PI) * 4.4 * time.power; ang.hair = 0; ang.regulator = st.reg * .3; ang.ratchet = st.wind || 0; ang.crown = -(st.wind || 0) * 54 / 36;
    M.hair.userData.twist.value = ang.balance;
  }

  // ---------- klatka ----------
  const root = new T.Quaternion(), eu = new T.Euler(), qa = new T.Quaternion(), qs = new T.Quaternion(), pa = new T.Vector3(), o = new T.Vector3(), Z = new T.Vector3(0, 0, 1), ax = new T.Vector3();
  const size = { w: 1, h: 1, a: 1, dpr: 1 }, shot = { x: 0, y: 0, r: 34 }; let onLand = null;
  const api = {
    parts, M, P, knoll, time, size, scene, cam, gl, needle, drop, key,
    gem, set onBeat(f) { onBeat = f; }, set onLand(f) { onLand = f; },
    resize(w, h, dpr, bench) { size.w = w; size.h = h; size.a = w / h; size.dpr = dpr; gl.setPixelRatio(dpr); gl.setSize(w, h, false); cam.aspect = size.a; layout(bench || size.a * 1.2); },
    ready: () => gl.compileAsync(scene, cam),
    // jedna klatka na próbę ze wszystkimi materiałami naraz, żeby później nic nie zacięło; zwraca czas zwykłej klatki w ms
    warm(st) {
      this.frame(0, st); const extra = [needle, drop, bench, ...over, ...glows], was = extra.map(o => [o.visible, o.material && o.material.opacity]), all = []; scene.traverse(o => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; all.push(o); } });
      extra.forEach(o => { o.visible = true; if (o.material) o.material.opacity = .01; }); gl.render(scene, cam); gl.getContext().finish();
      all.forEach(o => { o.frustumCulled = true; }); extra.forEach((o, i) => { o.visible = was[i][0]; if (o.material) o.material.opacity = was[i][1]; });
      const c = gl.getContext(), one = new Uint8Array(4), wait = () => c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, one); wait(); const t = performance.now(); gl.render(scene, cam); wait(); return performance.now() - t;
    },
    view(H, x, y, sx, sy, z = 0) { const d = H / (2 * TAN); shot.x = x; shot.y = y; shot.r = H * max(1, size.a) * .62; cam.position.set(x, y, z + d); cam.near = max(.5, d - 140); cam.far = d + 260; cam.quaternion.identity(); cam.setViewOffset(size.w, size.h, -sx * size.w, sy * size.h, size.w, size.h); cam.updateMatrixWorld(); },
    pick(px, py) { v.set(px / size.w * 2 - 1, 1 - py / size.h * 2, .5).unproject(cam).sub(cam.position); const t = -cam.position.z / v.z, x = cam.position.x + v.x * t, y = cam.position.y + v.y * t; let b = null, m = 2.2; for (const p of parts) { const c = p.cell, d = hypot(max(0, abs(x - c[0]) - c[2] / 2), max(0, abs(y - c[1]) - c[3] / 2)); if (d < m) { m = d; b = p; } } return b; },
    project(x, y, z) { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * size.w, (1 - v.y) / 2 * size.h]; },
    where(p, st, out) { eu.set(st.rx, st.ry, st.rz, 'XYZ'); return out.copy(p.home).addScaledVector(p.ex, ease(clamp(st.e * 1.45 - p.late * .45))).applyQuaternion(qa.setFromEuler(eu)); },
    frame(dt, st) {
      mechanism(dt, st);
      eu.set(st.rx, st.ry, st.rz, 'XYZ'); root.setFromEuler(eu);
      const e1 = st.e * 1.45, k1 = st.k * 1.75;
      for (const p of parts) {
        const e = ease(clamp(e1 - p.late * .45)), k = ease(clamp(k1 - .75 * p.kd));
        pa.copy(p.home).addScaledVector(p.ex, e); pa.z -= st.slide;
        if (p.lid && st.lid) { const l = st.lid * (p.hold ? st.e : 1); pa.x += 84 * l * abs(l); pa.y -= 26 * l * l; pa.z -= 26 * sin(min(1, abs(l) * 1.6) * PI / 2) * (1 - st.e); }
        if (p.lid && st.turn) { ax.set(pa.x, pa.y, 0).applyAxisAngle(Z, st.turn); pa.x = ax.x; pa.y = ax.y; }
        pa.applyQuaternion(root); qa.copy(root); if (p.lid && st.turn) qa.multiply(qs.setFromAxisAngle(Z, st.turn)); qa.multiply(p.quat);
        if (st.fly > 0) {
          const q = clamp(st.fly * 1.7 - .7 * (1 - p.kd)), f = q * q * q; // wpada szybko, hamuje przy samym miejscu
          if (f > 0) { const a = p.i * 2.399; pa.x += cos(a) * 150 * f; pa.y += sin(a) * 105 * f; pa.z += (40 + 70 * p.rnd) * f; qa.premultiply(qs.setFromAxisAngle(ax.set(sin(p.i), cos(p.i * 1.7), sin(p.i * .6)).normalize(), f * 3.4 * (p.rnd + .3))); }
        }
        const h = p.hov += ((p === st.hover ? 1 : 0) - p.hov) * (1 - exp(-dt * 11));
        if (k > 0) {
          const a = sin(k * PI); o.copy(p.kp); if (h > .001) { o.z += 9 * h; }
          if (st.solo && p !== gem) { o.x += (o.x - gem.kp.x) * 2.2 * st.solo; o.y += (o.y - gem.kp.y) * 2.2 * st.solo; }
          pa.lerp(o, k); pa.z += a * (14 + 26 * abs(p.rnd)); const w = a * (.5 + p.rnd) * .9, x = pa.x; pa.x = x * cos(w) - pa.y * sin(w); pa.y = x * sin(w) + pa.y * cos(w);
          qa.slerp(p.kq, k); if (a > .001) qa.premultiply(qs.setFromAxisAngle(ax.set(sin(p.i), cos(p.i * 1.7), sin(p.i * .6)).normalize(), a * 1.5 * p.rnd));
          if (h > .001) qa.premultiply(qs.setFromAxisAngle(ax.set(.45, 1, 0).normalize(), sin(st.t * 1.6) * .5 * h));
          p.obj.scale.setScalar(mix(1, p.ks * (1 + .28 * h), k));
        } else p.obj.scale.setScalar(1);
        const lie = k > .5 ? 1 : 0; if (lie !== p.lie) { p.lie !== undefined && onLand && onLand(p, lie); p.lie = lie; }
        p.obj.position.copy(pa); p.obj.quaternion.copy(qa);
        if (p.run) { const a = ang[p.run] || 0; p.spin.rotation.z = k > 0 ? near(a) * (1 - k) : a; }
      }
      const D = 1 - st.dark;
      scene.environmentIntensity = st.env; torch.value.set(st.tx * size.dpr, (size.h - st.ty) * size.dpr, min(size.w, size.h) * .36 * size.dpr, st.dark); dim.value = mix(.02, .06, max(st.e, st.k)); scene.environmentRotation.x = st.envX || 0; key.intensity = 1.5 * D; amb.value.copy(st.bg).multiplyScalar(mix(0, st.amb, D));
      for (const [m, a] of [[M.fog, st.fog], [M.scratch, st.scratch]]) m.opacity = a * mix(.25, 1, D);
      for (const o of over) o.visible = o.material.opacity > .003; M.glass.uniforms.uL.value = mix(.12, 1, D);
      M.lume.emissiveIntensity = st.dark * 1.15; for (const g of glows) { g.material.opacity = st.dark * .85; g.visible = st.dark > .01; }
      bench.material.opacity = .34 * ease(clamp(st.k * 2 - 1)) * D; bench.visible = bench.material.opacity > .003;
      oiling(st.oil);
      const wide = st.k > .05 || st.e > .05, R = max(9, min(wide ? max(knoll.w, knoll.h) * .62 : 34, shot.r)), c = key.shadow.camera; // cień liczymy tylko dla kadru
      key.target.position.set(R < 34 || st.k > .6 ? shot.x : 0, R < 34 || st.k > .6 ? shot.y : 0, 0); key.position.copy(key.target.position).add(LAMP);
      if (abs(c.right - R) > R * .03) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 330; c.updateProjectionMatrix(); }
      gl.render(scene, cam);
    },
  };
  // kolejność lotu na stół: najpierw środek mechanizmu
  parts.forEach(p => { p.kd = clamp(hypot(p.home.x, p.home.y) / 22 * .55 + abs(p.rnd) * .45); });
  return api;
}
