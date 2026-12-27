/* Egyptian sounds for the page's transitions. Everything is synthesised here: no recordings, no known tunes. */
import { OWNER } from './owner.js';
const D = 293.66, note = (steps, base = D) => base * 2 ** (steps / 12);
/** Steps above D. Bayati has the quarter tone between E flat and E; hijaz has the wide step between E flat and F sharp. */
const BAYATI = [0, 1.5, 3, 5, 7, 8, 10, 12], HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12];
const strings = new Map(); let hiss = null;

const kit = (ctx, out) => {
  const gain = (t, v, dur, attack = .002) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0004, t + dur); g.connect(out); return g; };
  const tone = (type, f, t, dur, v, to = f, attack) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + Math.min(dur, .09)); o.connect(gain(t, v, dur, attack)); o.start(t); o.stop(t + dur); };
  const noise = (t, dur, v, kind, f, q = 1) => { if (!hiss) { hiss = new AudioBuffer({ length: 44100, sampleRate: 44100 }); const d = hiss.getChannelData(0); for (let x = 0; x < d.length; x++) d[x] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = hiss; s.loop = true; b.type = kind; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(gain(t, v, dur)); s.start(t, Math.random() * .8); s.stop(t + dur); };
  /** A plucked string (Karplus-Strong), kept after the first time it is made. */
  const pluck = (f, bright, long) => { const key = `${f.toFixed(2)}|${bright}`; if (!strings.has(key)) { const rate = 44100, n = rate / f, size = Math.floor(n - .5), part = n - .5 - size, /* averaging two samples adds half a sample of delay */ buf = new AudioBuffer({ length: Math.floor(rate * long), sampleRate: rate }), d = buf.getChannelData(0), line = new Float32Array(size + 2); let last = 0, p = 0; for (let x = 0; x < line.length; x++) { last += bright * (Math.random() * 2 - 1 - last); line[x] = last; } const mean = line.reduce((a, b) => a + b, 0) / line.length; for (let x = 0; x < line.length; x++) line[x] -= mean;
      const at = back => line[(p - back + line.length * 2) % line.length]; for (let x = 0; x < d.length; x++) { const v = (at(size) * (1 - part) + at(size + 1) + at(size + 2) * part) / 2 * .996; d[x] = v; line[p] = v; p = (p + 1) % line.length; } let top = 0; for (const v of d) top = Math.max(top, Math.abs(v)); for (let x = 0; x < d.length; x++) d[x] = d[x] / top * Math.min(1, (d.length - x) / 2000); strings.set(key, buf); } return strings.get(key); };
  const string = (f, t, v, bright, long, body) => { const s = ctx.createBufferSource(), g = ctx.createGain(), b = ctx.createBiquadFilter(); s.buffer = pluck(f, bright, long); b.type = 'lowpass'; b.frequency.value = body; g.gain.value = v; s.connect(b).connect(g).connect(out); s.start(t); };
  const ping = (parts, base, t, dur, v) => parts.forEach((p, x) => tone('sine', base * p, t, dur / (1 + x * .35), v / (1 + x * .5)));
  const k = {
    dum: (t, v = 1) => { tone('sine', 190, t, .42, .7 * v, 82); tone('triangle', 380, t, .16, .3 * v, 164); noise(t, .03, .4 * v, 'lowpass', 1200); /* the upper part is what a laptop speaker can play */ },
    tak: (t, v = 1) => { noise(t, .07, .75 * v, 'bandpass', 3100, 1.1); tone('triangle', 920, t, .06, .3 * v, 640); },
    riq: (t, v = 1) => { noise(t, .11, .3 * v, 'highpass', 7200); ping([1, 1.34, 1.71], 5200, t, .13, .07 * v); },
    sagat: (t, v = 1) => { ping([1, 1.012, 1.52, 2.17, 2.74], 2350, t, .75, .17 * v); noise(t, .02, .2 * v, 'highpass', 5000); },
    oud: (f, t, v = 1) => { string(f, t, .5 * v, .42, 1.3, 2400); string(f * 1.003, t + .006, .32 * v, .42, 1.3, 2400); },
    qanun: (f, t, v = 1) => string(f, t, .42 * v, .9, 1.1, 7000),
    tea: (t, v = 1) => ping([1, 1.51, 2.32], 2900, t, .34, .22 * v),
    cylinder: (t, v = 1) => { ping([1, 1.63, 2.41, 3.37, 4.6], 640, t, .6, .25 * v); noise(t, .02, .4 * v, 'bandpass', 2600); },
    bell: (t, v = 1) => { for (let x = 0; x < 5; x++) ping([1, 2.01, 2.74], 1900, t + x * .045, .3, .13 * v); },
    /** Reed: two saws through the vowel-like resonance of a mizmar, or of a microbus horn. */
    reed: (f, t, dur, v = 1, from = f) => { const b = ctx.createBiquadFilter(), g = ctx.createGain(); b.type = 'bandpass'; b.frequency.value = 1500; b.Q.value = .9; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .018); g.gain.setValueAtTime(.3 * v, t + dur - .03); g.gain.linearRampToValueAtTime(0, t + dur); for (const u of [1, 1.006]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(from * u, t); o.frequency.linearRampToValueAtTime(f * u, t + .04); o.connect(b); o.start(t); o.stop(t + dur); } b.connect(g).connect(out); },
    ney: (steps, t, beat, v = 1) => { const o = ctx.createOscillator(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), end = t + steps.length * beat + .25; o.type = 'sine'; w.frequency.value = 5.2; wg.gain.value = 5; w.connect(wg).connect(o.frequency); steps.forEach((s, x) => (x ? o.frequency.setTargetAtTime(note(s), t + x * beat, .025) : o.frequency.setValueAtTime(note(s), t))); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * v, t + .07); g.gain.setValueAtTime(.3 * v, end - .25); g.gain.linearRampToValueAtTime(0, end); o.connect(g).connect(out); for (const x of [o, w]) { x.start(t); x.stop(end); } noise(t, end - t, .07 * v, 'bandpass', 1900, 2); }
  };
  /** One letter for each step: D dum, T tak, k a soft tak, s finger cymbals, r riq, a dot is silence. */
  /** A film orchestra in one line: detuned saws, softened, with a slow swell and a little vibrato. */
  k.strings = (steps, t, dur, v = 1, swell = .03) => steps.forEach(s => { const b = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(); b.type = 'lowpass'; b.frequency.value = 2600; w.frequency.value = 6; wg.gain.value = 4; w.connect(wg); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13 * v, t + swell); g.gain.setValueAtTime(.13 * v, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur); for (const u of [.994, 1, 1.007]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = note(s) * u; wg.connect(o.detune); o.connect(b); o.start(t); o.stop(t + dur); } w.start(t); w.stop(t + dur); b.connect(g).connect(out); });
  /** The comic trombone: one breath that slides from a note to another. */
  k.slide = (from, to, t, dur, v = 1) => { const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(note(from, D / 2), t); o.frequency.setValueAtTime(note(from, D / 2), t + dur * .25); o.frequency.exponentialRampToValueAtTime(note(to, D / 2), t + dur * .9); b.type = 'lowpass'; b.frequency.setValueAtTime(500, t); b.frequency.linearRampToValueAtTime(1900, t + dur * .3); b.frequency.linearRampToValueAtTime(600, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42 * v, t + .04); g.gain.setValueAtTime(.42 * v, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur); o.connect(b).connect(g).connect(out); o.start(t); o.stop(t + dur); };
  k.clap = t => { noise(t, .05, 1, 'bandpass', 1500, .7); noise(t + .012, .09, .8, 'bandpass', 2600, .8); tone('triangle', 420, t, .08, .6, 210); };
  k.beat = (line, t, step, v = 1) => [...line].forEach((c, x) => { const at = t + x * step; if (c === 'D') k.dum(at, v); if (c === 'T') k.tak(at, v); if (c === 'k') k.tak(at, .4 * v); if (c === 's') k.sagat(at, v); if (c === 'r') k.riq(at, v); });
  return k;
};

export const SOUNDS = {
  again: (k, t) => SOUNDS.land(k, t),
  interview: (k, t) => SOUNDS.zaffa(k, t),
  reject: (k, t) => SOUNDS.no(k, t),
  /** The clapper, then a spy theme written for this page: low twang in hijaz, brass stabs, brushes. */
  action: (k, t) => { k.clap(t); const at = t + .4, s = .16, twang = (n, x, v = 1) => { k.qanun(note(n - 12), at + x * s, v); k.oud(note(n - 24), at + x * s, .8 * v); };
    [[0, 0], [0, 3], [4, 4], [1, 6], [0, 8], [-2, 11], [-4, 12], [-5, 14], [0, 16], [5, 19], [4, 20], [1, 22]].forEach(([n, x]) => twang(n, x, 1));
    for (let x = 0; x < 24; x++) k.riq(at + x * s, x % 2 ? .35 : .8); k.beat('D.....D.D.....D.D.....DT', at, s, .8);
    [[[-12, 1, 5, 8], 7, .13], [[-12, 0, 4, 7], 15, .13], [[-12, 1, 5, 8, 13], 21, .13], [[-12, 1, 5, 8, 13], 22.5, .13]].forEach(([c, x, d]) => { k.strings(c, at + x * s, d, .8, .01); k.reed(note(c.at(-1)), at + x * s, d, .4); });
    k.strings([-24, -12, 0, 4, 10, 13], at + 24 * s, 1.9, .65, .02); k.dum(at + 24 * s, .7); k.sagat(at + 24 * s); twang(12, 24, .8); },
  tab: (k, t) => k.beat('Tk', t, .07, 1.2),
  field: (k, t) => k.beat('rrT', t, .07, 1.2),
  /** The big discovery: two short chords and a long one. */
  open: (k, t) => { k.strings([-12, 0, 3], t, .16); k.dum(t, .8); k.strings([-12, 0, 3], t + .2, .16); k.dum(t + .2, .8); k.strings([-11, 1, 4, 13], t + .4, .85, 1.15); k.dum(t + .4, 1.1); },
  back: (k, t) => { k.slide(7, 5, t, .2, .8); k.slide(5, -4, t + .22, .5); },
  /** The chase: running strings over a fast tabla. */
  fly: (k, t) => { [0, 0, 1, 0, 4, 0, 1, 0, 5, 0, 4, 0, 7, 5, 4, 1].forEach((s, x) => k.strings([s - 12, s], t + x * .15, .14, .75 + x * .03, .01)); k.beat('D.TkD.TkD.TkD.TkD.TkD.TkD.TkDTDT', t, .075, .7); },
  land: (k, t) => { k.dum(t, .95); k.sagat(t + .02, 1.3); k.strings([-12, 0, 4, 7], t, .55, 1.2, .01); k.beat('kkT', t + .3, .08); },
  follow: (k, t) => [...HIJAZ, 13, 16].forEach((s, x) => k.qanun(note(s), t + x * .042, .55 + x * .05)),
  /** Something new waits for you: a doorbell and three rising notes. */
  alert: (k, t) => { k.bell(t, 1.8); k.bell(t + .26, 1.8); [0, 4, 7].forEach((n, x) => k.qanun(note(n), t + .55 + x * .13, 1.3)); },
  /** The interview is close: a drum that hurries, then the bell. */
  soon: (k, t) => { [0, .34, .62, .84, 1, 1.12].forEach((x, n) => { k.dum(t + x, .7); k.qanun(note([0, 1, 4, 5, 7, 8][n] - 12), t + x, 1.2); }); k.strings([-12, 0, 4, 7], t + 1.3, 1, .7, .02); k.bell(t + 1.3, 2); k.bell(t + 1.62, 2); },
  post: (k, t) => { k.bell(t, 2); k.bell(t + .34, 1.7); },
  tea: (k, t) => [0, .1, .2, .34].forEach((s, x) => k.tea(t + s, x === 3 ? 1 : .6)),
  unsave: (k, t) => k.tea(t, .6),
  day: (k, t) => { k.sagat(t, .7); k.ney([0, 3, 7], t, .13); },
  night: (k, t) => k.ney([7, 5, 1.5, 0], t, .15, .9),
  zoomIn: (k, t) => [0, 7].forEach((s, x) => k.qanun(note(s, D * 2), t + x * .06, .8)),
  zoomOut: (k, t) => [7, 0].forEach((s, x) => k.qanun(note(s, D * 2), t + x * .06, .8)),
  map: (k, t) => { k.dum(t, .6); k.riq(t + .09); k.riq(t + .18, .7); },
  metro: (k, t) => { [7, 3, 0].forEach((s, x) => k.qanun(note(s, D * 2), t + x * .17)); k.beat('k.k.k.k.k.k.', t + .5, .07, .8); },
  horn: (k, t) => { [[0, .09], [.13, .09], [.26, .26]].forEach(([at, dur]) => { k.reed(440, t + at, dur, .8); k.reed(554, t + at, dur, .6); }); },
  go: (k, t) => { SOUNDS.horn(k, t); k.beat('D.TkD.T.', t + .6, .09); },
  stop: (k, t) => { k.dum(t); k.dum(t + .16, .7); },
  found: (k, t) => { k.tea(t); k.sagat(t + .1, .6); },
  review: (k, t) => k.beat('D.D.T', t, .09),
  cylinder: (k, t) => [0, .14, .28, .52].forEach((s, x) => k.cylinder(t + s, x === 3 ? 1 : .7)),
  sent: (k, t) => { k.beat('D.TkT', t, .08); k.sagat(t + .4); },
  no: (k, t) => { [[3, 3, .24], [2, 2, .24], [1, 1, .24], [0, -5, .8]].forEach(([a, b, dur], x) => k.slide(a, b, t + x * .27, dur, 1.1)); },
  zaffa: (k, t) => { const s = .105, line = 'D.kkT.kkD.T.T...'; k.beat(line + line, t, s); k.beat('s...s...s.s.s...s...s...s.s.s...', t, s, .45); [[0, 0, 3], [4, 3, 1], [6, 5, 2], [8, 3, 2], [10, 1.5, 2], [12, 0, 4], [16, 3, 3], [20, 5, 1], [22, 7, 2], [24, 5, 1], [25, 3, 1], [26, 1.5, 2], [28, 0, 4]].forEach(([at, n, long]) => k.reed(note(n, D * 1.5), t + at * s, long * s * .92, .6)); }
};

/** The owner's own clips. Each moment has a folder in sounds/, and a clip there takes the place of the sound. */
const MOMENTS = { 'تنبيه جديد': 'alert', 'المقابلة قربت': 'soon', 'أكشن': 'action', 'فتحت شركة': 'open', 'الكاميرا طايرة': 'fly', 'وصلنا للشركة': 'land', 'شركة كلمتها قبل كده': 'again', 'رجعت': 'back', 'الداشبورد': 'follow', 'صفحة الإرسال': 'post', 'اتبعت الإيميل': 'sent', 'زفة': 'zaffa', 'حصلت مشكلة': 'no', 'رفض': 'reject', 'مقابلة': 'interview', 'حفظت شركة': 'tea', 'طريق المترو': 'metro', 'طريق العربية': 'horn', 'يلا نتحرك': 'go' };
const clips = new Map(), LONGEST = 7;
/** Decoded before the first press, so that the opening can use a clip too. */
const load = async () => { const c = new OfflineAudioContext(2, 1, 44100), links = async path => [...(await fetch(path).then(r => (r.ok ? r.text() : '')).catch(() => '')).matchAll(/href="([^"]+)"/g)].map(x => x[1]);
  for (const dir of await links('sounds/')) { const name = MOMENTS[decodeURIComponent(dir).replace(/\/$/, '')]; if (!name) continue;
    const found = await Promise.all((await links('sounds/' + dir)).filter(f => /\.(mp3|wav|ogg|m4a)$/i.test(f)).map(f => fetch('sounds/' + dir + f).then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).catch(() => console.warn('This clip could not be read:', decodeURIComponent(dir + f)))));
    if (found.some(Boolean)) clips.set(name, found.filter(Boolean)); } };
if (OWNER) load();

/** Muting lasts for this visit only, so that one old press never leaves the page silent for good. */
const MUTED = 'wtw-muted';
let ctx = null, master = null, on = !sessionStorage.getItem(MUTED); const playing = new Map();
export const sound = {
  get on() { return on; },
  /** The page sets this to show the state of the sound wherever it was changed. */
  changed: () => {},
  set on(v) { on = v; if (v) sessionStorage.removeItem(MUTED); else sessionStorage.setItem(MUTED, '1'); sound.changed(v); if (!v) for (const n of playing.keys()) sound.stop(n); },
  /** Browsers allow sound only after the visitor touches the page, so this runs on every press. */
  wake() { if (!on) return; if (!ctx) { ctx = new AudioContext(); master = ctx.createDynamicsCompressor(); master.threshold.value = -10; master.ratio.value = 10; const g = ctx.createGain(); g.gain.value = .78; master.connect(g).connect(ctx.destination); } if (ctx.state !== 'running') ctx.resume().catch(() => {}); },
  /** True when the owner put a clip for this moment. */
  has: name => clips.has(name),
  play(name) { if (!on || !ctx) return; sound.stop(name); const out = ctx.createGain(); out.connect(master); playing.set(name, out); (sound.log ??= []).push(name); if (sound.log.length > 40) sound.log.shift(); const own = clips.get(name), clip = own?.[Math.floor(Math.random() * own.length)]; if (clip) { const s = ctx.createBufferSource(); s.buffer = clip; s.connect(out); s.start(); if (clip.duration > LONGEST) out.gain.setTargetAtTime(0, ctx.currentTime + LONGEST - .5, .15); } else SOUNDS[name](kit(ctx, out), ctx.currentTime + .02); setTimeout(() => { if (playing.get(name) === out) playing.delete(name); out.disconnect(); }, LONGEST * 1000 + 500); },
  stop(name) { const out = playing.get(name); if (!out) return; playing.delete(name); out.gain.setTargetAtTime(0, ctx.currentTime, .03); },
  /** For checking: the sound as samples, without a speaker. */
  async render(name, seconds = 4.5) { const c = new OfflineAudioContext(1, 44100 * seconds, 44100); SOUNDS[name](kit(c, c.destination), 0); return (await c.startRendering()).getChannelData(0); }
};
