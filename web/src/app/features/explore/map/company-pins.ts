import type { ExpressionSpecification, GeoJSONSource } from 'maplibre-gl';
import type { CompanyPoint } from '../data/company.models';
import type { Lang } from '../../../core/i18n';
import { SectorLook, sectorLook } from '../data/sectors';
import { addCompanyIcons, companyIcon } from './company-icons';
import type { EngineMap } from './map-engine';
import { LEVEL, LngLat, levelAt, waveDelay } from './pin-wave';

const SOURCE = 'companies';
const PINS = 'company-pin';
const FOCUSED = 'company-focused';
/** Extra pixels around a pointer, because the buildings are small from far away. */
const REACH = 5;

interface Pin {
  readonly position: LngLat;
  level: number;
  from: number;
  target: number;
  delay: number;
}

const level: ExpressionSpecification = ['coalesce', ['feature-state', 'level'], 0];
const byLevel = (hidden: number, shown: number, focused: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  level,
  LEVEL.hidden,
  hidden,
  LEVEL.shown,
  shown,
  LEVEL.focused,
  focused,
];
const size = (scale: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  10,
  0.26 * scale,
  12,
  0.42 * scale,
  15.5,
  0.95 * scale,
];

const companyName: ExpressionSpecification = ['step', ['zoom'], '', 14.8, ['get', 'name']];

/** Draws companies as small buildings and fades them in and out. Writes to the map, never to Angular state. */
export class CompanyPins {
  private readonly pins = new Map<string, Pin>();
  private frame = 0;
  private startedAt = 0;

  constructor(
    private readonly map: EngineMap,
    isMapbox: boolean,
    private readonly instant: boolean,
  ) {
    map.addSource(SOURCE, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
      promoteId: 'slug',
    });
    addCompanyIcons(map);
    // Mapbox shades custom layers unless they emit light, and brings its own fonts.
    const engine = isMapbox
      ? { paint: { 'icon-emissive-strength': 1, 'text-emissive-strength': 1 }, layout: {} }
      : { paint: {}, layout: { 'text-font': ['Noto Sans Bold'] } };
    const building = (
      id: string,
      scale: number,
      opacity: ExpressionSpecification,
      name: ExpressionSpecification,
    ) =>
      map.addLayer({
        id,
        type: 'symbol',
        source: SOURCE,
        layout: {
          'icon-image': ['get', 'icon'],
          'icon-size': size(scale),
          'icon-anchor': 'bottom',
          'icon-allow-overlap': true,
          'symbol-z-order': 'viewport-y',
          'text-field': name,
          'text-size': 12.5,
          'text-anchor': 'top',
          'text-offset': [0, 0.25],
          'text-max-width': 9,
          'text-optional': true,
          ...engine.layout,
        },
        paint: {
          'icon-opacity': opacity,
          'text-opacity': opacity,
          'text-color': '#13211b',
          'text-halo-color': '#ffffff',
          'text-halo-width': 2,
          ...engine.paint,
        },
      });
    building(PINS, 1, byLevel(0, 1, 0), companyName);
    building(FOCUSED, 1.7, byLevel(0, 0, 1), ['get', 'name']);
  }

  /** Small behind the landing page, where the city itself is the picture. */
  setSmall(small: boolean): void {
    this.map.setLayoutProperty(PINS, 'icon-size', size(small ? 0.45 : 1));
    this.map.setLayoutProperty(PINS, 'text-field', small ? '' : companyName);
  }

  setCompanies(
    companies: readonly CompanyPoint[],
    looks: ReadonlyMap<string, SectorLook>,
    saved: ReadonlySet<string>,
    lang: Lang,
  ): void {
    for (const { slug, longitude, latitude } of companies) {
      if (!this.pins.has(slug))
        this.pins.set(slug, { position: [longitude, latitude], level: 0, from: 0, target: 0, delay: 0 });
    }
    this.map.getSource<GeoJSONSource>(SOURCE)?.setData({
      type: 'FeatureCollection',
      features: companies.map(({ slug, name, categorySlug, longitude, latitude }) => ({
        type: 'Feature',
        properties: {
          slug,
          name: name[lang],
          icon: companyIcon((looks.get(categorySlug) ?? sectorLook('')).color, saved.has(slug)),
        },
        geometry: { type: 'Point', coordinates: [longitude, latitude] },
      })),
    });
  }

  /** Sends pins to new levels, spreading out from `origin`. */
  change(targetOf: (slug: string) => number, origin: LngLat): void {
    for (const [slug, pin] of this.pins) {
      const target = targetOf(slug);
      pin.from = pin.level;
      pin.delay = target === LEVEL.focused ? 0 : waveDelay(origin, pin.position);
      pin.target = target;
    }
    this.startedAt = performance.now();
    cancelAnimationFrame(this.frame);
    this.step(this.startedAt);
  }

  /** The visible company at a screen position. Hidden pins do not react. */
  slugAt(point: { x: number; y: number }): string | null {
    const { x, y } = point;
    const hits = this.map.queryRenderedFeatures(
      [
        [x - REACH, y - REACH],
        [x + REACH, y + REACH],
      ],
      { layers: [FOCUSED, PINS] },
    );
    const slugs = hits.map((hit) => hit.properties['slug'] as string);
    return slugs.find((slug) => (this.pins.get(slug)?.target ?? 0) > LEVEL.hidden) ?? null;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
  }

  private readonly step = (now: number): void => {
    const elapsed = this.instant ? Infinity : now - this.startedAt;
    let moving = false;
    for (const [slug, pin] of this.pins) {
      if (pin.level === pin.target) continue;
      const next = levelAt(pin.from, pin.target, pin.delay, elapsed);
      if (next !== pin.level) {
        pin.level = next;
        this.map.setFeatureState({ source: SOURCE, id: slug }, { level: next });
      }
      moving ||= next !== pin.target;
    }
    if (moving) this.frame = requestAnimationFrame(this.step);
  };
}
