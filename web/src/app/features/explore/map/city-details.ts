import { placeName } from './city-style';
import type { CityModel } from './city-towers';
import type { EngineMap } from './map-engine';

/**
 * Towers and names above the aerial photos, for the keyless engine only. Outlines, heights and names are
 * from OpenStreetMap. Mapbox brings its own.
 */
export async function addCityDetails(map: EngineMap, isGone: () => boolean): Promise<void> {
  map.addLayer({
    id: 'street-names',
    type: 'symbol',
    source: 'openmaptiles',
    'source-layer': 'transportation_name',
    minzoom: 14.5,
    layout: {
      'symbol-placement': 'line',
      'symbol-spacing': 480,
      'text-field': placeName('en'),
      'text-font': ['Noto Sans Regular'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 14.5, 11, 17, 14],
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgb(30 28 24 / 0.7)', 'text-halo-width': 1.3 },
  });
  map.addSource('tower-names', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({
    id: 'tower-names',
    type: 'symbol',
    source: 'tower-names',
    minzoom: 13.5,
    layout: {
      'text-field': placeName('en'),
      'text-font': ['Noto Sans Bold'],
      'text-size': 12,
      'text-anchor': 'top',
      'text-offset': [0, 0.8],
      'text-max-width': 9,
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': 'rgb(30 28 24 / 0.85)', 'text-halo-width': 1.5 },
  });

  try {
    const [{ CityTowers }, response] = await Promise.all([import('./city-towers'), fetch('towers.json')]);
    if (!response.ok) throw new Error(`towers.json answered ${response.status}`);
    const model = (await response.json()) as CityModel;
    if (isGone()) return;
    map.addLayer(new CityTowers(model), 'tower-names');
    map.getSource<import('maplibre-gl').GeoJSONSource>('tower-names')?.setData({
      type: 'FeatureCollection',
      features: model.names.map(({ en, ar, at }) => ({
        type: 'Feature',
        properties: { name: en, 'name:en': en, 'name:ar': ar },
        geometry: { type: 'Point', coordinates: at },
      })),
    });
  } catch (error) {
    // The map stays useful without its towers.
    console.error('Towers failed to load:', error);
  }
}
