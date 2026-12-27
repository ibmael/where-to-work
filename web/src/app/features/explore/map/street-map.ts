import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl';
import type { EngineMap } from './map-engine';

export type BaseMap = 'photos' | 'streets';

const source = { source: 'openmaptiles' } as const;
const is = (...classes: string[]): ExpressionSpecification => [
  'match',
  ['get', 'class'],
  classes,
  true,
  false,
];
const width = (far: number, near: number): ExpressionSpecification => [
  'interpolate',
  ['exponential', 1.5],
  ['zoom'],
  10,
  far,
  18,
  near,
];
const road = (
  id: string,
  classes: string[],
  minzoom: number,
  color: string,
  [far, near]: [number, number],
): LayerSpecification => ({
  id: `streets-${id}`,
  type: 'line',
  ...source,
  'source-layer': 'transportation',
  minzoom,
  filter: is(...classes),
  layout: { 'line-cap': 'round', 'line-join': 'round', visibility: 'none' },
  paint: { 'line-color': color, 'line-width': width(far, near) },
});
const area = (
  id: string,
  layer: string,
  color: string,
  filter?: ExpressionSpecification,
): LayerSpecification => ({
  id: `streets-${id}`,
  type: 'fill',
  ...source,
  'source-layer': layer,
  ...(filter ? { filter } : {}),
  layout: { visibility: 'none' },
  paint: { 'fill-color': color },
});

const SMALL = ['minor', 'service', 'track'];
const MIDDLE = ['secondary', 'tertiary'];
const BIG = ['primary', 'trunk'];

/** A plain street map from free OpenStreetMap data, hidden until the visitor asks for it. */
export const STREET_LAYERS: readonly LayerSpecification[] = [
  {
    id: 'streets-ground',
    type: 'background',
    layout: { visibility: 'none' },
    paint: { 'background-color': '#eceeea' },
  },
  area('grass', 'landcover', '#cfe4c6', is('grass', 'wood')),
  area('park', 'park', '#cfe4c6'),
  area('water', 'water', '#a8d0e6'),
  area('building', 'building', '#d9dbd5'),
  road('small-edge', SMALL, 13, '#d3d7d0', [0.6, 15]),
  road('middle-edge', MIDDLE, 11, '#c9cec6', [1.4, 24]),
  road('big-edge', BIG, 9, '#dba94a', [2.6, 31]),
  road('motorway-edge', ['motorway'], 8, '#cf8b2d', [3.4, 35]),
  road('small', SMALL, 13, '#ffffff', [0.3, 12]),
  road('middle', MIDDLE, 11, '#ffffff', [0.9, 20]),
  road('big', BIG, 9, '#ffe3a1', [1.6, 26]),
  road('motorway', ['motorway'], 8, '#ffc86b', [2.2, 30]),
];

export function showBaseMap(map: EngineMap, base: BaseMap): void {
  const streets = base === 'streets';
  const visible = (id: string, show: boolean) =>
    map.setLayoutProperty(id, 'visibility', show ? 'visible' : 'none');
  for (const { id } of STREET_LAYERS) visible(id, streets);
  for (const id of ['photos', 'main-roads']) visible(id, !streets);
  for (const id of ['places', 'street-names', 'tower-names']) {
    if (!map.getLayer(id)) continue;
    map.setPaintProperty(id, 'text-color', streets ? '#28352e' : '#ffffff');
    map.setPaintProperty(id, 'text-halo-color', streets ? 'rgb(255 255 255 / 0.9)' : 'rgb(30 28 24 / 0.8)');
  }
}
