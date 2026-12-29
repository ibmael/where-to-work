/* The aerial map with its companies, names and routes. */
import * as gl from '../lib/maplibre-gl.mjs';
import { aerial, base, make, ready, tint } from '../basemap.js';
import { all } from '../companies.js';
import { mails } from '../contacts.js';
import { $ } from '../dom.js';
import { fc, ft } from '../geo.js';
import { RTL } from '../lang.js';
import { calm } from '../motion.js';
import { ACCENT } from './shared.js';

/** A pill that stretches around a name. With a tail it is an arrow that points down at the company; only the sides stretch, so the arrow keeps its shape. */
const pill = (fill, edge, tail = 0) => {
  const r = 3,
    w = 60 * r,
    h = (34 + tail) * r,
    cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.shadowColor = 'rgba(0,0,0,.45)';
  g.shadowBlur = 5 * r;
  g.shadowOffsetY = 1.5 * r;
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(5 * r, 4 * r, w - 10 * r, 24 * r, 11 * r);
  if (tail) {
    const y = 27 * r;
    g.moveTo(w / 2 - 8 * r, y);
    g.lineTo(w / 2, y + tail * r);
    g.lineTo(w / 2 + 8 * r, y);
    g.closePath();
  }
  g.fill();
  g.shadowColor = 'transparent';
  g.strokeStyle = edge;
  g.lineWidth = r;
  if (!tail) g.stroke();
  return [
    g.getImageData(0, 0, w, h),
    {
      pixelRatio: r,
      stretchX: tail
        ? [
            [17 * r, 20 * r],
            [40 * r, 43 * r],
          ]
        : [[20 * r, 40 * r]],
      stretchY: [[15 * r, 17 * r]],
      content: [13 * r, 7 * r, w - 13 * r, 25 * r],
    },
  ];
};

/** The visitor on the move: an arrow that points the way they are going. */
const arrow = () => {
  const r = 3,
    s = 44 * r,
    cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.translate(s / 2, s / 2);
  g.scale(r, r);
  g.shadowColor = 'rgba(0,0,0,.4)';
  g.shadowBlur = 4 * r;
  g.beginPath();
  g.moveTo(0, -17);
  g.lineTo(13, 14);
  g.lineTo(0, 7);
  g.lineTo(-13, 14);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#fff';
  g.stroke();
  g.shadowColor = 'transparent';
  g.fillStyle = '#2f7bff';
  g.fill();
  return [g.getImageData(0, 0, s, s), { pixelRatio: r }];
};

export async function cityMap(app) {
  const { past, root, stage, state } = app;

  const lib = await base('liberty'),
    st = await tint({
      land: '#f0f2ee',
      park: '#cfe6d3',
      water: '#b9dcea',
      block: '#e6e9e6',
      edge: '#dcdfd9',
      road: '#ffffff',
      text: '#66716b',
    });

  st.layers = st.layers.filter(l => l.id !== 'building');

  const H = ['coalesce', ['get', 'render_height'], 5];

  st.layers.splice(
    st.layers.findIndex(l => l.type === 'symbol'),
    0,
    {
      id: 'city',
      type: 'fill-extrusion',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], H, 0, '#e9ebe7', 30, '#ffffff', 300, '#e3eef4'],
        'fill-extrusion-height': H,
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 1,
      },
    },
  );

  const names = lib.layers
    .filter(l => /^(highway-name-(major|minor)|label_(other|village|town))$/.test(l.id))
    .map(l => ({
      ...l,
      id: 'on-' + l.id,
      paint: { 'text-color': '#fff', 'text-halo-color': 'rgba(8,12,10,.85)', 'text-halo-width': 1.5 },
    }));

  st.sources.aerial = aerial;

  st.sources.openmaptiles ??= lib.sources.openmaptiles;

  st.layers = [
    ...st.layers,
    // the colour of the desert, seen until a photo arrives
    { id: 'ground', type: 'background', paint: { 'background-color': '#75624d' } },
    {
      id: 'aerial',
      type: 'raster',
      source: 'aerial',
      paint: { 'raster-saturation': 0.05, 'raster-contrast': 0.08, 'raster-brightness-max': 0.93 },
    },
    ...names,
  ];

  st.sky = { 'sky-color': '#9dc3df', 'horizon-color': '#e6ebe8', 'fog-color': '#e6ebe8', 'fog-ground-blend': 0.7 };

  const start = { center: [46.6405, 24.7605], zoom: 15.2, pitch: 55, bearing: 24 };

  const map = make($('.map', root), st, {
    ...start,
    ...(calm ? {} : { zoom: 11.6, pitch: 0, bearing: -16 }),
    maxPitch: 68,
    dragRotate: true,
  });

  map.touchZoomRotate.enableRotation();

  map.addControl(new gl.AttributionControl({ compact: false }), RTL ? 'bottom-left' : 'bottom-right');

  await ready(map);

  new ResizeObserver(() => map.resize()).observe(stage);

  for (const e of ['mousedown', 'touchstart', 'wheel']) map.on(e, () => state.hand++);

  for (const [k, a, b] of [
    ['w', '#ffffff', '#ffffff'],
    ['a', ACCENT, ACCENT, 16],
    ['k', '#14181a', '#14181a'],
  ])
    map.addImage(k, ...pill(a, b, k === 'a' ? 16 : 0));

  const points = l =>
    fc(
      l.map(c =>
        ft(
          { type: 'Point', coordinates: c.at },
          {
            slug: c.slug,
            name: c.name,
            color: c.look[0],
            done: !!past(c),
            rank: mails(c).some(x => x.hr) ? 0 : mails(c).length ? 1 : 2,
          },
        ),
      ),
    );

  for (const s of ['p', 'on', 'ring', 'me', 'area'])
    map.addSource(s, { type: 'geojson', data: s === 'p' ? points(all) : fc([]) });

  map.addSource('way', { type: 'geojson', data: fc([]), lineMetrics: true });

  const round = { 'line-cap': 'round', 'line-join': 'round' },
    wide = k => ['interpolate', ['linear'], ['zoom'], 10, 4 * k, 17, 12 * k];

  map.addLayer({
    id: 'way0',
    type: 'line',
    source: 'way',
    layout: round,
    paint: { 'line-width': wide(1.7), 'line-color': '#10140a' },
  });

  map.addLayer({
    id: 'way',
    type: 'line',
    source: 'way',
    layout: round,
    paint: { 'line-width': wide(1), 'line-color': ACCENT },
  });

  for (const s of ['legs', 'hops']) map.addSource(s, { type: 'geojson', data: fc([]) });

  map.addLayer({
    id: 'legs0',
    type: 'line',
    source: 'legs',
    filter: ['get', 'ride'],
    layout: round,
    paint: { 'line-width': wide(1.8), 'line-color': '#fff' },
  });

  map.addLayer({
    id: 'legs',
    type: 'line',
    source: 'legs',
    filter: ['get', 'ride'],
    layout: round,
    paint: { 'line-width': wide(1.05), 'line-color': ['get', 'color'] },
  });

  map.addLayer({
    id: 'walk',
    type: 'line',
    source: 'legs',
    filter: ['!', ['get', 'ride']],
    layout: round,
    paint: { 'line-width': 5, 'line-color': '#fff', 'line-dasharray': [0.1, 1.8] },
  });

  map.addLayer({
    id: 'hops',
    type: 'circle',
    source: 'hops',
    paint: {
      'circle-color': '#fff',
      'circle-stroke-color': ['get', 'color'],
      'circle-radius': ['case', ['has', 'name'], 6, 2.5],
      'circle-stroke-width': ['case', ['has', 'name'], 4, 1.5],
    },
  });

  map.addLayer({ id: 'area', type: 'fill', source: 'area', paint: { 'fill-color': '#2f7bff', 'fill-opacity': 0.18 } });

  map.addLayer({
    id: 'ring',
    type: 'circle',
    source: 'ring',
    paint: {
      'circle-color': ACCENT,
      'circle-stroke-color': ACCENT,
      'circle-stroke-width': 3,
      'circle-pitch-alignment': 'map',
      'circle-radius': 0,
      'circle-opacity': 0,
      'circle-stroke-opacity': 0,
    },
  });

  map.addLayer({
    id: 'p',
    type: 'circle',
    source: 'p',
    paint: {
      'circle-color': ['get', 'color'],
      'circle-stroke-color': '#fff',
      'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 2.5],
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3, 15, 6],
    },
  });

  const tag = (id, source, size, k) =>
    map.addLayer({
      id,
      type: 'symbol',
      source,
      layout: {
        'icon-image': k,
        'icon-text-fit': 'both',
        'text-field': ['get', 'name'],
        'text-font': ['Noto Sans Bold'],
        'text-size': size,
        'text-max-width': 14,
        'text-anchor': 'bottom',
        'text-offset': [0, id === 'on' ? -2.1 : -1.1],
        'symbol-sort-key': ['get', 'rank'],
        'icon-allow-overlap': id === 'on',
        'text-allow-overlap': id === 'on',
        'icon-padding': 6,
      },
      paint: { 'text-color': id === 'on' ? '#10140a' : ['case', ['get', 'done'], ACCENT, '#14181a'] },
      ...(id === 'n' ? { minzoom: 12.5 } : {}),
    });

  tag('n', 'p', 12, ['case', ['get', 'done'], 'k', 'w']);

  map.addLayer({
    id: 'hopn',
    type: 'symbol',
    source: 'hops',
    filter: ['has', 'name'],
    layout: {
      'icon-image': 'k',
      'icon-text-fit': 'both',
      'text-field': ['get', 'name'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 13,
      'text-anchor': 'top',
      'text-offset': [0, 1],
      'symbol-sort-key': 0,
    },
    paint: { 'text-color': '#fff' },
  });

  map.addLayer({
    id: 'spot',
    type: 'circle',
    source: 'on',
    paint: { 'circle-color': ACCENT, 'circle-radius': 6, 'circle-stroke-color': '#10140a', 'circle-stroke-width': 3 },
  });

  tag('on', 'on', 15, 'a');

  map.addLayer({
    id: 'me',
    type: 'circle',
    source: 'me',
    paint: { 'circle-color': '#2f7bff', 'circle-radius': 9, 'circle-stroke-color': '#fff', 'circle-stroke-width': 4 },
  });

  map.addImage('wtw-going', ...arrow());
  map.addLayer({
    id: 'facing',
    type: 'symbol',
    source: 'me',
    filter: ['has', 'bearing'],
    layout: {
      'icon-image': 'wtw-going',
      'icon-rotate': ['get', 'bearing'],
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
    },
  });

  const paint = (id, o, time = 0) => {
    for (const [k, v] of Object.entries(o)) {
      map.setPaintProperty(id, k + '-transition', { duration: time, delay: 0 });
      map.setPaintProperty(id, k, v);
    }
  };
  return { names, start, map, points, paint };
}
