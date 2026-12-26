/**
 * Le son du site. Des boucles (vagues, vent, fond, nappe, poussière) dont le volume suit l'histoire,
 * et des bruitages courts (public/sound/hits.mp3) déclenchés par ce qui se passe à l'écran.
 * Rien n'est chargé tant que le visiteur n'a pas choisi le son.
 */
import { BASE } from './i18n.js';
import { range, track } from './math.js';
import { HITS } from './hits.js';

/** Matière de chaque objet : ce qu'on entend quand on le touche ou quand il se pose. */
const MATTER = {
  bottle: 'plastic', bag: 'soft', net: 'soft', flipflop: 'soft', lighter: 'plastic', cup: 'plastic', can: 'can', glass: 'glass',
  tyre: 'rubber', drum: 'drum', container: 'container', toy: 'squeak', ball: 'rubber', jerrycan: 'plastic', battery: 'can',
};
/** Volume de chaque boucle au fil de l'histoire : [moment, volume]. */
const MIX = {
  waves: [[0, 0.38], [0.72, 0.36], [1.1, 0.27], [1.7, 0.13], [2.1, 0.03], [2.85, 0.03], [3.0, 0.38], [3.1, 0.5], [3.3, 0.12], [3.7, 0]],
  wind: [[0, 0.03], [0.7, 0.05], [1, 0.17], [1.7, 0.13], [2.1, 0.03], [2.9, 0.03], [3.05, 0]],
  deep: [[2.98, 0], [3.2, 0.5], [3.65, 0.85], [4.1, 0.6], [5, 0.45], [5.35, 0.25], [5.7, 0.2], [5.86, 0]],
  pad: [[0.8, 0], [1.2, 0.2], [2, 0.3], [2.9, 0.26], [3.3, 0.4], [3.8, 0.55], [4.6, 0.58], [5.25, 0.5], [5.5, 0.3], [5.75, 0.25], [5.92, 0.07]],
  dust: [[5.0, 0], [5.25, 0.35], [5.45, 1], [5.68, 1], [5.88, 0]],
};
const HALF = 0.5; // marge avant et après chaque boucle

let ctx, master, tone, dry, wet, rush, on = false, ready = false, hits;
const loops = {};
const file = async (name) => ctx.decodeAudioData(await (await fetch(`${BASE}sound/${name}.mp3`)).arrayBuffer());

/** Les vagues ont été enregistrées d'un trait : on fond la fin dans le début pour ne plus entendre la reprise. */
function seamless(buffer, seconds) {
  const n = Math.floor(seconds * buffer.sampleRate), length = buffer.length - n;
  const out = ctx.createBuffer(buffer.numberOfChannels, length, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const from = buffer.getChannelData(c), to = out.getChannelData(c);
    to.set(from.subarray(0, length));
    for (let i = 0; i < n; i++) { const k = i / n; to[i] = from[i] * Math.sqrt(k) + from[length + i] * Math.sqrt(1 - k); }
  }
  return out;
}

/** Une grande cavité sous l'eau : le bruit s'éteint en quatre secondes, les aigus d'abord. */
function cavern() {
  const rate = ctx.sampleRate, n = rate * 4, ir = ctx.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, k = 0.5 * (1 - t) ** 3 + 0.015;
      low += ((Math.random() * 2 - 1) - low) * k;
      d[i] = low * Math.exp(-t * 6) * Math.min(1, i / (rate * 0.012));
    }
  }
  return ir;
}

function start(name, buffer, loopable) {
  const gain = new GainNode(ctx, { gain: 0 });
  const source = new AudioBufferSourceNode(ctx, { buffer, loop: true, ...(loopable ? { loopStart: HALF, loopEnd: buffer.duration - HALF } : {}) });
  source.connect(gain); source.start(0, loopable ? HALF + Math.random() * 6 : 0);
  loops[name] = gain;
  return gain;
}

/**
 * Sur iPhone, l'interrupteur « silencieux » coupe le son des pages web, sauf si la page se déclare comme un lecteur.
 * On ne le fait que si le visiteur a choisi le son ; quand il le coupe, on rend la main à sa musique.
 */
const claim = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* autre navigateur */ } };

async function build() {
  ctx = new AudioContext();
  ctx.resume(); // tout de suite, tant que le clic du visiteur compte
  master = new GainNode(ctx, { gain: 0 });
  const limit = new DynamicsCompressorNode(ctx, { threshold: -14, knee: 10, ratio: 5, attack: 0.004, release: 0.22 });
  tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: 18000, Q: 0.4 });
  dry = new GainNode(ctx); wet = new GainNode(ctx, { gain: 0.12 });
  const room = new ConvolverNode(ctx, { buffer: cavern() });
  const rumble = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 38 });
  dry.connect(rumble); wet.connect(room).connect(rumble);
  rumble.connect(limit).connect(master).connect(ctx.destination);
  tone.connect(dry);
  // Les vagues d'abord, pour entendre quelque chose tout de suite ; le reste arrive derrière.
  start('waves', seamless(await file('waves'), 3)).connect(tone);
  ready = true;
  const [wind, deep, pad, dust, all] = await Promise.all(['wind', 'deep', 'pad', 'dust', 'hits'].map(file));
  start('wind', wind, true).connect(tone);
  for (const [name, buffer] of [['deep', deep], ['pad', pad], ['dust', dust]]) start(name, buffer, true).connect(dry);
  // Le souffle du défilement : le même vent, filtré, dont le volume suit la vitesse.
  const band = new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 500, Q: 0.6 });
  rush = { gain: start('rush', wind, true), band };
  rush.gain.connect(band).connect(dry); delete loops.rush;
  hits = all;
}

let building;
export async function toggleSound(state) {
  on = state;
  if (on) claim('playback'); // avant de lancer le son
  if (on) await (building ??= build().catch((err) => { building = null; ctx?.close(); ctx = null; ready = false; throw err; }));
  if (!ctx) return;
  if (on) await ctx.resume();
  master.gain.setTargetAtTime(on ? 0.9 : 0, ctx.currentTime, on ? 0.6 : 0.12);
  if (!on) setTimeout(() => { if (!on) { ctx.suspend(); claim('auto'); } }, 700);
}
// L'onglet n'est plus visible : silence.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
});

// Un appel ou une alarme a pu couper le son : le prochain toucher le relance.
addEventListener('pointerdown', () => { if (on && ctx && !document.hidden && ctx.state !== 'running') ctx.resume(); });

const last = {};
/** Joue un bruitage. gain, rate : hauteur, pan : de -1 à 1, echo : part de réverbération, dull : fréquence de coupure, gap : temps mini entre deux. */
export function hit(name, { gain = 1, rate = 1, pan = 0, echo = 0.15, dull = 0, delay = 0, gap = 0.03, exact = false } = {}) {
  if (!on || !hits || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (now - (last[name] ?? -9) < gap) return;
  last[name] = now + delay;
  const takes = HITS[name], [at, length] = takes[Math.floor(Math.random() * takes.length)];
  const source = new AudioBufferSourceNode(ctx, { buffer: hits, playbackRate: exact ? rate : rate * (0.94 + Math.random() * 0.12) });
  const level = new GainNode(ctx, { gain: gain * (0.85 + Math.random() * 0.3) }), side = new StereoPannerNode(ctx, { pan: Math.max(-1, Math.min(1, pan)) });
  let from = source;
  if (dull) { from = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: dull }); source.connect(from); }
  from.connect(level).connect(side); side.connect(dry);
  if (echo) { const send = new GainNode(ctx, { gain: echo * 6 }); side.connect(send).connect(wet); }
  source.start(now + delay, at, length);
}

const D4 = 293.66;
/** Une note de piano feutré. f : fréquence en hertz. */
export const note = (f, options = {}) => hit('felt', { gain: 0.3, rate: f / D4, echo: 0.35, exact: true, gap: -9, ...options });

let deepNow = 0;
/** Toucher un objet, dans la mer, sous l'eau ou dans l'inventaire. */
export function touch(item, pan = 0, clean = false) {
  const name = MATTER[item] ?? 'plastic', heavy = name === 'container' || name === 'drum';
  hit(name, { gain: clean ? 0.7 : heavy ? 0.6 : 0.75, pan, echo: clean ? 0.05 : 0.15 + deepNow * 0.5, dull: deepNow > 0.5 ? 900 : 0, gap: 0.08 });
  if (!clean) hit(deepNow > 0.5 ? 'bubbles' : 'drop', { gain: 0.5, pan, delay: 0.05, echo: 0.2, gap: 0.2 });
}
/** Un objet se pose au fond : on ne l'entend que de loin, à travers l'eau. */
export function land(matter, x, size) {
  hit(matter, { gain: 0.2 + Math.min(0.3, size / 500), rate: 0.72, pan: (x - 0.5) * 1.5, echo: 0.55, dull: 650, gap: 0.12 });
  if (Math.random() < 0.3) hit('bubbles', { gain: 0.14, pan: (x - 0.5) * 1.5, delay: 0.1, echo: 0.4, dull: 1800, gap: 0.6 });
}

let was = null, wasStep = 0, speed = 0, clock = 0, nextBubble = 4;
/**
 * À appeler à chaque image.
 * t : position dans l'histoire ; v : vitesse de défilement en pixels par seconde ; dt : durée de l'image ;
 * sink : 0 sur la page « Et maintenant ? », 1 tout au fond, null avant la fin du site.
 */
export function mix(t, v, dt, sink) {
  if (!ready || !on) { was = null; return; }
  const now = ctx.currentTime;
  speed += (Math.min(1, Math.abs(v) / 3200) - speed) * (1 - Math.exp(-dt * 6));
  const under = sink === null ? range(t, 3.02, 3.17) * (1 - range(t, 5.72, 5.95)) : range(sink, 0.15, 0.7);
  deepNow = under;
  clock += dt;
  if (clock > 0.05) {
    clock = 0;
    const set = (param, value, lag = 0.18) => param.setTargetAtTime(value, now, lag);
    for (const [name, gain] of Object.entries(loops)) {
      let level = track(t, MIX[name]);
      if (sink !== null) level = { waves: 0.3 * (1 - range(sink, 0.1, 0.6)), wind: 0.04 * (1 - range(sink, 0, 0.4)), deep: 0.75 * range(sink, 0.2, 0.8), pad: 0.12 + 0.45 * range(sink, 0.3, 0.9), dust: 0 }[name];
      else if (name === 'waves') level = Math.max(level, 0.28 * range(t, 6.45, 6.95)); // la mer revient sur la page blanche
      set(gain.gain, level, 0.3);
    }
    set(tone.frequency, 17000 * (1 - under) ** 3 + 280, 0.1);
    set(wet.gain, 0.1 + 0.16 * under);
    if (rush) { set(rush.gain.gain, speed ** 1.4 * (0.24 - 0.04 * under), 0.08); set(rush.band.frequency, (240 + 1500 * speed) * (1 - 0.6 * under), 0.1); }
  }

  /* Moments : on ne joue que si on vient de les franchir en défilant, pas après un saut. */
  if (was !== null && Math.abs(t - was) < 0.5 && sink === null) {
    const down = (at) => was < at && t >= at, up = (at) => was > at && t <= at;
    if (down(3.04)) hit('plunge', { gain: 0.95, echo: 0.3, gap: 1.5 });
    if (up(3.1)) { hit('rise', { gain: 0.5, echo: 0.1, gap: 1.5 }); hit('drop', { gain: 0.5, delay: 0.5 }); }
    if (down(0.72) || down(3.64) || down(5.3)) hit('swell', { gain: 0.55, echo: 0.35, gap: 2 });
    if (down(3.66)) hit('container', { gain: 0.3, rate: 0.6, echo: 0.8, dull: 400, delay: 0.5, gap: 4 });
    if (down(5.74) || up(5.9)) hit('breath', { gain: 0.35, echo: 0.2, gap: 2 });
    // Les 100 objets : un accord qui s'ouvre, puis une note par groupe, d'autant plus grave que le groupe est grand.
    const step = t < 2.12 || t > 2.95 ? 0 : t < 2.24 ? 1 : t < 2.48 ? 2 : t < 2.7 ? 3 : 4;
    if (step && step !== wasStep) {
      if (step === 1) [146.83, 220, 293.66, 440].forEach((f, i) => note(f, { gain: 0.24 - i * 0.03, delay: i * 0.16, pan: i * 0.15 - 0.2 }));
      if (step === 2) note(440, { gain: 0.26, pan: 0.2 });
      if (step === 3) note(349.23, { gain: 0.28, pan: 0.2 });
      if (step === 4) [73.42, 146.83, 220].forEach((f, i) => note(f, { gain: 0.42 - i * 0.12, delay: i * 0.05 }));
    }
    wasStep = step;
  }
  was = t;

  /* Sous l'eau, quelques bulles de temps en temps. */
  if (under > 0.8) { nextBubble -= dt; if (nextBubble < 0) { nextBubble = 5 + Math.random() * 9; hit('bubbles', { gain: 0.16, pan: Math.random() * 1.6 - 0.8, echo: 0.5, dull: 1400 }); } }
}

const FALL = [440, 392, 349.23, 293.66, 220, 146.83];
/** Un objet de la frise finit de se décomposer : un souffle, et une note plus basse que la précédente. */
export function vanish(i) {
  hit('breath', { gain: 0.26, pan: (i / 5 - 0.5) * 1.2, echo: 0.3, gap: 0.25 });
  note(FALL[i], { gain: 0.2, pan: (i / 5 - 0.5) * 0.8, delay: 0.08, echo: 0.6 });
}
/** Un geste choisi à la fin du site : une note qui monte à chaque fois. */
export const chosen = (n) => note([293.66, 349.23, 392, 440, 523.25, 587.33, 698.46, 783.99, 880][Math.min(8, n - 1)], { gain: 0.26, echo: 0.3 });
