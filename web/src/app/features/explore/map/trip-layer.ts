import type { ExpressionSpecification, GeoJSONSource } from 'maplibre-gl';
import { Position, circleAround } from '../trip/line';
import type { Fix } from '../trip/user-location';
import type { EngineMap } from './map-engine';

const BLUE = '#1769e0';
const GLIDE_MS = 900;

/** The visitor's position and their route. */
export class TripLayer {
  private shown: Position | null = null;
  private frame = 0;
  private drawing = 0;

  constructor(
    private readonly map: EngineMap,
    isMapbox: boolean,
    private readonly instant: boolean,
  ) {
    const bright = (kind: 'line' | 'circle' | 'fill') =>
      isMapbox ? { [`${kind}-emissive-strength`]: 1 } : {};
    const empty = { type: 'FeatureCollection' as const, features: [] };
    map.addSource('route', { type: 'geojson', data: empty, lineMetrics: true });
    map.addSource('me-area', { type: 'geojson', data: empty });
    map.addSource('me', { type: 'geojson', data: empty });
    const width = (scale: number): ExpressionSpecification => [
      'interpolate',
      ['linear'],
      ['zoom'],
      10,
      4 * scale,
      17,
      12 * scale,
    ];
    const round = { 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addLayer({
      id: 'route-edge',
      type: 'line',
      source: 'route',
      layout: round,
      paint: { 'line-width': width(1.7), 'line-gradient': travelled(0, 0, '#ffffff'), ...bright('line') },
    });
    map.addLayer({
      id: 'route',
      type: 'line',
      source: 'route',
      layout: round,
      paint: { 'line-width': width(1), 'line-gradient': travelled(0, 0, BLUE), ...bright('line') },
    });
    map.addLayer({
      id: 'me-area',
      type: 'fill',
      source: 'me-area',
      paint: { 'fill-color': BLUE, 'fill-opacity': 0.16, ...bright('fill') },
    });
    map.addLayer({
      id: 'me',
      type: 'circle',
      source: 'me',
      paint: {
        'circle-color': BLUE,
        'circle-radius': 9,
        'circle-stroke-color': '#ffffff',
        'circle-stroke-width': 4,
        ...bright('circle'),
      },
    });
  }

  /** Draws a new route from the visitor towards the company. */
  setRoute(points: readonly Position[] | null): void {
    cancelAnimationFrame(this.drawing);
    this.source('route').setData({
      type: 'FeatureCollection',
      features: points
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: points as [number, number][] },
            },
          ]
        : [],
    });
    if (!points) return;
    const startedAt = performance.now();
    const draw = (now: number) => {
      const t = this.instant ? 1 : Math.min(1, (now - startedAt) / 1400);
      this.paint(0, 1 - (1 - t) ** 3);
      if (t < 1) this.drawing = requestAnimationFrame(draw);
    };
    draw(startedAt);
  }

  /** Fades the part of the route that is behind the visitor. `share` runs from 0 to 1. */
  setProgress(share: number): void {
    cancelAnimationFrame(this.drawing);
    this.paint(share, 1);
  }

  setPosition(fix: Fix | null): void {
    cancelAnimationFrame(this.frame);
    if (!fix) {
      this.shown = null;
      this.place(null, 0);
      return;
    }
    const from = this.shown;
    if (!from || this.instant) return this.place(fix.at, fix.accuracy);
    const startedAt = performance.now();
    const glide = (now: number) => {
      const t = Math.min(1, (now - startedAt) / GLIDE_MS);
      this.place([from[0] + (fix.at[0] - from[0]) * t, from[1] + (fix.at[1] - from[1]) * t], fix.accuracy);
      if (t < 1) this.frame = requestAnimationFrame(glide);
    };
    glide(startedAt);
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    cancelAnimationFrame(this.drawing);
  }

  private place(at: Position | null, accuracy: number): void {
    this.shown = at;
    const feature = <T extends { type: string; coordinates: unknown }>(geometry: T) => ({
      type: 'Feature' as const,
      properties: {},
      geometry,
    });
    this.source('me').setData({
      type: 'FeatureCollection',
      features: at ? [feature({ type: 'Point', coordinates: at as [number, number] })] : [],
    });
    this.source('me-area').setData({
      type: 'FeatureCollection',
      features:
        at && accuracy > 5
          ? [feature({ type: 'Polygon', coordinates: [circleAround(at, accuracy) as [number, number][]] })]
          : [],
    });
  }

  private paint(from: number, to: number): void {
    this.map.setPaintProperty('route-edge', 'line-gradient', travelled(from, to, '#ffffff'));
    this.map.setPaintProperty('route', 'line-gradient', travelled(from, to, BLUE));
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource<GeoJSONSource>(id)!;
  }
}

/** Full colour between `from` and `to`, pale behind, and nothing ahead. */
function travelled(from: number, to: number, color: string): ExpressionSpecification {
  const start = Math.min(0.9998, Math.max(0.0001, from));
  const end = Math.max(start + 0.0001, to);
  const pale = color === '#ffffff' ? 'rgb(255 255 255 / 0.45)' : 'rgb(110 125 140 / 0.65)';
  const ahead = to < 1 ? 'rgb(255 255 255 / 0)' : color;
  return ['step', ['line-progress'], pale, start, color, end, ahead];
}
