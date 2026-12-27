import type { Map as EngineMap, MapOptions, StyleSpecification } from 'maplibre-gl';
import { cityStyle } from './city-style';

export type { EngineMap };

export interface MapEngine {
  readonly name: 'mapbox' | 'maplibre';
  createMap(options: Omit<MapOptions, 'style'>): EngineMap;
}

/**
 * Mapbox when there is a token, otherwise MapLibre with keyless tiles. MapLibre began as a fork of
 * Mapbox GL, so the calls this app makes are the same on both and MapLibre's types describe either.
 */
export async function loadMapEngine(mapboxToken: string): Promise<MapEngine> {
  if (mapboxToken) {
    const [module] = await Promise.all([import('mapbox-gl'), loadStylesheet('mapbox.css')]);
    const mapbox = module.default;
    mapbox.accessToken = mapboxToken;
    return {
      name: 'mapbox',
      createMap: (options) =>
        new mapbox.Map({
          ...(options as unknown as ConstructorParameters<typeof mapbox.Map>[0]),
          style: 'mapbox://styles/mapbox/standard-satellite',
          config: { basemap: { lightPreset: 'day', showPointOfInterestLabels: false } },
        }) as unknown as EngineMap,
    };
  }

  const [maplibre] = await Promise.all([import('maplibre-gl'), loadStylesheet('maplibre.css')]);
  maplibre.setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
  return {
    name: 'maplibre',
    createMap: (options) => new maplibre.Map({ ...options, style: cityStyle() as StyleSpecification }),
  };
}

function loadStylesheet(href: string): Promise<void> {
  if (document.querySelector(`link[href="${href}"]`)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`Could not load ${href}`));
    document.head.append(link);
  });
}
