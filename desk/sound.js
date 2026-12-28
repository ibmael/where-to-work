/* Quiet interface sounds: one soft bell-like voice and a breath of air, made in the browser with no recordings. */
import { OWNER } from './owner.js';
/** Steps above D. Every sound keeps to one gentle scale, so that two at once still agree. */
const note = steps => 293.66 * 2 ** (steps / 12);
let hiss = null;

const kit = (ctx, out) => {
  const fade = (t, v, dur, attack) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(.0004, t + dur); g.connect(out); return g; };
  return {
    soft: (steps, t, v = 1, dur = .5) => [[1, .3], [2, .07], [3.01, .025]].forEach(([part, loud], x) => { const o = ctx.createOscillator(), long = dur / (1 + x); o.frequency.value = note(steps) * part; o.connect(fade(t, loud * v, long, .008)); o.start(t); o.stop(t + long); }),
    air: (t, v = 1, dur = .8, from = 400, to = 1100) => { if (!hiss) { hiss = new AudioBuffer({ length: 44100, sampleRate: 44100 }); const d = hiss.getChannelData(0); for (let x = 0; x < d.length; x++) d[x] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.Q.value = .8; b.frequency.setValueAtTime(from, t); b.frequency.linearRampToValueAtTime(to, t + dur); s.connect(b).connect(fade(t, .16 * v, dur, dur * .45)); s.start(t); s.stop(t + dur); },
  };
};
const run = (steps, gap, v = 1, dur = .5) => (k, t) => steps.forEach((s, x) => k.soft(s, t + x * gap, v, dur));

export const SOUNDS = {
  action: (k, t) => { k.air(t, .8, 1.4); run([-12, -5, 0, 4, 7], .16, .8, 1.6)(k, t); },
  tab: run([7], 0, .6, .14),
  field: run([9], 0, .6, .14),
  open: run([0, 7], .08, .8, .4),
  back: run([7, 0], .08, .6, .3),
  fly: (k, t) => k.air(t, 1, 2.2, 300, 900),
  land: run([-5, 0], .07, 1, .7),
  again: run([-5, 0], .07, 1, .7),
  follow: run([0, 4, 7], .07, .7, .45),
  post: run([0, 7], .1, .7, .4),
  tea: run([4, 9], .08, .7, .4),
  unsave: run([4], 0, .5, .25),
  day: run([4, 7], .1, .6, .4),
  night: run([4, 0], .1, .6, .4),
  zoomIn: run([12], 0, .4, .12),
  zoomOut: run([7], 0, .4, .12),
  map: run([2, 7], .08, .6, .3),
  found: run([0, 7], .1, .7, .5),
  metro: run([0, 4], .12, .7, .5),
  horn: run([0, 4], .12, .7, .5),
  go: run([0, 4, 7], .1, .8, .5),
  stop: run([0], 0, .8, .4),
  review: run([0], 0, .7, .4),
  cylinder: run([0], 0, .6, .4),
  sent: run([4, 7, 12], .1, .8, .6),
  /** A letter has left. It climbs with the envelope, then rings a full bright chord as the seal lands, so it cannot be taken for a refusal. */
  delivered: (k, t) => { run([0, 4, 7, 12, 16], .13, .8, .5)(k, t + .1); k.air(t + .5, .5, .8, 500, 1800); [12, 16, 19, 24].forEach((s, x) => k.soft(s, t + 1.24 + x * .025, .62 - x * .09, 1.7)); },
  zaffa: run([0, 4, 7, 12], .12, .9, .9),
  interview: run([0, 4, 7, 12], .12, .9, .9),
  no: run([-3, -8], .16, .9, .5),
  reject: run([0, -5], .16, .7, .5),
  /** Something new waits for you. */
  alert: run([7, 12], .16, 1.1, .8),
  /** The interview is close: the same call, twice. */
  soon: (k, t) => { SOUNDS.alert(k, t); SOUNDS.alert(k, t + .7); }
};

/** The owner's own clips. Each moment has a folder in sounds/, and a clip there takes the place of the sound. */
const MOMENTS = { 'تنبيه جديد': 'alert', 'المقابلة قربت': 'soon', 'أكشن': 'action', 'فتحت شركة': 'open', 'الكاميرا طايرة': 'fly', 'وصلنا للشركة': 'land', 'شركة كلمتها قبل كده': 'again', 'رجعت': 'back', 'الداشبورد': 'follow', 'صفحة الإرسال': 'post', 'اتبعت الإيميل': 'delivered', 'زفة': 'zaffa', 'حصلت مشكلة': 'no', 'رفض': 'reject', 'مقابلة': 'interview', 'حفظت شركة': 'tea', 'طريق المترو': 'metro', 'طريق العربية': 'horn', 'يلا نتحرك': 'go' };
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
