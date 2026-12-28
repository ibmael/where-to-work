/* The maps under the companies: the street styles, the aerial photo, and making a map. */
import { LANG } from './lang.js';
import * as gl from './lib/maplibre-gl.mjs';

gl.setWorkerUrl(new URL('lib/maplibre-gl-worker.mjs', document.baseURI).href);

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
/** An aerial photo around one place. */
export const photo = ([x, y], m = 110) => {
  const dy = m / 111320,
    dx = (dy * 1.5) / Math.cos((y * Math.PI) / 180);
  return `${ESRI}/export?bbox=${x - dx},${y - dy},${x + dx},${y + dy}&bboxSR=4326&imageSR=3857&size=660,440&format=jpg&f=image`;
};
export const aerial = {
  type: 'raster',
  tiles: [`${ESRI}/tile/{z}/{y}/{x}`],
  tileSize: 256,
  maxzoom: 19,
  attribution: 'Imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
};
export const base = async s => {
  const j = await (await fetch('https://tiles.openfreemap.org/styles/' + s)).json();
  for (const l of j.layers)
    if (l.layout?.['text-field'] && /name/.test(JSON.stringify(l.layout['text-field'])))
      l.layout['text-field'] = [
        'coalesce',
        ['get', 'name:' + LANG],
        ...(LANG === 'en' ? [['get', 'name:latin']] : []),
        ['get', 'name'],
      ];
  return j;
};
export const make = (el, style, o = {}) => {
  const m = new gl.Map({
    container: el,
    style,
    center: [46.6745, 24.7],
    zoom: 13,
    attributionControl: false,
    maxPitch: 0,
    dragRotate: false,
    ...o,
  });
  m.touchZoomRotate.disableRotation();
  return m;
};
export const ready = m => new Promise(r => m.once('load', r));
/** Recolours the quiet street map. */
export const tint = async o => {
  const st = await base('positron');
  st.layers = st.layers.filter(l => !/shield|subtle|dashline|railway|label_country|label_state/.test(l.id));
  for (const l of st.layers) {
    const p = (l.paint ??= {});
    const id = l.id;
    if (id === 'background') p['background-color'] = o.land;
    else if (/^(park|landcover_wood)$/.test(id)) p['fill-color'] = o.park;
    else if (id === 'water') p['fill-color'] = o.water;
    else if (id === 'landuse_residential') p['fill-color'] = o.land;
    else if (id === 'building') {
      p['fill-color'] = o.block;
      p['fill-outline-color'] = o.edge;
    } else if (/casing/.test(id)) p['line-color'] = o.edge;
    else if (/highway|road/.test(id) && l.type === 'line') p['line-color'] = o.road;
    else if (l.type === 'symbol') {
      p['text-color'] = o.text;
      p['text-halo-color'] = o.land;
    }
  }
  return st;
};
