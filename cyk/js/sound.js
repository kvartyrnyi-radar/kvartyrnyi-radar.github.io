// Dźwięk liczony w przeglądarce: tykanie, stuk części i pstryknięcie. Żadnych plików audio.
const { sin, exp, PI, random } = Math;
let ac = null, out = null, buf = {}, live = false, last = 0, lastClink = 0;

// Drgający kawałek metalu: suma tłumionych tonów i krótki szum uderzenia.
function metal(sec, hits, modes, hiss) {
  const n = (ac.sampleRate * sec) | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (const [at, amp] of hits) {
    const o = (at * ac.sampleRate) | 0;
    for (let i = 0; i + o < n; i++) {
      const t = i / ac.sampleRate; let v = (random() * 2 - 1) * hiss * exp(-t * 1500);
      for (const [f, decay, a] of modes) v += sin(2 * PI * f * t) * a * exp(-t * decay);
      d[i + o] += v * amp;
    }
  }
  let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= m;
  return b;
}
// Uderzenie wychwytu to trzy bliskie stuknięcia: odblokowanie, impuls, opadnięcie zęba.
const beat = k => metal(.11, [[0, .4], [.0052, .3], [.0128, 1]], [[640 * k, 95, .22], [1850 * k, 260, .35], [3150 * k, 420, .6], [4720 * k, 520, .5], [7300 * k, 800, .3]], .55);

function play(b, gain, rate = 1, pan = 0) {
  if (!live || !b) return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain;
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; s.connect(g).connect(p).connect(out); } else s.connect(g).connect(out);
  s.start();
}

export const on = () => live;
export async function toggle(want = !live) {
  if (want && !ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = .8; out.connect(ac.destination);
    buf = { tick: beat(1), tock: beat(.9), clink: metal(.5, [[0, 1]], [[2210, 16, .5], [3870, 22, .42], [5930, 30, .3], [8120, 44, .2]], .3), snap: metal(.08, [[0, .6], [.011, 1]], [[900, 120, .6], [2400, 300, .5]], .6) };
  }
  live = want; if (ac) await (want ? ac.resume() : ac.suspend()); return live;
}
export function tick(i) { const t = performance.now(); if (t - last < 95) return; last = t; play(i & 1 ? buf.tock : buf.tick, i & 1 ? .3 : .36); }
export function clink(size, pan) { const t = performance.now(); if (t - lastClink < 26) return; lastClink = t; play(buf.clink, .1 + .08 * random(), Math.min(2.6, 3.2 / (1 + size * .16)) * (.94 + random() * .12), pan); }
export const snap = (k = 1) => play(buf.snap, .3, k);
document.addEventListener('visibilitychange', () => { if (live && ac) document.hidden ? ac.suspend() : ac.resume(); });
