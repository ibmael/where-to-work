/* The opening: Riyadh drawn from its companies and its metro, each in its real place, and a light that looks among them.
   The press on the button also lets the browser play sound, so the opening itself is heard. */
import { T, LANG, RTL } from './lang.js';
import { sound } from './sound.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
  HOP = 1500,
  DRAW = 1900,
  DIVE = 1100;
const COLOURS = {
  technology: '#6f97ff',
  'real-estate': '#35b98a',
  construction: '#f08a3c',
  finance: '#a97bf0',
  business: '#35b3d0',
  industry: '#c9a93a',
  consumer: '#ef6a9a',
};
/** After a change of language the page returns to where it was, without the opening. Someone who forgot a password comes straight to it. */
const skip = !!sessionStorage.getItem('wtw-back') || new URLSearchParams(location.search).has('forgot'),
  el = document.createElement('div');
let open = () => {};
export const started = new Promise(done => (open = done));
if (skip) open(false);
else {
  el.className = 'splash';
  el.innerHTML = `<canvas aria-hidden="true"></canvas><div class="reel"><strong>Where<em>To</em>Work</strong><h1>${T('شغلك الجاي')}<span>${T('نقطة من دول')}</span></h1><p role="status">${T('بنرسم الرياض من شركاتها…')}</p><button class="enter" disabled>${T('لحظة…')}</button>${sound.on ? '' : `<button class="unmute">${T('الصوت مقفول. شغّله')}</button>`}<small>${T('من عمل إبراهيم الغندور')} <a href="privacy.html">${T('الخصوصية')}</a></small></div>`;
  document.body.append(el);
  const muted = el.querySelector('.unmute');
  if (muted)
    muted.onclick = () => {
      sound.on = true;
      sound.wake();
      sound.play('sent');
      muted.remove();
    };
}
const button = el.querySelector('.enter'),
  say = el.querySelector('p');

/** Draws the city until the visitor goes in. Resolves to a function that dives into the lit company. */
const city = async cv => {
  const [data, lines] = await Promise.all(['snapshot.json', 'metro.json'].map(f => fetch(f).then(r => r.json())));
  const parent = new Map(data.categories.map(c => [c.slug, c.parentSlug ?? c.slug])),
    g = cv.getContext('2d'),
    squeeze = Math.cos((24.71 * Math.PI) / 180);
  const flat = ([x, y]) => [(x - 46.69) * squeeze, 24.712 - y];
  const dots = data.companies.map(c => ({
    at: flat([c.longitude, c.latitude]),
    name: c.name[LANG] || c.name.en || c.name.ar,
    colour: COLOURS[parent.get(c.category.slug)] ?? '#94a09b',
  }));
  for (const d of dots) d.far = Math.min(1, Math.hypot(...d.at) / 0.16);
  const tracks = lines.map(l => ({ colour: l.color, at: l.stops.map(s => flat(s.at)) }));
  // Only companies near the middle are lit, so that their names stay on the screen.
  const near = dots.filter(d => Math.abs(d.at[0]) < 0.075 && Math.abs(d.at[1]) < 0.07 && d.name.length < 30);
  let w,
    h,
    s,
    ox,
    oy,
    frame,
    lit = near[0],
    last = near[0],
    hop = -1,
    dive = 0;
  const began = performance.now(),
    smooth = t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const size = () => {
    const r = Math.min(2, devicePixelRatio);
    w = innerWidth;
    h = innerHeight;
    cv.width = w * r;
    cv.height = h * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    const phone = w <= 760;
    s = phone ? Math.min(w / 0.24, (h * 0.56) / 0.25) : Math.min((w * 0.56) / 0.25, h / 0.25);
    ox = phone ? w / 2 : w * (RTL ? 0.34 : 0.66);
    oy = phone ? h * 0.31 : h / 2;
    if (calm) draw(began + 1e5);
  };
  const draw = now => {
    const t = Math.max(0, now - began),
      k = Math.floor(Math.max(0, t - DRAW) / HOP);
    if (!dive && t > DRAW && k !== hop) {
      hop = k;
      last = lit;
      if (k || !calm) lit = near[(k * 37 + 11) % near.length];
    }
    const u = dive ? Math.min(1, (now - dive) / DIVE) : 0,
      z = 1 + 26 * u ** 3,
      go = smooth(Math.min(1, Math.max(0, (t - DRAW - hop * HOP) / 520))),
      x = last.at[0] + (lit.at[0] - last.at[0]) * go,
      y = last.at[1] + (lit.at[1] - last.at[1]) * go;
    // While diving, the lit company stays under the eye and moves to the middle of the screen.
    const cx = ox + x * s + (w / 2 - ox - x * s) * smooth(u),
      cy = oy + y * s + (h / 2 - oy - y * s) * smooth(u),
      put = ([a, b]) => [cx + (a - x) * s * z, cy + (b - y) * s * z];
    g.clearRect(0, 0, w, h);
    g.lineWidth = 2 * Math.min(4, z);
    g.lineJoin = g.lineCap = 'round';
    for (const l of tracks) {
      const n = (l.at.length - 1) * Math.min(1, t / DRAW);
      g.globalAlpha = 0.55 * (1 - u);
      g.strokeStyle = l.colour;
      g.beginPath();
      for (let q = 0; q <= n; q++) g.lineTo(...put(l.at[q]));
      const q = Math.floor(n),
        rest = n - q;
      if (rest && l.at[q + 1])
        g.lineTo(
          ...put([
            l.at[q][0] + (l.at[q + 1][0] - l.at[q][0]) * rest,
            l.at[q][1] + (l.at[q + 1][1] - l.at[q][1]) * rest,
          ]),
        );
      g.stroke();
    }
    for (const d of dots) {
      const a = Math.min(1, Math.max(0, (t / DRAW - d.far * 0.75) * 4));
      if (!a) continue;
      const [px, py] = put(d.at),
        glow = Math.max(0, 1 - Math.hypot(d.at[0] - x, d.at[1] - y) / 0.02) * (t > DRAW);
      g.globalAlpha = a * (0.72 + 0.28 * glow) * (1 - u * 0.6);
      g.fillStyle = d.colour;
      g.beginPath();
      g.arc(px, py, ((w > 760 ? 2.7 : 2) + 1.6 * (1 - a) * 3 + 1.4 * glow) * Math.min(5, z ** 0.5), 0, 7);
      g.fill();
    }
    if (t > DRAW) {
      const r = ((t - DRAW) % HOP) / HOP;
      g.strokeStyle = g.fillStyle = '#d6f74c';
      if (!calm) {
        g.globalAlpha = (1 - r) * 0.8;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(cx, cy, 8 + 34 * r, 0, 7);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(cx, cy, 6.5 + 60 * u ** 2, 0, 7);
      g.fill();
      if (go === 1 && !dive) {
        g.font = "600 15px 'IBM Plex Sans Arabic', sans-serif";
        g.textAlign = 'center';
        g.direction = RTL ? 'rtl' : 'ltr';
        const wide = g.measureText(lit.name).width / 2 + 12,
          tx = Math.min(w - wide - 8, Math.max(wide + 8, cx));
        g.beginPath();
        g.roundRect(tx - wide, cy - 48, wide * 2, 30, 9);
        g.fill();
        g.fillStyle = '#10140a';
        g.fillText(lit.name, tx, cy - 28);
      }
    }
    if (!calm && el.isConnected && !document.hidden) frame = requestAnimationFrame(draw);
  };
  const resume = () => {
    cancelAnimationFrame(frame);
    if (el.isConnected && !document.hidden) calm ? draw(began + 1e5) : (frame = requestAnimationFrame(draw));
  };
  size();
  resume();
  addEventListener('resize', size);
  document.addEventListener('visibilitychange', resume);
  document.fonts.ready.then(resume);
  return {
    dive: () => (dive = performance.now()),
    stop: () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', size);
      document.removeEventListener('visibilitychange', resume);
    },
  };
};
const drawn = skip ? null : city(el.querySelector('canvas')).catch(() => null);

export const ready = line => {
  if (skip) return;
  button.disabled = false;
  button.textContent = T('افتح الخريطة');
  say.textContent = line;
  el.classList.add('ready');
  button.focus({ preventScroll: true });
  button.onclick = async () => {
    button.onclick = null;
    sound.wake();
    sound.play('action');
    el.classList.add('leaving');
    const c = await Promise.race([drawn, null]);
    if (!calm) {
      c?.dive();
      await new Promise(r => setTimeout(r, DIVE * 0.72));
    }
    open(true);
    el.classList.add('gone');
    setTimeout(
      () => {
        el.remove();
        c?.stop();
      },
      calm ? 0 : 700,
    );
  };
};
export const failed = () => {
  if (skip) return;
  button.textContent = T('حدّث الصفحة');
  say.textContent = T('الصفحة ما حمّلتش.');
  button.disabled = false;
  button.onclick = () => location.reload();
};
