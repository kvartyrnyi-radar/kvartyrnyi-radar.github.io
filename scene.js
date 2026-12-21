// Район у синю годину: WebGL2 без бібліотек. Геометрія живе в city.js, тут світло, вікна, вивіски й камера.
import { buildCity, BW, FH, PLINTH } from './city.js';

const HEAD = `#version 300 es
precision highp float;
uniform mat4 uVP; uniform vec3 uCam, uDish; uniform float uNight, uTime, uHaze;
vec3 rot(vec3 p,float a,float r){float c=cos(r),s=sin(r);p=vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);c=cos(a);s=sin(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec3 fog(vec3 c,float d,float k){float f=1.-exp(-pow(d*.00205*k*uHaze,1.4));return mix(c,mix(vec3(.545,.650,.735),vec3(.075,.140,.225),uNight),f);}
`;

const BOX_V = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 iA; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC;
out vec3 vL,vW,vN; flat out vec3 vM,vH; flat out vec4 vC;
void main(){
  vec3 l=aP*iB.xyz, w=iA.xyz+rot(l,iA.w,iB.w); vN=rot(aN,iA.w,iB.w);
  if(iC.w>8.5){w=uDish+rot(w,uTime*.55,0.);vN=rot(vN,uTime*.55,0.);}
  vL=l;vW=w;vM=aN;vH=iB.xyz;vC=iC;gl_Position=uVP*vec4(w,1.);
}`;

const BOX_F = HEAD + `
in vec3 vL,vW,vN; flat in vec3 vM,vH; flat in vec4 vC; out vec4 o;
vec3 mosaic(vec2 p,vec2 s,float px){
  float T=.46; vec2 g=floor(p/T),f=fract(p/T),c=(g+.5)*T,q=c-vec2(s.x*.5,6.4); float r=length(q),a=atan(q.y,q.x),n=h2(g),k=mod(floor(r/1.5),2.);
  vec3 col=vec3(.150,.300,.470);
  if(r<18.5)col=mix(vec3(.700,.765,.790),vec3(.175,.375,.570),k);
  if(r<18.5&&abs(a-1.18)<.30)col=mix(vec3(.930,.700,.330),vec3(.760,.455,.215),k);
  if(r<1.5)col=vec3(.700,.285,.200);
  vec2 b=abs(q-vec2(-2.6,8.6)); if(max(b.x,b.y)<.75)col=vec3(.700,.285,.200);
  b=abs(q-vec2(2.9,14.2)); if(max(b.x,b.y)<.75)col=vec3(.930,.700,.330);
  float e=smoothstep(.5,.1,px); col*=1.+(n-.5)*.34*e;
  return mix(col,vec3(.300,.380,.460),(1.-step(.09,f.x)*step(.09,f.y))*.8*e);
}
void main(){
  vec3 N=normalize(vN),b=vC.rgb; float m=vC.w,d=distance(vW,uCam),up=step(.6,N.y); bool side=abs(vM.x)>.5;
  if(m>7.5&&m<8.5){o=vec4(fog(mix(b*.82,vec3(.93,.72,.40),step(.965,h2(floor(vec2(dot(vW.xz,vec2(1.,.3))/5.,vW.y/3.4))))*.8*(1.-up)),d,.86),1.);return;}
  if(m>2.5&&m<3.5){o=vec4(fog(vec3(1.,.900,.640),d,.5),1.);return;}
  if(m>5.5&&m<6.5){vec3 g=b*(1.-uNight*.66);g*=.985+.03*h2(floor(vW.xz*1.3));o=vec4(fog(g,d,1.),1.);return;}
  float px=length(fwidth(vL.xy)+fwidth(vL.zz));
  if(m>.5&&m<2.5&&up<.5){
    float u=side?vL.z+vH.z:vL.x+vH.x,v=vW.y-${PLINTH.toFixed(2)};
    vec2 id=floor(vec2(u/${(BW * 2).toFixed(2)},v/${FH.toFixed(2)})); float k=h2(id+vH.xy*3.1+floor(vN.xz*9.)),kk=h2(id*1.7+4.);
    b*=.955+.09*h2(floor(vec2(u/${BW.toFixed(2)},v/${FH.toFixed(2)}))+vH.xx);
    if(k<.085&&v>0.)b=kk<.3?vec3(.560,.520,.420):kk<.55?vec3(.420,.530,.500):kk<.8?vec3(.560,.610,.640):vec3(.560,.440,.390);
    if(m>1.5&&side)b=mosaic(vec2(vL.z*sign(vN.z*0.+vM.x)*-1.+vH.z,vW.y),vec2(vH.z*2.,vH.y*2.),px);
    else{
      vec2 s=abs(fract(vec2(u/${BW.toFixed(2)},v/${FH.toFixed(2)})+.5)-.5)*vec2(${BW.toFixed(2)},${FH.toFixed(2)}); float w=.035+px*.5;
      b*=1.-.24*max(smoothstep(w,0.,s.x),smoothstep(w,0.,s.y))*smoothstep(1.2,.1,px);
    }
    if(v<0.)b*=.76;
  }
  if(up>.5&&m!=5.)b=vec3(.735,.825,.900);
  vec3 west=normalize(vec3(-.86,.2,-.25));
  vec3 lit=mix(vec3(.660,.745,.880),vec3(1.,1.02,1.06),.5+.5*N.y)+max(dot(N,west),0.)*vec3(.520,.380,.280)+smoothstep(7.,0.,vW.y)*(1.-up)*vec3(.09,.10,.11);
  o=vec4(fog(b*lit*(1.-uNight*.70),d,1.),1.);
}`;

const GLOW_F = HEAD + `
in vec3 vL,vW,vN; flat in vec3 vM,vH; flat in vec4 vC; out vec4 o;
void main(){float r=length(vL.xz/vH.xz),a=fwidth(r)+.004;
  float k=.34*smoothstep(.36+a,.36-a,r)+.22*smoothstep(.68+a,.68-a,r)+.13*smoothstep(1.+a,1.-a,r);
  o=vec4(vec3(1.,.700,.330)*k*exp(-distance(vW,uCam)*.0028)*step(.5,vM.y),1.);}`;

const WIN_V = HEAD + `
layout(location=0) in vec2 aQ; layout(location=1) in vec4 iA; layout(location=2) in vec4 iB; layout(location=3) in vec2 iL; uniform int uPick;
out vec2 vP; out vec3 vR; flat out vec2 vS; flat out vec4 vI; flat out float vK;
void main(){
  vS=iB.xy*.5;vP=aQ*vS;vec3 w=iA.xyz+rot(vec3(vP,0.),iA.w,0.),r=w-uCam;float c=cos(iA.w),s=sin(iA.w);
  vR=vec3(c*r.x-s*r.z,r.y,s*r.x+c*r.z);vI=vec4(iB.zw,iL);vK=uPick==gl_InstanceID?1.:0.;gl_Position=uVP*vec4(w,1.);
}`;

const WIN_F = HEAD + `
in vec2 vP; in vec3 vR; flat in vec2 vS; flat in vec4 vI; flat in float vK; out vec4 o;
float bx(vec2 p,vec2 c,vec2 h,float a){vec2 d=abs(p-c)-h;return smoothstep(a,-a,max(d.x,d.y));}
float el(vec2 p,vec2 c,vec2 h,float a){return smoothstep(1.+a*4.,1.-a*4.,length((p-c)/h));}
void main(){
  float ty=vI.x,s=vI.y,lit=vI.z,dist=length(vR); vec2 fw=fwidth(vP); float a=max(fw.x,fw.y)*.7+.0008; vec3 d=vR/dist;
  float s1=h1(s*3.7+.1),s2=h1(s*5.3+.2),s3=h1(s*9.1+.3),s4=h1(s*13.3+.4);
  // темне скло: відбиває небо або сніг
  vec3 gl=mix(vec3(.105,.190,.295),vec3(.300,.430,.560),smoothstep(-.25,.5,d.y+(s1-.5)*.16))*(1.-uNight*.62);
  gl=mix(gl,gl*1.35+.02,step(vS.x-abs(vP.x),vS.x*mix(.1,.7,s2))*.5);
  // кімната за склом
  vec3 lc=mix(vec3(1.,.760,.380),vec3(1.,.925,.720),vI.w),col=gl;
  if(lit>.004){
    vec3 wc=s1<.3?vec3(1.,.90,.70):s1<.55?vec3(.92,.93,.74):s1<.8?vec3(1.,.83,.66):vec3(.84,.94,.88);
    float rx=vS.x+.3+s2*.5,fy=-1.62,cy=1.02,dz=2.6+s3*1.4; vec3 p=vec3(vP,0.),iv=1./(abs(d)+1e-4);
    float tx=(rx-sign(d.x)*p.x)*iv.x,tyy=(d.y>0.?cy-p.y:p.y-fy)*iv.y,tz=dz*iv.z,t=min(tx,min(tyy,tz)); vec3 q=p+d*t,c;
    float li=1.5/(.72+.26*dot(q-vec3(0.,cy-.5,-dz*.5),q-vec3(0.,cy-.5,-dz*.5)));
    if(t==tz){c=wc;
      c=mix(c,vec3(.62,.40,.26),bx(q.xy,vec2((s2-.5)*rx*1.1,fy+1.02),vec2(.42,1.02),.01)*step(s4,.4));
      c=mix(c,vec3(.50,.58,.62),bx(q.xy,vec2((.5-s2)*rx*1.2,.1),vec2(.36,.26),.01)*step(.3,s4));
      c=mix(c,s3<.5?vec3(.62,.34,.26):vec3(.42,.50,.46),bx(q.xy,vec2((s3-.5)*rx,fy+.44),vec2(1.,.44),.01)*step(.4,s4));
    }else if(t==tx)c=wc*.86;else c=d.y>0.?vec3(1.12,1.08,1.):vec3(.62,.44,.30);
    c*=lc*min(li,1.45);
    float tl=dz*.5*iv.z; vec2 lp=(p+d*tl).xy-vec2(0.,cy-.42); if(tl<t)c=mix(c,vec3(1.35,1.2,.92),max(el(lp,vec2(0.),vec2(.27,.13),.03),bx(lp,vec2(0.,.27),vec2(.012,.16),.01)));
    // штори, тюль, вазони, кіт
    float x=vP.x+d.x*.12,sd=vS.x-abs(x),cw=vS.x*mix(.08,.52,s2),fl=.86+.14*sin(x*36.+s3*6.);
    vec3 cc=s3<.25?vec3(1.,.62,.34):s3<.5?vec3(1.,.90,.64):s3<.7?vec3(.70,.80,.66):s3<.85?vec3(.88,.42,.30):vec3(1.,.93,.76);
    if(s4>.52)c=mix(c,lc*(.93+.05*sin(x*48.)),.58);
    c=mix(c,cc*lc*fl*.94,smoothstep(cw+.02,cw-.02,sd)*.93);
    float sil=0.,yb=-vS.y+.05,px=(s1-.5)*vS.x;
    if(s4<.20){sil=bx(vP,vec2(px,yb+.10),vec2(.10,.10),a);for(int i=0;i<5;i++){float k=float(i)-2.;sil=max(sil,el(vP,vec2(px+k*.085,yb+.34+.05*(2.-abs(k))),vec2(.045,.17),a*3.));}}
    else if(s4<.245){sil=max(el(vP,vec2(px,yb+.17),vec2(.15,.19),a*2.),el(vP,vec2(px+.03,yb+.42),vec2(.105,.095),a*3.));
      sil=max(sil,max(bx(vP,vec2(px-.035,yb+.51),vec2(.022,.035),a),bx(vP,vec2(px+.095,yb+.51),vec2(.022,.035),a)));}
    c=mix(c,vec3(.16,.13,.12),sil*.88);
    col=mix(gl,c,lit);
  }
  float f=1.-bx(vP,vec2(0.),vS-.06,a);
  if(ty<.5)f=max(f,max(bx(vP,vec2(-vS.x*.34,0.),vec2(.042,vS.y),a),bx(vP,vec2(vS.x*.34,0.),vec2(.042,vS.y),a)));
  else if(ty<1.5)f=max(f,bx(vP,vec2(vS.x*.16,0.),vec2(.045,vS.y),a));
  else if(ty<2.5)f=max(f,max(bx(vP,vec2(-.18,0.),vec2(.055,vS.y),a),bx(vP,vec2(vS.x*.5,-vS.y*.55),vec2(vS.x*.5,.04),a)));
  else f=max(f,max(max(bx(vP,vec2(0.),vec2(.04,vS.y),a),bx(abs(vP),vec2(vS.x*.5,0.),vec2(.04,vS.y),a)),bx(vP,vec2(0.,vS.y*.42),vec2(vS.x,.034),a)));
  vec3 fr=(s3>.72?vec3(.380,.345,.330):vec3(.545,.635,.715))*(1.-uNight*.6);
  col=mix(col,mix(fr,fr*.62+lc*.20,lit),f*.96);
  if(vK>.5){col=mix(col*1.12+.05,vec3(1.,.985,.93),1.-bx(vP,vec2(0.),vS-.13,a));}
  o=vec4(fog(col,dist,mix(1.,.42,lit)),1.);
}`;

const SKY_V = `#version 300 es
in vec2 aQ; out vec2 vQ; void main(){vQ=aQ;gl_Position=vec4(aQ,1.,1.);}`;
const SKY_F = `#version 300 es
precision highp float; in vec2 vQ; out vec4 o; uniform vec3 uX,uY,uZ; uniform vec4 uL; uniform float uNight;
void main(){
  vec3 d=normalize(uX*((vQ.x+uL.z)*uL.x)+uY*((vQ.y+uL.w)*uL.y)-uZ); float a=atan(d.x,-d.z),e=degrees(asin(clamp(d.y,-1.,1.)));
  float w=sin(a*2.7+.9)+.45*sin(a*6.1+2.)+.2*sin(a*15.3); vec3 c=vec3(.905,.735,.565);
  #define B(E,K,C) {float q=e+w*K-E,f=fwidth(q)+1e-4;c=mix(c,C,smoothstep(-f,f,q));}
  B(1.0,.25,vec3(.760,.735,.715)) B(2.9,.45,vec3(.630,.690,.740)) B(5.6,.75,vec3(.510,.625,.725)) B(9.4,1.1,vec3(.395,.540,.680)) B(14.6,1.5,vec3(.300,.455,.615)) B(21.5,2.,vec3(.225,.375,.545)) B(30.,2.4,vec3(.172,.308,.475))
  vec3 n=mix(vec3(.105,.180,.280),vec3(.040,.085,.155),smoothstep(0.,1.,floor(clamp(e+w,0.,29.)/5.)/5.));
  o=vec4(mix(c,n,uNight),1.);
}`;

const SIGN_V = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aT; out vec3 vT; out vec3 vW;
void main(){vT=aT;vW=aP;gl_Position=uVP*vec4(aP,1.);}`;
const SIGN_F = HEAD + `
in vec3 vT,vW; out vec4 o; uniform sampler2D uTex;
void main(){float t=texture(uTex,vT.xy).a;float a=clamp((t-.5)/max(fwidth(t),.02)+.5,0.,1.);if(a<.04)discard;
  vec3 c=vT.z>.5?vec3(1.,.945,.800):vec3(.215,.290,.370)*(1.-uNight*.5);o=vec4(fog(c,distance(vW,uCam),vT.z>.5?.45:1.),a);}`;

const SNOW_V = HEAD + `
layout(location=0) in vec4 aS; uniform float uPx; out float vA;
void main(){vec3 B=vec3(110.,56.,110.),p=aS.xyz*B;p.y-=uTime*(1.3+aS.w);p.x+=sin(uTime*.4+aS.w*30.)*1.6+uTime*.5;p=mod(p-uCam+B*.5,B)-B*.5+uCam;
  gl_Position=uVP*vec4(p,1.);float d=max(gl_Position.w,1.);gl_PointSize=clamp(uPx*(.05+.05*aS.w)/d,1.,7.);vA=smoothstep(2.,9.,d)*smoothstep(62.,30.,d);}`;
const SNOW_F = `#version 300 es
precision mediump float; in float vA; out vec4 o; void main(){o=vec4(.90,.945,.98,vA*.8);}`;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

export function createScene(canvas, { shape, reduced = false, fontReady = true } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;

  // усі шейдери компілюються паралельно, статус питаємо лише в кінці
  const start = (v, f) => { const p = gl.createProgram(); p.sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, s]) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p); return p; };
  const raw = { box: start(BOX_V, BOX_F), glow: start(BOX_V, GLOW_F), win: start(WIN_V, WIN_F), sky: start(SKY_V, SKY_F), sign: start(SIGN_V, SIGN_F), snow: start(SNOW_V, SNOW_F) };
  const city = buildCity(shape), N = city.wins.length / 9, hero = city.hero;
  const prog = p => {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(p.sh.map(h => gl.getShaderInfoLog(h)).join() + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  const buf = (data, usage = gl.STATIC_DRAW, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; };
  const attr = (b, loc, size, stride, off, div = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(loc, div); };

  // вивіски: каркас додаємо до коробок, літери малюємо текстурою
  const extra = [], quads = [], tc = document.createElement('canvas'), tx = tc.getContext('2d'), RH = 176;
  tc.width = 2048; tc.height = RH * city.signs.length;
  const face = fontReady ? "'Science Gothic'" : 'sans-serif', beam = (b, lx, y, lz, hx, hy, hz) => { const p = b.at(lx, y, lz); extra.push(p[0], p[1], p[2], b.yaw, hx, hy, hz, 0, .19, .27, .35, 5); };
  city.signs.forEach((s, i) => {
    const b = city.buildings[s.b]; tx.font = `800 ${s.main ? 'semi-expanded' : 'normal'} 120px ${face}`; tx.textBaseline = 'alphabetic';
    const m = Math.min(tx.measureText(s.text).width, 2030), h = Math.min(s.main ? 5.6 : 4.4, (b.L - 1.2) / (m / 86)), w = m / 86 * h;
    tx.fillStyle = '#fff'; tx.fillText(s.text, 8, i * RH + 136, 2030);
    const y0 = b.H + 2.1, z = 3.4, capTop = (i * RH + 136 - 128) / tc.height, base = (i * RH + 136 + 32) / tc.height, down = h * 32 / 86, up = h * 128 / 86;
    for (let k = 0; k < 5; k++) {
      const zz = z + k * .13, f = k === 4 ? 1 : 0, A = b.at(-w / 2, y0 - down, zz), B = b.at(w / 2, y0 - down, zz), C = b.at(w / 2, y0 + up, zz), D = b.at(-w / 2, y0 + up, zz), u0 = 8 / 2048, u1 = (8 + m) / 2048;
      quads.push(...A, u0, base, f, ...B, u1, base, f, ...C, u1, capTop, f, ...A, u0, base, f, ...C, u1, capTop, f, ...D, u0, capTop, f);
    }
    for (const yy of [.25, .8]) beam(b, 0, y0 + h * yy, z - .25, w / 2 + .3, .07, .07);
    const n = Math.max(3, Math.round(w / 4.2)); for (let k = 0; k <= n; k++) { const lx = -w / 2 + k * w / n; beam(b, lx, b.H + (h + 1.6) / 2, z - .4, .07, (h + 1.8) / 2, .07); beam(b, lx, b.H + 1.1, z - 1.6, .05, .05, 1.2); }
    s.top = b.at(0, y0 + h, z); s.at = b;
  });
  // антена радара на даху, повільно обертається
  const dish = hero.at(hero.L / 2 - 7, hero.H + 5.6, -1.5), part = (x, y, z, hx, hy, hz, c = [.62, .70, .76], yaw = 0) => extra.push(x, y, z, yaw, hx, hy, hz, 0, ...c, 9);
  for (let k = -3; k <= 3; k++) part(k * .82, 0, Math.abs(k) * -.0 + k * k * -.07 + .5, .40, 1.15 - Math.abs(k) * .12, .05, k % 2 ? [.66, .73, .78] : [.60, .68, .75], k * .16);
  part(0, 0, 1.15, .05, .05, .7, [.25, .32, .40]); part(0, 0, 1.85, .16, .16, .12, [.70, .29, .20]);
  { const p = hero.at(hero.L / 2 - 7, hero.H + 2.7, -1.5); extra.push(p[0], p[1], p[2], hero.yaw, .13, 2.7, .13, 0, .19, .27, .35, 5); }

  extra.push(0, -.5, -260, 0, 1700, .5, 1500, 0, .600, .715, .805, 6);
  const all = new Float32Array(city.boxes.length + extra.length); all.set(city.boxes); all.set(extra, city.boxes.length);
  const solid = [], glow = []; for (let i = 0; i < all.length; i += 12) { const t = all[i + 11] === 7 ? glow : solid; for (let k = 0; k < 12; k++) t.push(all[i + k]); }

  const cv = [], ci = []; [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]].forEach((n, f) => {
    const u = n[1] ? [1, 0, 0] : [0, 1, 0], v = cross(n, u);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cv.push(n[0] + u[0] * a + v[0] * b, n[1] + u[1] * a + v[1] * b, n[2] + u[2] * a + v[2] * b, ...n);
    ci.push(f * 4, f * 4 + 1, f * 4 + 2, f * 4, f * 4 + 2, f * 4 + 3);
  });
  const P = Object.fromEntries(Object.entries(raw).map(([k, p]) => [k, prog(p)]));
  const cb = buf(new Float32Array(cv)), quad = buf(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]));
  const vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; };
  const boxVao = d => vao(() => { attr(cb, 0, 3, 6, 0); attr(cb, 1, 3, 6, 3); const b = buf(new Float32Array(d)); attr(b, 2, 4, 12, 0, 1); attr(b, 3, 4, 12, 4, 1); attr(b, 4, 4, 12, 8, 1); buf(new Uint16Array(ci), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); });
  const vSolid = boxVao(solid), vGlow = boxVao(glow), light = new Float32Array(N * 2), lb = buf(light, gl.DYNAMIC_DRAW);
  const vWin = vao(() => { attr(quad, 0, 2, 2, 0); const b = buf(city.wins); attr(b, 1, 4, 9, 0, 1); attr(b, 2, 4, 9, 4, 1); attr(lb, 3, 2, 2, 0, 1); });
  const vSky = vao(() => attr(quad, gl.getAttribLocation(P.sky.p, 'aQ'), 2, 2, 0));
  const vSign = vao(() => { const b = buf(new Float32Array(quads)); attr(b, 0, 3, 6, 0); attr(b, 1, 3, 6, 3); });
  const flakes = shape === 'tall' ? 420 : 800, sn = new Float32Array(flakes * 4).map(() => Math.random()), vSnow = vao(() => attr(buf(sn), 0, 4, 4, 0));
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // стан світла: куди йде кожне вікно і через скільки секунд
  const goal = new Float32Array(N), wait = new Float32Array(N); let busy = true;
  const S = { city, N, gl, dish, facade: city.solo || hero, scale: 1, pick: -1, time: 0, night: 0, haze: 1, view: null };
  S.lights = (fn, delay) => { for (let i = 0; i < N; i++) { const g = fn(i), on = g ? 1 : 0; if (g) light[i * 2 + 1] = g === 2 ? 1 : 0; if (on !== goal[i]) { goal[i] = on; wait[i] = reduced ? 0 : delay ? delay(i, on) : Math.random() * .5; } } busy = true; };
  S.isLit = i => goal[i] > 0;
  S.resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, shape === 'tall' ? 2 : 1.75) * S.scale;
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    S.w = w; S.h = h;
  };
  // камера: {p, t, fov, sx, sy}; sx/sy зсувають кадр, щоб звільнити місце тексту
  S.camera = c => {
    const asp = S.w / S.h, f = 1 / Math.tan(c.fov * Math.PI / 360), z = norm(sub(c.p, c.t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x), n = 3, r = 1900;
    const pr = [f / asp, 0, 0, 0, 0, f, 0, 0, -c.sx, -c.sy, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0];
    const vw = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, c.p), -dot(y, c.p), -dot(z, c.p), 1];
    S.view = { vp: mul(pr, vw), x, y, z, p: c.p, lens: [asp / f, 1 / f, -c.sx, -c.sy], f };
  };
  S.project = q => { const m = S.view.vp, w = m[3] * q[0] + m[7] * q[1] + m[11] * q[2] + m[15]; return [((m[0] * q[0] + m[4] * q[1] + m[8] * q[2] + m[12]) / w * .5 + .5) * S.w, (.5 - (m[1] * q[0] + m[5] * q[1] + m[9] * q[2] + m[13]) / w * .5) * S.h, w]; };
  // яке вікно під курсором: промінь проти площини вікна, будинки затуляють
  S.hit = (mx, my, pad = 0) => {
    const v = S.view, a = (mx / S.w * 2 - 1 + v.lens[2]) * v.lens[0], b = (1 - my / S.h * 2 + v.lens[3]) * v.lens[1], d = norm([v.x[0] * a + v.y[0] * b - v.z[0], v.x[1] * a + v.y[1] * b - v.z[1], v.x[2] * a + v.y[2] * b - v.z[2]]);
    let wall = 1e9; const loc = (B, q) => [B.co * q[0] - B.si * q[2], q[1], B.si * q[0] + B.co * q[2]], cand = [];
    for (const B of city.buildings) {
      const o = loc(B, sub(v.p, [B.X, 0, B.Z])), e = loc(B, d); let t0 = 0, t1 = 1e9;
      [[-B.L / 2, B.L / 2], [0, B.H], [-5.5, 5.5]].forEach((r, k) => { const i = 1 / (e[k] || 1e-9), p = (r[0] - o[k]) * i, q = (r[1] - o[k]) * i; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); });
      if (t0 < t1) wall = Math.min(wall, t0); if (e[2] < 0) cand.push([B, o, e]);
    }
    let best = -1, bd = 1e9; const W = city.wins;
    for (const [B, o, e] of cand) for (const z of [5.52, 6.72]) {
      const t = (z - o[2]) / e[2]; if (t < 0 || t > wall + 3) continue; const hx = o[0] + e[0] * t, hy = o[1] + e[1] * t, tol = pad * t / (v.f * S.h * .5);
      if (Math.abs(hx) > B.L / 2 + tol || hy < 0 || hy > B.H + tol) continue;
      for (let i = B.first; i < B.first + B.count; i++) {
        const k = i * 9; if ((W[k + 6] === 3) !== (z > 6)) continue; const q = loc(B, [W[k] - B.X, 0, W[k + 2] - B.Z]), dx = Math.max(0, Math.abs(hx - q[0]) - W[k + 4] / 2), dy = Math.max(0, Math.abs(hy - W[k + 1]) - W[k + 5] / 2), m = Math.hypot(dx, dy);
        if (m <= tol && m + t * .001 + (goal[i] ? 0 : tol * .5) < bd) { bd = m + t * .001 + (goal[i] ? 0 : tol * .5); best = i; }
      }
    }
    return best;
  };
  S.step = dt => {
    if (!reduced) S.time += dt; if (!busy) return false; let any = false;
    for (let i = 0; i < N; i++) { const g = goal[i], c = light[i * 2]; if (c === g) continue; any = true; if (wait[i] > 0) { wait[i] -= dt; continue; } const n = reduced ? g : c + (g - c) * Math.min(1, dt * 11); light[i * 2] = Math.abs(n - g) < .02 ? g : n; }
    gl.bindBuffer(gl.ARRAY_BUFFER, lb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, light); busy = any; return true;
  };
  S.draw = () => {
    const v = S.view; if (!v || gl.isContextLost()) return;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.depthMask(true); gl.clearColor(.17, .31, .47, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = q => { gl.useProgram(q.p); const u = q.u; gl.uniformMatrix4fv(u.uVP || null, false, v.vp); if (u.uCam) gl.uniform3fv(u.uCam, v.p); if (u.uDish) gl.uniform3fv(u.uDish, dish); if (u.uNight) gl.uniform1f(u.uNight, S.night); if (u.uTime) gl.uniform1f(u.uTime, S.time); if (u.uHaze) gl.uniform1f(u.uHaze, S.haze); return u; };
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    use(P.box); gl.bindVertexArray(vSolid); gl.drawElementsInstanced(gl.TRIANGLES, ci.length, gl.UNSIGNED_SHORT, 0, solid.length / 12);
    let u = use(P.win); gl.uniform1i(u.uPick, S.pick); gl.bindVertexArray(vWin); gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, N);
    gl.disable(gl.CULL_FACE); gl.useProgram(P.sky.p); u = P.sky.u; gl.uniform3fv(u.uX, v.x); gl.uniform3fv(u.uY, v.y); gl.uniform3fv(u.uZ, v.z); gl.uniform4fv(u.uL, v.lens); gl.uniform1f(u.uNight, S.night); gl.bindVertexArray(vSky); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); use(P.sign); gl.bindTexture(gl.TEXTURE_2D, tex); gl.bindVertexArray(vSign); gl.drawArrays(gl.TRIANGLES, 0, quads.length / 6);
    gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); use(P.glow); gl.bindVertexArray(vGlow); gl.drawElementsInstanced(gl.TRIANGLES, ci.length, gl.UNSIGNED_SHORT, 0, glow.length / 12);
    if (!reduced) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); u = use(P.snow); gl.uniform1f(u.uPx, canvas.height * v.f); gl.bindVertexArray(vSnow); gl.drawArrays(gl.POINTS, 0, flakes); }
    gl.bindVertexArray(null);
  };
  S.stats = { boxes: solid.length / 12, glow: glow.length / 12, windows: N };
  S.resize(); return S;
}
