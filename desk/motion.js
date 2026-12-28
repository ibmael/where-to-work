/* Motion that is drawn frame by frame. */
import { i } from './dom.js';

/** The visitor asked for less motion. */
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches || location.search.includes('calm');
/** Runs `step` with an eased 0 to 1 for `time` ms. */
export const play = (time, step, ease = t => 1 - (1 - t) ** 3) =>
  new Promise(done => {
    if (!time) {
      step(1);
      return done();
    }
    const from = performance.now();
    const tick = at => {
      const t = Math.min(1, Math.max(0, (at - from) / time));
      step(ease(t));
      t < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
  });
export const wait = n => new Promise(r => setTimeout(r, n));
/** Sparks and a paper plane, drawn above `root`. */
export const effects = root => {
  const cv = document.createElement('canvas');
  cv.className = 'fx';
  root.append(cv);
  const g = cv.getContext('2d');
  let bits = [],
    last = 0;
  const tick = at => {
    const dt = Math.min(0.04, (at - last) / 1000);
    last = at;
    g.clearRect(0, 0, cv.width, cv.height);
    const d = devicePixelRatio;
    bits = bits.filter(b => (b.life -= dt) > 0);
    for (const b of bits) {
      b.vy += 1500 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += b.spin * dt;
      g.save();
      g.scale(d, d);
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.globalAlpha = Math.min(1, b.life * 3);
      g.fillStyle = b.c;
      g.beginPath();
      g.moveTo(-b.s, b.s * 0.7);
      g.lineTo(b.s, b.s * 0.5);
      g.lineTo(b.s * 0.2, -b.s);
      g.fill();
      g.restore();
    }
    if (bits.length) requestAnimationFrame(tick);
  };
  return {
    burst(x, y, colours, n) {
      if (calm) return;
      const idle = !bits.length;
      if (idle) {
        cv.width = root.clientWidth * devicePixelRatio;
        cv.height = root.clientHeight * devicePixelRatio;
      }
      for (let k = 0; k < n; k++) {
        const a = -Math.PI * (0.08 + 0.84 * Math.random()),
          v = 260 + 520 * Math.random();
        bits.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          r: a,
          spin: 14 * (Math.random() - 0.5),
          s: 4 + 8 * Math.random(),
          c: colours[k % colours.length],
          life: 0.55 + 0.5 * Math.random(),
        });
      }
      if (idle) {
        last = performance.now();
        requestAnimationFrame(tick);
      }
    },
    /** A paper plane that loops once on its way. */
    async plane([x0, y0], [x1, y1]) {
      const el = document.createElement('div');
      el.className = 'plane';
      el.innerHTML = i('Send');
      root.append(el);
      const cx = (x0 + x1) / 2,
        cy = Math.min(y0, y1) - 170;
      let px = x0,
        py = y0;
      await play(
        1250,
        t => {
          const u = 1 - t,
            loop = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.3) / 0.4))),
            a = 2 * Math.PI * Math.min(1, Math.max(0, (t - 0.3) / 0.4));
          const x = u * u * x0 + 2 * u * t * cx + t * t * x1 + 70 * loop * Math.sin(a),
            y = u * u * y0 + 2 * u * t * cy + t * t * y1 + 70 * loop * (Math.cos(a) - 1);
          const r = Math.atan2(y - py, x - px) + Math.PI / 4;
          px = x;
          py = y;
          el.style.transform = `translate(${x}px,${y}px) rotate(${r}rad) scale(${1.5 - 0.7 * t})`;
        },
        t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
      );
      el.remove();
    },
  };
};
