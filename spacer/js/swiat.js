// Wczytuje parter.bin i buduje scenę. Układ three.js: x w prawo, y w górę, z do widza (głębokość budynku = -z).
import * as T from './three.module.min.js';

export const v3 = (x, y, z = 0) => new T.Vector3(x, z, -y);                       // z układu planu do układu three.js
export const U = {
  uM: { value: 5 }, uEksp: { value: 1 }, uCiecie: { value: 1.3 }, uGora: { value: 0 }, uWybor: { value: 0 }, uCzas: { value: 0 }, uLinia: { value: 0 }, uPuls: { value: 1 },
  uDwor: { value: .4 }, uDzien: { value: 0 }, uLot: { value: 0 }, uTlo: { value: new T.Color() }, uPie: { value: new T.Vector4(0, 0, 0, 1) }, uOdbM: { value: new T.Matrix4() }, tOdb: { value: null }, uOdb: { value: 1 },
  tPod: { value: null }, tMur: { value: null }, tTer: { value: null }, tLas: { value: null }, tNap: { value: null }, uKol: { value: [] }, uPok: { value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)) }, uPokKol: { value: Array.from({ length: 8 }, () => new T.Color(1, 1, 1)) }, uPokSila: { value: 0 }, uPrzyg: { value: .6 },
};
const WSP = `
uniform float uM,uEksp,uCiecie,uGora,uWybor,uCzas,uDwor,uDzien,uLot,uLinia,uPuls,uOdb; uniform vec3 uTlo; uniform vec4 uPie;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float szum(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 ton(vec3 c){c*=uEksp*vec3(.985,1.,1.035);float x=min(c.r,min(c.g,c.b));float o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p>.74){float n=1.-.0676/(p+.26-.74);c*=n/p;c=mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}
 c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
#ifdef PIKSEL
 c+=(szum(gl_FragCoord.xy)-.5)*.007;
#endif
 return c;}
vec3 oto(vec3 r){vec3 c=mix(vec3(.42,.42,.41),vec3(.8,.82,.84),smoothstep(-.35,.12,r.y));return c+smoothstep(.1,.02,abs(fract(r.x*1.3+.2)-.5))*smoothstep(.45,.8,r.y)*1.8;}
vec3 dal(vec3 c,vec3 p){return mix(c,uTlo,smoothstep(mix(40.,30.,uDzien),mix(68.,74.,uDzien),distance(p.xz,vec2(14.,-15.))));}
uniform vec4 uPok[8];uniform float uPokSila,uPrzyg;
vec3 przyg(vec3 c,vec3 p){if(uPokSila<.004)return c;float s=0.;for(int i=0;i<8;i++){vec4 r=uPok[i];if(r.z>r.x&&p.x>r.x-.13&&p.x<r.z+.13&&-p.z>r.y-.13&&-p.z<r.w+.13)s=1.;}return mix(c,mix(vec3(dot(c,vec3(.25,.6,.15))),c,.45)*vec3(.30,.35,.39),uPokSila*uPrzyg*(1.-s));}
vec3 szary(vec3 l){return mix(vec3(dot(l,vec3(.25,.6,.15))),l,.3);}`;
const mat = (vs, fs, o = {}) => new T.ShaderMaterial({ uniforms: U, vertexShader: WSP + vs, fragmentShader: '#define PIKSEL\n' + WSP + fs, ...o });

// ---------- wczytywanie ----------
export async function pobierz(url, postep) {
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const cz = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; cz.push(value); postep?.(value.length); }
  return new Blob(cz);
}
export async function wczytajModel(postep) {
  const b = await pobierz('dane/parter.bin', postep), buf = await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(buf).getUint32(0, true), d = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), u8 = new Uint8Array(buf, 4 + n);
  return { d, atr: (o, szer = 4) => {                                              // odwraca zapis różnicowy; dopełnia do 4 składowych
    const K = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array }[o.b], w = o.k === 1 ? 1 : szer, A = new K(o.n * w); let p = o.o;
    for (let c = 0; c < o.k; c++) { let v = 0; for (let i = 0; i < o.n; i++) { let z = u8[p + i]; if (o.b > 1) z |= u8[p + o.n + i] << 8; if (o.b > 2) z |= u8[p + 2 * o.n + i] << 16 | u8[p + 3 * o.n + i] << 24; v = v + ((z >>> 1) ^ -(z & 1)) | 0; A[i * w + c] = v; } p += o.b * o.n; }
    return A; } };
}
function geo(m, s, dod) {
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.atr(s.p), 4, true)); g.setIndex(new T.BufferAttribute(m.atr(s.i), 1));
  for (const [k, n] of Object.entries(dod)) { const a = m.atr(s[k]); g.setAttribute(n, new T.BufferAttribute(k === 'n' ? new Int8Array(a.buffer) : a, s[k].k === 1 ? 1 : 4, k !== 'z' && k !== 'd' && !(k === 'c' && s[k].k === 1))); }
  return g;
}
const siatka = (g, mt, s, kol = 0) => { const o = new T.Mesh(g, mt); if (s) { o.scale.fromArray(s.roz); o.position.fromArray(s.min); } o.updateMatrixWorld(); o.matrixAutoUpdate = false; o.frustumCulled = false; o.renderOrder = kol; return o; };

// ---------- tekstury rysowane w przeglądarce ----------
function lastryko() {
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let z = 11; const R = () => (z = (z * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#d5d3ce'; x.fillRect(0, 0, N, N); const KOL = [['#eeece7', .3], ['#bdb8b0', .5], ['#a45a4c', .64], ['#c98f83', .77], ['#8f8a84', .87], ['#dcc8ae', .95], ['#5f5b58', 1]];
  for (let i = 0; i < 2600; i++) {
    const r = 2.2 + 13 * R() ** 2.6, px = R() * N, py = R() * N, q = R(), n = 5 + (R() * 3 | 0), a0 = R() * 6.3, sp = .55 + R() * .45, P = []; x.fillStyle = KOL.find(k => q <= k[1])[0]; x.globalAlpha = .75 + R() * .25;
    for (let j = 0; j < n; j++) { const a = j / n * 6.283 + R() * .7, l = r * (.65 + R() * .45); P.push([Math.cos(a) * l * sp, Math.sin(a) * l]); }
    for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (px + dx < -20 || px + dx > N + 20 || py + dy < -20 || py + dy > N + 20) continue; x.setTransform(Math.cos(a0), Math.sin(a0), -Math.sin(a0), Math.cos(a0), px + dx, py + dy); x.beginPath(); P.forEach((p, j) => x[j ? 'lineTo' : 'moveTo'](...p)); x.fill(); }
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- budowa sceny ----------
export function zbuduj(m, obr) {
  const d = m.d, S = new T.Scene(), S3 = d.siatki, [W, D, H] = d.wym; U.uM.value = d.M; U.uKol.value = [new T.Color(1, 1, 1), ...Object.values(d.kolory).map(k => new T.Color(k))];
  for (const [k, u] of [['podloga', 'tPod'], ['mury', 'tMur'], ['teren', 'tTer']]) { const t = new T.Texture(obr[k]); t.colorSpace = T.NoColorSpace; t.generateMipmaps = k !== 'mury'; t.minFilter = k === 'mury' ? T.LinearFilter : T.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; U[u].value = t; }
  U.tLas.value = lastryko(); const wsz = { W, D, H, d, scena: S };

  // sprzęty: jedna siatka, światło w wierzchołkach
  const VS = `attribute vec4 aN,aK,aC,aS;varying vec3 vP,vN,vK,vS,vC;varying float vZ;
void main(){vec4 w=modelMatrix*vec4(position,1.);vN=aN.xyz;vK=lin(aK.rgb);vS=aS.rgb*aS.rgb*uM;vC=vec3(floor(aC.x*255.+.5),aC.y,aC.z);vZ=floor(aC.w*255.+.5);
#ifdef PIETRA
 float a=vZ<1.5?uPie.x:vZ<2.5?uPie.y:uPie.z;w.y+=a;
#endif
 vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const FS = `varying vec3 vP,vN,vK,vS,vC;varying float vZ;
void main(){
#ifdef PIETRA
 if(szum(gl_FragCoord.xy)>uPie.w)discard;
#else
 if((vC.x>.5&&vC.x<1.5&&vP.y>uCiecie)||(vC.x>1.5&&uGora<.5))discard;
#endif
 vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float nv=abs(dot(N,V)),jas=clamp(dot(vS,vec3(.33)),0.,1.);vec3 r=reflect(-V,N),a=vK;
 if(vZ>.5&&uWybor>.5){if(abs(vZ-uWybor)>.5)a=mix(a,vec3(dot(a,vec3(.3,.5,.2)))+.12,.72);else a*=1.12;}
 float gl=vC.y,met=smoothstep(.52,.6,gl),F=.04+.7*pow(1.-nv,5.);vec3 c=a*vS*(1.-met*.8);
#ifdef PIETRA
 c*=uDwor*1.15;c+=oto(r)*F*gl*uDwor;gl_FragColor=vec4(dal(ton(c),vP),1.);return;
#endif
 c+=oto(r)*mix(vec3(F*gl),a*(.35+.5*gl),met)*(.25+.75*jas);c=mix(c,a*1.35,vC.z);gl_FragColor=vec4(ton(przyg(c,vP)),1.);}`;
  const A = { n: 'aN', k: 'aK', c: 'aC', s: 'aS' }; S.add(wsz.sprzety = siatka(geo(m, S3.sprzety, A), mat(VS, FS), S3.sprzety)); S.add(wsz.pietra = siatka(geo(m, S3.pietra, A), mat(VS, FS, { defines: { PIETRA: 1 } }), S3.pietra));

  // mury i stropy z mapą światła
  S.add(wsz.mury = siatka(geo(m, S3.mury, { n: 'aN', u: 'aU', c: 'aB' }), mat(`attribute vec4 aN,aU;attribute float aB;varying vec3 vP,vN;varying vec2 vU;varying float vB;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=aN.xyz;vU=aU.xy;vB=aB;gl_Position=projectionMatrix*viewMatrix*w;}`,
    `uniform sampler2D tMur;varying vec3 vP,vN;varying vec2 vU;varying float vB;void main(){if(vP.y>uCiecie)discard;vec3 l=texture2D(tMur,vU).rgb;l*=l*uM;vec3 a=vB>.5?vec3(.5,.495,.48)*(.93+.07*szum(floor(vP.xz*2.+vP.y*3.))):vec3(.86,.865,.86);bool dw=(vP.x<.01||vP.x>27.99||vP.z>-.01||vP.z<-39.99);gl_FragColor=vec4(ton(przyg(a*l*(dw?uDwor:1.),vP)),1.);}`), S3.mury));
  // przekroje murów na wysokości cięcia
  { const p = [], q = [], ix = []; for (const [a, b, r] of d.czapki) for (const [x0, y0, x1, y1] of r) { const n = p.length / 3; p.push(x0, 0, -y0, x1, 0, -y0, x1, 0, -y1, x0, 0, -y1); for (let i = 0; i < 4; i++) q.push(a, b); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aZ', new T.Float32BufferAttribute(q, 2)); g.setIndex(ix);
    S.add(wsz.czapki = siatka(g, mat(`attribute vec2 aZ;void main(){gl_Position=uCiecie>=aZ.x&&uCiecie<aZ.y?projectionMatrix*viewMatrix*vec4(position.x,uCiecie,position.z,1.):vec4(2.,2.,2.,1.);}`, `void main(){gl_FragColor=vec4(.118,.145,.165,1.);}`))); }
  // lampy
  S.add(wsz.lampy = siatka(geo(m, S3.lampy, {}), mat(`varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, `void main(){gl_FragColor=vec4(1.,.995,.975,1.);}`), S3.lampy));

  // podłoga: baza z lastryko i pokoje z innym wykończeniem; światło i odbicia z rzutu na plan
  { const R = [[0, 0, W, D, 0]], INNE = { pobrania: 1, rtg: 1, tk: 1, usg: 1, gabinet: 1, opisownia: 1, zaplecze: 1, toalety: 2, techniczne: 3, k2: 3, lokal1: 3 }; for (const [k, t] of Object.entries(INNE)) for (const r of d.pokoje[k].r) R.push([...r, t]);
    const p = [], q = [], ix = []; R.forEach(([x0, y0, x1, y1, t], i) => { const n = i * 4; p.push(x0, 0, -y0, x1, 0, -y0, x1, 0, -y1, x0, 0, -y1); q.push(t, t, t, t); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new T.Float32BufferAttribute(q, 1)); g.setIndex(ix);
    const POD = `uniform sampler2D tPod,tOdb,tLas;varying vec4 vO;uniform vec3 uPokKol[8];
vec3 swiatlo(vec3 p){vec3 l=texture2D(tPod,vec2(p.x/${W}.,-p.z/${D}.)).rgb;return l*l*uM;}
vec3 lustro(float ro,float od){vec2 q=vO.xy/vO.w;float lo=ro+min(od*.12,1.6);vec3 s=vec3(0.);s+=textureLod(tOdb,q,lo).rgb*.4;vec2 e=vec2(.0016,.0028)*exp2(lo-1.);s+=(textureLod(tOdb,q+e,lo).rgb+textureLod(tOdb,q-e,lo).rgb+textureLod(tOdb,q+vec2(-e.x,e.y),lo).rgb+textureLod(tOdb,q+vec2(e.x,-e.y),lo).rgb)*.15;return lin(s)*1.15;}
vec4 pokoj(vec3 p){vec4 s=vec4(0.);for(int i=0;i<8;i++){vec4 r=uPok[i];if(r.z>r.x&&p.x>r.x&&p.x<r.z&&-p.z>r.y&&-p.z<r.w)s=vec4(uPokKol[i],uPokSila);}return s;}`;
    const PV = `uniform mat4 uOdbM;varying vec4 vO;varying vec3 vP;`;
    S.add(wsz.podloga = siatka(g, mat(PV + `attribute float aT;varying float vT;void main(){vP=position;vT=aT;vO=uOdbM*vec4(vP,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z-=step(.5,aT)*2e-5*gl_Position.w;}`,
      POD + `varying vec3 vP;varying float vT;
void main(){vec3 l=swiatlo(vP),V=cameraPosition-vP;float od=length(V),cs=V.y/od,k=1.,ro=1.6;vec3 a;vec2 p=vP.xz;
 if(vT<.5){a=texture2D(tLas,p/1.2).rgb;vec2 g=abs(fract(p/1.2+.5)-.5)*1.2,w=fwidth(p)*.75;a*=1.-.3*max(smoothstep(.004+w.x,.0,g.x),smoothstep(.004+w.y,.0,g.y))*smoothstep(.03,.0,max(w.x,w.y)*.5);}
 else if(vT<1.5){a=vec3(.52,.565,.575)*(.97+.03*szum(floor(p*160.)));k=.7;ro=2.4;}
 else if(vT<2.5){vec2 g=abs(fract(p/.3+.5)-.5)*.3,w=fwidth(p)*.8;a=vec3(.6,.63,.645)*(.96+.05*szum(floor(p/.3+.5)));a*=1.-.35*max(smoothstep(.003+w.x,.0,g.x),smoothstep(.003+w.y,.0,g.y))*smoothstep(.06,.0,max(w.x,w.y));k=.8;}
 else{a=vec3(.46,.455,.44)*(.95+.05*szum(floor(p*1.4)));k=.2;ro=3.;}
 float F=(.03+.55*pow(1.-cs,4.))*k*uOdb;vec3 c=a*l*(1.-F);if(F>.004)c+=lustro(ro,od)*F;vec4 pk=pokoj(vP);c=mix(c,pk.rgb*(.35+.55*min(l.g,1.)),pk.a*.55);gl_FragColor=vec4(ton(przyg(c,vP)),1.);}`), 0, 1));
    // linie: droga od wejścia w metrach, numer działu
    S.add(wsz.linie = siatka(geo(m, S3.linie, { d: 'aD', z: 'aZ' }), mat(PV + `attribute float aD,aZ;varying float vD,vZ;uniform vec3 uKol[8];varying vec3 vK;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vP.y=.003;vD=aD/500.;vZ=aZ;vK=uKol[int(aZ+.5)];vO=uOdbM*vec4(vP,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);gl_Position.z-=1.2e-4*gl_Position.w;}`,
      POD + `uniform sampler2D tTer;varying vec3 vP,vK;varying float vD,vZ;void main(){if(vD>uLinia)discard;bool dw=vP.z>0.;vec3 l=dw?vec3(2.9*uDwor):swiatlo(vP),V=cameraPosition-vP;float od=length(V),cs=V.y/od,w=uWybor<.5||abs(vZ-uWybor)<.5?1.:0.;
 vec3 a=mix(mix(vec3(.62,.61,.59),vK,.22),vK,w);if(uWybor>.5&&w>.5&&uPuls>.5){float f=fract((vD-uCzas*3.2)/7.);a=mix(a*1.06,mix(a,vec3(1.),.42),smoothstep(.78,.97,f)*smoothstep(1.,.985,f));}
 float F=dw?0.:(.03+.5*pow(1.-cs,4.))*uOdb;vec3 c=a*l*(1.-F);if(F>.004)c+=lustro(1.6,od)*F;gl_FragColor=vec4(ton(w>.5&&uWybor>.5?c:przyg(c,vP)),1.);}`), S3.linie, 2)); }

  // teren i sąsiednie domy
  { const t = d.ter, g = new T.PlaneGeometry(t, t).rotateX(-Math.PI / 2).translate(W / 2, -.012, -(D / 2 - 6)); S.add(wsz.teren = siatka(g, mat(`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      `uniform sampler2D tTer;varying vec3 vP;void main(){vec2 q=vec2((vP.x-(${(W / 2 - t / 2).toFixed(1)}))/${t}.,(-vP.z-(${(D / 2 - 6 - t / 2).toFixed(1)}))/${t}.);vec3 l=texture2D(tTer,q).rgb;l*=l*uM;vec2 p=vP.xz,g=abs(fract(p/.8+.5)-.5)*.8,w=fwidth(p);float f=max(smoothstep(.008+w.x,.0,g.x),smoothstep(.008+w.y,.0,g.y))*smoothstep(.09,.0,max(w.x,w.y));vec3 a=mix(vec3(.20,.245,.285),vec3(.47,.475,.47),uDzien)*(1.-.22*f)*(.97+.05*szum(floor(p/.8+.5)));gl_FragColor=vec4(dal(ton(a*(szary(l)*uDwor+uDzien*.18)),vP),1.);}`)));
    S.add(wsz.okolica = siatka(geo(m, S3.okolica, { n: 'aN', s: 'aS' }), mat(`attribute vec4 aN,aS;varying vec3 vP,vS;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vS=aS.rgb*aS.rgb*uM;gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 vP,vS;void main(){gl_FragColor=vec4(dal(ton(mix(vec3(.125,.158,.187),vec3(.76,.765,.755),uDzien)*(vS*uDwor+uDzien*vec3(.15,.16,.175))),vP),1.);}`), S3.okolica));
    const LAS = d.drzewa.map((p, i) => [...p, i]), przy = p => p[0] > -14 && p[0] < 42 && p[1] > -20 && p[1] < 56, pn = new T.CylinderGeometry(.09, .12, 2.2, 7), I = (g, a, o, L = LAS) => { const x = new T.InstancedMesh(g, mat(`varying vec3 vP,vN;void main(){vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`, `varying vec3 vP,vN;void main(){if(uLot>0.&&szum(gl_FragCoord.xy)>mix(1.,smoothstep(7.,18.,distance(vP,cameraPosition)),uLot))discard;vec3 N=normalize(vN);float s=max(dot(N,normalize(vec3(-.45,.5,.76))),0.);gl_FragColor=vec4(dal(ton(${a}*(.75+.5*N.y*.5+1.9*s)*uDwor),vP),1.);}`), L.length); L.forEach((p, i) => o(x, p, i)); x.frustumCulled = false; S.add(x); return x; }, M = new T.Matrix4(), korona = (g, L) => I(g, 'mix(vec3(.19,.245,.255),vec3(.40,.50,.36),uDzien)', (x, p, i) => { const r = 1.5 + (p[2] * 7 % 5) * .17; x.setMatrixAt(i, M.makeScale(r, r * 1.12, r).setPosition(p[0], 3.4 + r * .4, -p[1])); }, L);
    wsz.drzewa = [korona(new T.IcosahedronGeometry(1, 5), LAS.filter(przy)), korona(new T.IcosahedronGeometry(1, 2), LAS.filter(p => !przy(p))), I(pn, 'mix(vec3(.14,.17,.19),vec3(.42,.39,.36),uDzien)', (x, p, i) => x.setMatrixAt(i, M.makeTranslation(p[0], 1.1, -p[1])))]; }

  // szyby
  { const TYP = { szklo: 0, kropki: 1, mleko: 2, olow: 3, porecz: 4, gora: 5 }, p = [], n = [], u = [], ix = []; for (const s of d.szyby) { const t = TYP[s[s.length - 1]], [x0, y0, x1, y1] = s, l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, k = p.length / 3, [a, b, c, e] = t === 4 ? s.slice(4, 8) : [s[4], s[5], s[4], s[5]]; p.push(x0, a, -y0, x1, c, -y1, x1, e, -y1, x0, b, -y0); for (let i = 0; i < 4; i++) n.push(nx, 0, -ny); u.push(0, a, t, l, c, t, l, e, t, 0, b, t); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aN', new T.Float32BufferAttribute(n, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(u, 3)); g.setIndex(ix);
    S.add(wsz.szyby = siatka(g, mat(`attribute vec3 aN,aU;varying vec3 vP,vN,vU;void main(){vP=position;vN=aN;vU=aU;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      `varying vec3 vP,vN,vU;void main(){float t=floor(vU.z+.5);if((t<3.5&&vP.y>uCiecie)||(t>4.5&&uGora<.5))discard;vec3 V=normalize(cameraPosition-vP),N=normalize(vN);float cs=abs(dot(N,V)),F=.04+.96*pow(1.-cs,5.);vec3 r=reflect(-V,N),c=oto(r);float a=.05+F*.6;
 if(t>.5&&t<1.5){float d=0.;for(int i=0;i<2;i++){float h=i==0?1.02:1.52;vec2 q=vec2(vU.x/.075,(vU.y-h)/.075);if(q.y>0.&&q.y<2.){vec2 e=fract(q)-.5;float w=fwidth(q.x)+fwidth(q.y);d=max(d,smoothstep(.27+w*.6,.27-w*.6,length(e))*smoothstep(1.6,.5,w)+.22*smoothstep(.5,1.6,w));}}a=max(a,d*.9);c=mix(c,vec3(.93),d);}
 if(t>1.5&&t<2.5){a=.93;c=vec3(.86,.89,.92)*(uGora>.5?1.:.8);} if(t>2.5&&t<3.5){a=max(a,.22);c=mix(c,vec3(.75,.8,.62),.5);} gl_FragColor=vec4(ton(c),a);}`, { transparent: true, depthWrite: false, side: T.DoubleSide }), 0, 5)); }
  return wsz;
}

// napisy na ścianach i chorągiewkach: jedno płótno na wszystkie
export function napisy(d, S, dod = []) {
  const PX = 230, L = d.napisy.concat(dod), c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), p = [], u = [], f = [], ix = []; let cx = 4, cy = 4, rz = 0; x.textBaseline = 'alphabetic';
  for (const [t, X, Y, Z, kat, wys, kol, , fl] of L) {
    const px = Math.max(26, Math.min(170, wys * PX * 1.4)), sk = wys * 1.38 / px; x.font = `700 ${px}px "Atkinson Hyperlegible Next",sans-serif`; const w = Math.ceil(x.measureText(t).width) + 8, h = Math.ceil(px * 1.3); if (cx + w > 2044) { cx = 4; cy += rz + 4; rz = 0; } x.fillStyle = kol; x.fillText(t, cx + 4, cy + px); rz = Math.max(rz, h);
    const a = kat * Math.PI / 180, rx = -Math.sin(a), ry = Math.cos(a), sw = w * sk / 2, k = p.length / 3, zd = Z - (h - px) * sk, zg = zd + h * sk, leg = kat === -1; for (const [s, z] of [[-1, zd], [1, zd], [1, zg], [-1, zg]]) leg ? p.push(X + s * sw, .02, -(Y + (z - Z))) : p.push(X + rx * s * sw + Math.cos(a) * .004, z, -(Y + ry * s * sw + Math.sin(a) * .004)); f.push(fl, fl, fl, fl);
    u.push(cx / 2048, 1 - (cy + h) / 1024, (cx + w) / 2048, 1 - (cy + h) / 1024, (cx + w) / 2048, 1 - cy / 1024, cx / 2048, 1 - cy / 1024); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); cx += w + 4;
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; U.tNap.value = t; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('aF', new T.Float32BufferAttribute(f, 1)); g.setIndex(ix);
  const o = siatka(g, mat(`attribute float aF;varying float vF;varying vec2 vU;varying vec3 vP;void main(){vF=aF;vU=uv;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);gl_Position.z-=2e-5*gl_Position.w;}`, `uniform sampler2D tNap;varying float vF;varying vec2 vU;varying vec3 vP;void main(){if((vF>.5&&vF<1.5&&vP.y>uCiecie)||(vF>1.5&&vF<3.5&&uGora<.5))discard;vec4 t=texture2D(tNap,vU);if(t.a<.02)discard;vec3 c=t.rgb;if(vF>3.5){c=dal(c,vP);t.a*=.85*smoothstep(70.,40.,distance(vP.xz,vec2(14.,-15.)));}gl_FragColor=vec4(c,t.a);}`, { transparent: true, depthWrite: false }), 0, 4); S.add(o); return o;
}

// ruchome stopnie: dwa biegi po tej samej linii (y, z), lewy zjeżdża
export function stopnie(d, S) {
  const P = d.schody.p, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const dl = L[L.length - 1], G = .405, n = Math.ceil(dl / G) + 1;
  const na = s => { s = Math.max(0, Math.min(dl, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const t = (s - L[i - 1]) / (L[i] - L[i - 1]); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t]; };
  const g = new T.BoxGeometry(1, .235, G * 1.0).translate(0, -.1175, 0), o = new T.InstancedMesh(g, mat(`varying vec3 vP,vN,vL;void main(){vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vL=position;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
    `varying vec3 vP,vN,vL;void main(){float g=.8+.2*smoothstep(.1,.4,abs(fract(vL.x*28.)-.5))*smoothstep(.02,.004,fwidth(vL.x));float l=mix(.55,1.05,smoothstep(3.6,.2,vP.y));vec3 a=vec3(.17,.18,.19)*g*(vN.y>.5?1.:.55);if(vN.y>.5&&(abs(vL.x)>.47||abs(vL.z)>.185))a=vec3(.85,.62,.05);if(vN.z>.5&&vL.y>-.02)a=vec3(.85,.62,.05);gl_FragColor=vec4(ton(a*l),1.);}`), 2 * n), M = new T.Matrix4();
  o.frustumCulled = false; S.add(o); let faza = 0;
  return { o, dl, na, krok(dt, v = .5) { faza = (faza + dt * v) % G; for (let b = 0; b < 2; b++) for (let i = 0; i < n; i++) { const s = b ? i * G + faza - G : i * G - faza, [y, z] = na(s); M.makeTranslation(d.schody.x[b], s < 0 || s > dl ? -9 : z + .004, -y); o.setMatrixAt(b * n + i, M); } o.instanceMatrix.needsUpdate = true; } };
}

// odbicie w podłodze: ta sama scena widziana spod posadzki
export function lustro(rn) {
  const rt = new T.WebGLRenderTarget(2, 2, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, samples: 0 }), k = new T.PerspectiveCamera(), c = new T.Vector3(), B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); U.tOdb.value = rt.texture;
  return { rozmiar(w, h) { rt.setSize(Math.max(2, w | 0), Math.max(2, h | 0)); }, rysuj(S, kam, ukryj) {
    k.projectionMatrix.copy(kam.projectionMatrix); k.projectionMatrixInverse.copy(kam.projectionMatrixInverse); kam.getWorldDirection(c); k.position.set(kam.position.x, -kam.position.y, kam.position.z); k.up.set(0, 1, 0).applyQuaternion(kam.quaternion); k.up.y *= -1; k.lookAt(k.position.x + c.x, k.position.y - c.y, k.position.z + c.z); k.updateMatrixWorld(); k.matrixWorldInverse.copy(k.matrixWorld).invert();
    U.uOdbM.value.copy(B).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse); const w = ukryj.map(o => o.visible); ukryj.forEach(o => o.visible = false); U.tOdb.value = null; rn.setRenderTarget(rt); rn.clear(); rn.render(S, k); rn.setRenderTarget(null); U.tOdb.value = rt.texture; ukryj.forEach((o, i) => o.visible = w[i]); } };
}

// lustro nad umywalkami: prawdziwe odbicie, rysowane tylko wtedy, gdy widać je z bliska
export function zwierciadlo(rn, S, [x0, x1, y, z0, z1]) {
  const rt = new T.WebGLRenderTarget(2, 2, { samples: 4 }), k = new T.PerspectiveCamera(), c = new T.Vector3(), B = new T.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), uL = { value: new T.Matrix4() }, pl = new T.Plane(), q = new T.Vector4(), v = new T.Vector4(), n = new T.Vector3(0, 0, 1), P0 = new T.Vector3(x0, z0, -y), fr = new T.Frustum(), pm = new T.Matrix4(), box = new T.Box3(new T.Vector3(x0, z0, -y - .01), new T.Vector3(x1, z1, -y + .01));
  const o = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0).translate((x0 + x1) / 2, (z0 + z1) / 2, -y), new T.ShaderMaterial({ uniforms: { uL, tL: { value: rt.texture } }, vertexShader: 'uniform mat4 uL;varying vec4 vO;void main(){vO=uL*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D tL;varying vec4 vO;void main(){gl_FragColor=vec4(texture2D(tL,vO.xy/vO.w).rgb*vec3(.935,.955,.96),1.);}' })); o.visible = false; o.frustumCulled = false; S.add(o);
  return { o, rozmiar(w, h) { rt.setSize(Math.max(2, w | 0), Math.max(2, h | 0)); }, rysuj(kam, blisko, ukryj) {
    o.visible = false; if (!blisko || kam.position.z < -y + .02 || !fr.setFromProjectionMatrix(pm.multiplyMatrices(kam.projectionMatrix, kam.matrixWorldInverse)).intersectsBox(box)) return;
    k.projectionMatrix.copy(kam.projectionMatrix); kam.getWorldDirection(c); k.position.set(kam.position.x, kam.position.y, -2 * y - kam.position.z); k.up.set(0, 1, 0).applyQuaternion(kam.quaternion); k.up.z *= -1; k.lookAt(k.position.x + c.x, k.position.y + c.y, k.position.z - c.z); k.updateMatrixWorld(); k.matrixWorldInverse.copy(k.matrixWorld).invert(); uL.value.copy(B).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    pl.setFromNormalAndCoplanarPoint(n, P0).applyMatrix4(k.matrixWorldInverse); v.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const E = k.projectionMatrix.elements; q.set((Math.sign(v.x) + E[8]) / E[0], (Math.sign(v.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); v.multiplyScalar(2 / v.dot(q)); E[2] = v.x; E[6] = v.y; E[10] = v.z + 1; E[14] = v.w; k.projectionMatrixInverse.copy(k.projectionMatrix).invert();
    const od = U.uOdb.value, w = ukryj.map(a => a.visible); U.uOdb.value = 0; ukryj.forEach(a => a.visible = false); rn.setRenderTarget(rt); rn.clear(); rn.render(S, k); rn.setRenderTarget(null); U.uOdb.value = od; ukryj.forEach((a, i) => a.visible = w[i]); o.visible = true; } };
}
