import type { GeoJSONSource } from 'maplibre-gl';
import { Position, locateOn, toLine } from '../trip/line';
import type { EngineMap } from './map-engine';

const SOURCE = 'company-building';
/** Listed places are often marked at the door, a little outside the wall. */
const AT_THE_DOOR_M = 15;
const LEAST_HEIGHT_M = 7;

/** Lights up the building that the chosen company is in, when OpenStreetMap has its outline. */
export class CompanyBuilding {
  constructor(private readonly map: EngineMap) {
    map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({
      id: SOURCE,
      type: 'fill-extrusion',
      source: SOURCE,
      paint: {
        'fill-extrusion-color': ['get', 'color'],
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-opacity': 0.72,
      },
    });
  }

  show(at: Position, color: string): void {
    const building = this.find(at);
    this.map.getSource<GeoJSONSource>(SOURCE)?.setData({
      type: 'FeatureCollection',
      features: building
        ? [
            {
              type: 'Feature',
              properties: { color, height: building.height },
              geometry: { type: 'Polygon', coordinates: [widen(building.ring) as [number, number][]] },
            },
          ]
        : [],
    });
  }

  clear(): void {
    this.map.getSource<GeoJSONSource>(SOURCE)?.setData({ type: 'FeatureCollection', features: [] });
  }

  /** The outline around the position, or the closest one within a few metres. */
  private find(at: Position): { ring: Position[]; height: number } | null {
    let best: { ring: Position[]; height: number } | null = null;
    let nearest = AT_THE_DOOR_M;
    for (const { geometry, properties } of this.map.querySourceFeatures('openmaptiles', {
      sourceLayer: 'building',
    })) {
      const polygons =
        geometry.type === 'Polygon'
          ? [geometry.coordinates]
          : geometry.type === 'MultiPolygon'
            ? geometry.coordinates
            : [];
      for (const [outer] of polygons) {
        const ring = outer as unknown as Position[];
        const away = isInside(at, ring) ? 0 : locateOn(toLine(ring), at).offset;
        if (away > nearest || (away === nearest && best)) continue;
        nearest = away;
        const known = Number(properties['render_height']) || 0;
        best = { ring, height: Math.max(LEAST_HEIGHT_M, known) + 1 };
      }
    }
    return best;
  }
}

export function isInside([x, y]: Position, ring: readonly Position[]): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
  }
  return odd;
}

/** Slightly larger than the building, so that the colour covers its walls. */
function widen(ring: readonly Position[]): Position[] {
  const middle = [0, 1].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length);
  return ring.map(([x, y]) => [middle[0] + (x - middle[0]) * 1.03, middle[1] + (y - middle[1]) * 1.03]);
}
