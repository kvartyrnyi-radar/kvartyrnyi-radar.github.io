// Materiały, faktury i studio świetlne. Wszystko rysowane w kodzie, bez plików graficznych.
import * as T from './three.module.min.js';
import { TAU } from './geo.js';

export const amb = { value: new T.Color(.5, .02, .06) }; // kolor strony odbijający się w metalu
export const torch = { value: new T.Vector4(0, 0, 1, 0) }; // latarka: x, y i promień w pikselach, noc 0..1
export const dim = { value: .03 };                        // ile widać poza latarką

// Ciemne miejsca w odbiciach wypełnia kolor strony, więc metal zawsze pasuje do tła.
const E = 'envmap_physical_pars_fragment';
T.ShaderChunk[E] = T.ShaderChunk[E]
  .replace('vec3 getIBLIrradiance(', `uniform vec3 uAmb;uniform vec4 uTorch;uniform float uDim;
    vec3 room(vec3 c,vec3 d){c+=uAmb*(.35+.65*smoothstep(-.9,.7,d.y))*(1.-smoothstep(0.,1.,max(c.r,max(c.g,c.b))));
    float b=1.-smoothstep(.2,1.,distance(gl_FragCoord.xy,uTorch.xy)/uTorch.z);return c*mix(vec3(1.),uDim+b*vec3(1.,.95,.86),uTorch.w);}
    vec3 getIBLIrradiance(`)
  .replace('return PI * envMapColor.rgb * envMapIntensity', 'return PI * room(envMapColor.rgb, worldNormal) * envMapIntensity')
  .replace('return envMapColor.rgb * envMapIntensity', 'return room(envMapColor.rgb, reflectVec) * envMapIntensity');
const lit = (m, extra) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { uAmb: amb, uTorch: torch, uDim: dim }); extra && extra(s); }; return m; };

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const wrap = (c, srgb, rep = true) => { const t = new T.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
const paint = (n, f) => { // f(x, y) => [r, g, b] 0..1; y rośnie w górę
  const c = canvas(n), g = c.getContext('2d'), d = g.createImageData(n, n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 4) { const v = f(i, n - 1 - j); d.data[k] = v[0] * 255; d.data[k + 1] = v[1] * 255; d.data[k + 2] = v[2] * 255; d.data[k + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
};
const noise = (n, seed = 1) => { let s = seed; return Float32Array.from({ length: n }, () => (s = (s * 16807) % 2147483647) / 2147483647 - .5); };
const nrm = (x, y) => [x * .5 + .5, y * .5 + .5, Math.sqrt(Math.max(0, 1 - x * x - y * y)) * .5 + .5];

// szlif genewski: cztery pasy na kafel
const stripes = () => { const N = 512, a = noise(N, 7), b = noise(N, 99); return paint(N, (x, y) => { const u = (x % 128) / 128, arcs = a[(x * 3 + ((y * y) >> 7)) % N]; return nrm((.5 - u) * .3 + a[x] * .04, arcs * .05 + b[y] * .012); }); };
// perłowanie: zachodzące na siebie krążki (jeden wzór odbijany jak stempel)
const pearl = hi => {
  const N = hi ? 1024 : 512, u = N / 1024, S = 128 * u, R = 86 * u, w = noise(200, 5), X = new Float32Array(N * N), Y = new Float32Array(N * N), dot = [];
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d > R || d < 1) continue; const a = Math.atan2(j, i) * 2 + 1.1, q = (.05 + w[(d / u * 1.1) | 0] * .09) * (d > R - 3 * u ? 2.2 : 1); dot.push(i, j, i / d * q + Math.cos(a) * .035, j / d * q + Math.sin(a) * .035); }
  const D = Float32Array.from(dot);
  for (let r = 0; r < N / S; r++) for (let c = 0; c < N / S; c++) { const cx = c * S + (r & 1 ? S / 2 : 0) + N, cy = r * S + N; for (let n = 0; n < D.length; n += 4) { const k = (cy + D[n + 1]) % N * N + (cx + D[n]) % N; X[k] = D[n + 2]; Y[k] = D[n + 3]; } }
  return paint(N, (x, y) => nrm(X[y * N + x], Y[y * N + x]));
};
// szczotkowanie wzdłuż osi x
const brushed = () => { const N = 512, a = noise(N, 3), b = noise(N, 11); return paint(N, (x, y) => nrm(b[(x + y * 7) % N] * .01, a[y] * .13 + a[(y * 5 + (x >> 6)) % N] * .05)); };
// kierunek szlifu słonecznego
const sun = () => { const N = 256; return paint(N, (x, y) => { const X = x / (N - 1) * 2 - 1, Y = y / (N - 1) * 2 - 1, r = Math.hypot(X, Y) || 1; return [-Y / r * .5 + .5, X / r * .5 + .5, 1]; }); };

export function makeMaterials(hi) {
  const tx = { stripes: wrap(stripes()), pearl: wrap(pearl(hi)), brushed: wrap(brushed()), sun: wrap(sun(), false, false) };
  const std = (color, roughness, o = {}) => lit(new T.MeshStandardMaterial({ color, roughness, metalness: 1, ...o }));
  const phy = (color, roughness, o = {}) => lit(new T.MeshPhysicalMaterial({ color, roughness, metalness: 1, ...o }));
  const nm = (t, s) => ({ normalMap: t, normalScale: new T.Vector2(s, s) });
  const sunny = (color, r, a = .8) => phy(color, r, { anisotropy: a, anisotropyMap: tx.sun });
  const M = {
    steel: std('#d9dce1', .13), steelSoft: std('#c9ccd2', .3), steelSun: sunny('#d6d9df', .26),
    ring: hi ? phy('#d3d6dc', .28, { anisotropy: .75 }) : std('#d3d6dc', .32),
    brushed: std('#cdd0d6', .3, nm(tx.brushed, 1)),
    stripes: std('#c9c6c1', .31, nm(tx.stripes, 1)), pearl: std('#c3c4c9', .33, nm(tx.pearl, .85)),
    gold: std('#e8ad52', .2), goldSun: sunny('#e6ab50', .28), goldDark: std('#c98d3a', .3),
    blue: std('#3558e6', .15),
    ruby: phy('#d8002c', .05, { metalness: 0, clearcoat: 1, clearcoatRoughness: .03, ior: 1.76, emissive: '#7a0014', emissiveIntensity: .8 }),
    rubber: std('#17171a', .62, { metalness: 0 }),
    lume: std('#edf2da', .55, { metalness: 0, emissive: '#6dff9a', emissiveIntensity: 0 }),
    glass: new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { uL: { value: 1 } },
      vertexShader: 'varying vec3 vN,vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `varying vec3 vN,vP;uniform float uL;float lamp(vec3 r,vec3 d,float a,float b){return smoothstep(a,b,dot(r,normalize(d)));}
        void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vP),r=reflect(-v,n);float f=pow(1.-max(dot(n,v),0.),3.5);
        float s=lamp(r,vec3(-.55,.85,.8),.86,.995)*.08+lamp(r,vec3(1.,.2,.55),.9,.995)*.13+lamp(r,vec3(.1,-.75,.7),.93,.995)*.07;
        gl_FragColor=vec4(vec3(.94,.97,1.)*(s+f*.4)*uL,1.);}`,
    }),
    rim: std('#5d8ea8', .12, { metalness: 0, transparent: true, opacity: .62 }),
    oil: phy('#1c4fd6', .02, { metalness: 0, clearcoat: 1, ior: 1.5, transparent: true, opacity: .86, emissive: '#0a1f8a', emissiveIntensity: .5 }),
  };
  M.fog = new T.MeshBasicMaterial({ map: fogTexture(hi ? 1024 : 512), transparent: true, depthWrite: false, opacity: 0 });
  M.scratch = new T.MeshBasicMaterial({ map: scratchTexture(hi ? 1024 : 512), transparent: true, depthWrite: false, opacity: 0 });
  M.hair = lit(new T.MeshStandardMaterial({ color: '#3350d8', roughness: .2, metalness: 1, side: T.DoubleSide }), s => {
    s.uniforms.uTwist = M.hair.userData.twist;
    s.vertexShader = 'attribute float aS;uniform float uTwist;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat ta=uTwist*(1.-aS),tc=cos(ta),ts=sin(ta);objectNormal.xy=mat2(tc,ts,-ts,tc)*objectNormal.xy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xy=mat2(tc,ts,-ts,tc)*transformed.xy*(1.-uTwist*.055*sin(aS*3.14159));');
  });
  M.hair.userData.twist = { value: 0 }; M.hair.customProgramCacheKey = () => 'wlos';
  return M;
}

// --- objawy ---
const rnd = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function fogTexture(N) { // para od środka: mleczna warstwa i krople
  const c = canvas(N), g = c.getContext('2d'), r = rnd(41);
  const w = g.createRadialGradient(N / 2, N * .56, N * .05, N / 2, N / 2, N * .5); w.addColorStop(0, 'rgba(236,240,244,.5)'); w.addColorStop(.6, 'rgba(236,240,244,.74)'); w.addColorStop(1, 'rgba(240,244,248,.93)'); g.fillStyle = w; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 1500; i++) { const x = r() * N, y = r() * N, q = (.0015 + r() ** 4 * .012) * N; g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${.35 + r() * .5})`; g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(x - q * .3, y - q * .35, q * .28, 0, TAU); g.fill(); }
  for (let i = 0; i < 9; i++) { let x = N * (.2 + r() * .6), y = N * (.2 + r() * .3); const l = N * (.12 + r() * .3); g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = N * (.006 + r() * .006); g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - .5) * N * .012; y += l / 8; g.lineTo(x, y); } g.stroke(); }
  return wrap(c, true, false);
}
function scratchTexture(N) { // rysy: dużo włoskowych i kilka głębokich
  const c = canvas(N), g = c.getContext('2d'), r = rnd(977); g.lineCap = 'round';
  const line = (l, w, a) => { const x = r() * N, y = r() * N, t = -.6 + (r() - .5) * 2.2, k = (r() - .5) * .5; g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = w * N / 1024; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(t + k) * l * N / 2, y + Math.sin(t + k) * l * N / 2, x + Math.cos(t) * l * N, y + Math.sin(t) * l * N); g.stroke(); };
  for (let i = 0; i < 260; i++) line(.03 + r() * .16, .7 + r() * .7, .16 + r() * .3); for (let i = 0; i < 16; i++) line(.1 + r() * .34, 1.6 + r() * 2.4, .6 + r() * .35);
  return wrap(c, true, false);
}

// --- tarcza ---
const F = (w, s, px) => `${w} ${px}px Anybody`;
function spaced(g, t, x, y, gap) { const w = [...t].map(c => g.measureText(c).width), sum = w.reduce((a, b) => a + b, 0) + gap * (t.length - 1); let p = x - sum / 2; [...t].forEach((c, i) => { g.fillText(c, p, y); p += w[i] + gap; }); }
export const DIAL_R = 18.4;
export function dialTexture(N) {
  const c = canvas(N), g = c.getContext('2d'), k = N / 2 / DIAL_R;
  g.fillStyle = '#f0a88f'; g.fillRect(0, 0, N, N); g.translate(N / 2, N / 2);
  g.fillStyle = '#e59a81'; g.beginPath(); g.arc(0, 8.6 * k, 5.05 * k, 0, TAU); g.fill();
  g.strokeStyle = g.fillStyle = '#1b2260'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < 300; i++) { // krok sekundnika: 5 na sekundę
    const a = i / 300 * TAU, m = i % 5 === 0; g.lineWidth = (m ? .15 : .055) * k; g.beginPath();
    g.moveTo(Math.sin(a) * 17.25 * k, -Math.cos(a) * 17.25 * k); const r = m ? 16.35 : 16.8; g.lineTo(Math.sin(a) * r * k, -Math.cos(a) * r * k); g.stroke();
  }
  g.lineWidth = .06 * k; g.beginPath(); g.arc(0, 0, 17.25 * k, 0, TAU); g.stroke();
  for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, m = i % 15 === 0, r = m ? 3.5 : i % 5 ? 4.35 : 3.95; g.lineWidth = (i % 5 ? .06 : .13) * k; g.beginPath(); g.moveTo(Math.sin(a) * 4.7 * k, 8.6 * k - Math.cos(a) * 4.7 * k); g.lineTo(Math.sin(a) * r * k, 8.6 * k - Math.cos(a) * r * k); g.stroke(); }
  g.font = F(850, 0, 3.3 * k); g.save(); g.scale(1.5, 1); spaced(g, 'CYK', 0, -6.1 * k, .14 * k); g.restore();
  g.font = F(600, 0, .92 * k); g.save(); g.scale(1.25, 1); spaced(g, '17 KAMIENI', 0, -4.5 * k, .16 * k); g.restore();
  return wrap(c, true, false);
}
// poświata luminy: rozmyte kształty indeksów albo wskazówki
export function glowTexture(N, draw) {
  const c = canvas(N), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N);
  g.translate(N / 2, N / 2); g.fillStyle = '#59e88a'; g.shadowColor = '#3fdc7c';
  for (const b of [N * .05, N * .02, N * .008]) { g.shadowBlur = b; draw(g, N); }
  return wrap(c, true, false);
}
export function labelTexture(w, h, draw) { const c = canvas(w, h), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; draw(g, spaced); return wrap(c, false, false); }

// --- studio: miękkie panele światła jak przy fotografowaniu zegarków ---
export function studio(renderer) {
  const s = new T.Scene(); s.background = new T.Color(.03, .03, .034);
  const panel = (w, h, i, x, y, z, tint = 0xffffff) => {
    const c = canvas(64), g = c.getContext('2d'), d = g.createImageData(64, 64);
    for (let j = 0, k = 0; j < 64; j++) for (let q = 0; q < 64; q++, k += 4) { const u = Math.min(q, 63 - q) / 14, v = Math.min(j, 63 - j) / 14, a = Math.min(1, u) * Math.min(1, v); d.data[k] = d.data[k + 1] = d.data[k + 2] = 255 * a; d.data[k + 3] = 255; }
    g.putImageData(d, 0, 0);
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: new T.Color(tint).multiplyScalar(i), blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel(11, 6, 5.2, -3, 7.5, 5);          // główny, z góry
  panel(1.6, 10, 9, 8, 2, 2.5);           // wąski pas z prawej
  panel(1.2, 8, 6, -8.5, 0, 1.5);         // cienki z lewej
  panel(9, 2.4, 1.6, 0, -7.5, 4);         // odbicie od stołu
  panel(12, 8, 1.25, 1, 2.6, 9);          // zza obiektywu
  panel(9, 3.4, 4, 1, 5, -7, 0xfff1e6);   // kontra
  const p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .012, .1, 60).texture; p.dispose(); return t;
}
