import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import { STREET_LAYERS } from './street-map';
import type { Lang } from '../../../core/i18n';

/** Layers whose text follows the interface language. */
export const NAMED_LAYERS = ['places', 'street-names', 'tower-names'] as const;

export const placeName = (lang: Lang): ExpressionSpecification => [
  'coalesce',
  ['get', `name:${lang}`],
  ['get', 'name'],
];

/**
 * Riyadh in daylight, for the keyless engine: aerial photos on the ground, with buildings and names from
 * OpenStreetMap on top. The photo service must be licensed before the site is published (see README).
 */
export function cityStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      photos: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: 'Imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community',
      },
      openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' },
    },
    light: { anchor: 'map', position: [1.4, 215, 42], color: '#ffffff', intensity: 0.38 },
    // The pale, dusty sky of a Riyadh afternoon.
    sky: {
      'sky-color': '#a9bccb',
      'horizon-color': '#e8dccb',
      'fog-color': '#e3d8c8',
      'sky-horizon-blend': 0.75,
      'horizon-fog-blend': 0.8,
      'fog-ground-blend': 0.55,
    },
    layers: [
      { id: 'ground', type: 'background', paint: { 'background-color': '#cdbfa9' } },
      ...STREET_LAYERS,
      // From far away the photos are a flat brown, so they are paled until single streets can be seen.
      {
        id: 'photos',
        type: 'raster',
        source: 'photos',
        paint: {
          'raster-fade-duration': 250,
          'raster-saturation': ['interpolate', ['linear'], ['zoom'], 11, -0.55, 14.5, 0],
          'raster-brightness-min': ['interpolate', ['linear'], ['zoom'], 11, 0.42, 14.5, 0.03],
          'raster-contrast': ['interpolate', ['linear'], ['zoom'], 11, 0.05, 14.5, 0.08],
        },
      },
      {
        id: 'main-roads',
        type: 'line',
        source: 'openmaptiles',
        'source-layer': 'transportation',
        maxzoom: 14.5,
        filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary'], true, false],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#ffffff',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            9,
            ['match', ['get', 'class'], 'primary', 0.4, 1.4],
            14,
            ['match', ['get', 'class'], 'primary', 3, 6],
          ],
          'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.5, 0.85, 14.5, 0],
        },
      },
      {
        id: 'places',
        type: 'symbol',
        source: 'openmaptiles',
        'source-layer': 'place',
        minzoom: 10.5,
        maxzoom: 15,
        filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false],
        layout: {
          'text-field': placeName('en'),
          'text-font': ['Noto Sans Bold'],
          'text-padding': 16,
          'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 15, 14],
        },
        paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgb(30 28 24 / 0.75)', 'text-halo-width': 1.4 },
      },
    ],
  };
}
