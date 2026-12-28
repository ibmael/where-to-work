/* Choosing a field: its companies light up in a wave from the middle of the field, the others sink, and the camera goes where the field is. */
import { fc, ft, metres } from './geo.js';
import { calm, play } from './motion.js';

const BANDS = 8,
  TIME = 2100,
  WAIT = 0.36,
  clamp = x => Math.min(1, Math.max(0, x)),
  ease = x => 1 - (1 - x) ** 3;
const middle = (list, share) => list[Math.min(list.length - 1, Math.floor(list.length * share))];

/** The box around most of the companies, so that one far away does not pull the camera out. */
const box = list => {
  const x = list.map(c => c.at[0]).sort((a, b) => a - b),
    y = list.map(c => c.at[1]).sort((a, b) => a - b),
    cut = list.length > 12 ? 0.08 : 0;
  return {
    bounds: [
      [middle(x, cut), middle(y, cut)],
      [middle(x, 1 - cut), middle(y, 1 - cut)],
    ],
    centre: [middle(x, 0.5), middle(y, 0.5)],
  };
};

/** `before` is the layer that the wave is drawn under. */
export function wave({ m, before, paint }) {
  let turn = 0;
  const ids = [];
  m.addSource('wave', { type: 'geojson', data: fc([]) });
  m.addSource('front', { type: 'geojson', data: fc([]) });
  // One layer for each band: moving a whole layer is cheap, while moving points one by one would rebuild the map's data on every frame.
  for (let band = 0; band < BANDS; band++)
    for (const stays of [false, true]) {
      const id = `wave${band}${stays}`;
      ids.push([id, band, stays]);
      m.addLayer(
        {
          id,
          type: 'circle',
          source: 'wave',
          filter: ['all', ['==', ['get', 'band'], band], ['==', ['get', 'stays'], stays]],
          paint: {
            'circle-color': ['get', 'color'],
            'circle-stroke-color': '#fff',
            'circle-opacity': 0,
            'circle-stroke-opacity': 0,
            'circle-stroke-width': 1.5,
          },
        },
        before,
      );
    }
  m.addLayer(
    {
      id: 'front',
      type: 'circle',
      source: 'front',
      paint: {
        'circle-radius': 0,
        'circle-opacity': 0,
        'circle-stroke-width': 3,
        'circle-stroke-opacity': 0,
        'circle-pitch-alignment': 'map',
      },
    },
    ids[0][0],
  );
  m.addLayer(
    {
      id: 'glow',
      type: 'circle',
      source: 'p',
      paint: {
        'circle-color': '#fff',
        'circle-blur': 1,
        'circle-opacity': 0,
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 11, 15, 24],
      },
    },
    'p',
  );
  /** While a field is chosen the photo steps back and its companies glow in the field's colour. */
  const lit = (colour, time = 700) => {
    paint('aerial', { 'raster-brightness-max': colour ? 0.5 : 0.93 }, calm ? 0 : time);
    if (colour) paint('glow', { 'circle-color': colour });
    paint('glow', { 'circle-opacity': colour ? 0.75 : 0 }, calm ? 0 : time);
  };
  const seen = (on, time = 0) => {
    paint('p', { 'circle-opacity': on, 'circle-stroke-opacity': on }, time);
    paint('n', { 'icon-opacity': on, 'text-opacity': on }, time);
  };
  const size = k => ['interpolate', ['linear'], ['zoom'], 10, 3 * k, 15, 6 * k];

  const run = async (from, to, colour, field) => {
    const mine = ++turn;
    if (!to.length) {
      lit(null);
      return seen(1);
    }
    if (calm) lit(field ? colour : null);
    else if (!field) lit(null);
    const { bounds, centre } = box(to);
    m.fitBounds(bounds, {
      padding: 60,
      maxZoom: 14.6,
      pitch: 42,
      bearing: 0,
      duration: calm ? 0 : 1500,
      easing: t => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
    });
    if (calm) return seen(1);
    const was = new Set(from),
      will = new Set(to),
      every = [...new Set([...from, ...to])],
      far = every.map(c => metres(c.at, centre)),
      reach = [...far].sort((a, b) => a - b)[Math.floor(far.length * 0.9)] || 1;
    m.getSource('wave').setData(
      fc(
        every.map((c, x) =>
          ft(
            { type: 'Point', coordinates: c.at },
            {
              color: c.look[0],
              stays: will.has(c),
              band: Math.min(BANDS - 1, Math.floor((far[x] / reach) * (BANDS - 1))),
            },
          ),
        ),
      ),
    );
    m.getSource('front').setData(fc([ft({ type: 'Point', coordinates: centre })]));
    paint('front', { 'circle-stroke-color': colour, 'circle-color': colour });
    const fresh = to.some(c => !was.has(c));
    let hidden = false;
    await play(
      TIME,
      T => {
        if (mine !== turn) return;
        const t = clamp((T - WAIT) / (1 - WAIT));
        if (!hidden) {
          hidden = true;
          seen(0);
          paint('glow', { 'circle-opacity': 0 });
          if (field) paint('aerial', { 'raster-brightness-max': 0.5 }, 900);
        }
        for (const [id, band, stays] of ids) {
          const x = clamp((t * 1.5 - band / BANDS) / 0.5),
            e = ease(x),
            up = stays ? (fresh && from.length < to.length ? e : 1) : 1 - e;
          paint(id, {
            'circle-radius': size(stays ? 1 + 1.3 * Math.sin(Math.PI * x) : 1 - 0.7 * e),
            'circle-opacity': up,
            'circle-stroke-opacity': up,
          });
        }
        paint('front', {
          'circle-radius': 20 + 620 * ease(t),
          'circle-opacity': t ? 0.3 * (1 - t) : 0,
          'circle-stroke-opacity': t ? 0.95 * (1 - t) : 0,
        });
      },
      x => x,
    );
    if (mine !== turn) return;
    seen(1, 0);
    if (field) lit(colour, 500);
    paint('n', { 'icon-opacity': 0, 'text-opacity': 0 });
    requestAnimationFrame(() => paint('n', { 'icon-opacity': 1, 'text-opacity': 1 }, 450));
    for (const [id] of ids) paint(id, { 'circle-opacity': 0, 'circle-stroke-opacity': 0 });
    m.getSource('front').setData(fc([]));
  };
  return { run, lit };
}
