import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideBox,
  lucideHouse,
  lucideLocateFixed,
  lucideMap,
  lucideMinus,
  lucidePlus,
  lucideSatellite,
} from '@ng-icons/lucide';
import { APP_ENV } from '../../../core/app-env';
import { I18n } from '../../../core/i18n';
import { prefersReducedMotion } from '../../../core/motion';
import type { CompanyPoint } from '../data/company.models';
import { SectorLook, sectorLook } from '../data/sectors';
import { Position, distanceBetween } from '../trip/line';
import { Trip } from '../trip/trip';
import { addCityDetails } from './city-details';
import type { CityView } from './city-views';
import { CompanyBuilding } from './company-building';
import { BaseMap, showBaseMap } from './street-map';
import { CompanyPins } from './company-pins';
import { LEVEL, LngLat } from './pin-wave';
import { EngineMap, MapEngine, loadMapEngine } from './map-engine';
import { StreetSpots, findStreetSpots, loadedStreets } from './street-spot';
import { TripLayer } from './trip-layer';
import { NAMED_LAYERS, placeName } from './city-style';

/** Pins appear from the old centre outwards, the way Riyadh itself grew. */
const OLD_RIYADH: LngLat = [46.7098, 24.6477];
const CITY_CENTER: [number, number] = [46.676, 24.735];
const TILT = 40;
const WIDE = 1024;
const PANEL_PX = 380;
/** Share of the landing page's width that is paper. Keep in step with landing.css. */
const PAPER = 0.46;
const CITY_RADIUS_M = 60_000;

export type MapStatus = 'loading' | 'ready' | 'failed';

@Component({
  selector: 'wtw-city-map',
  imports: [NgIcon],
  providers: [
    provideIcons({
      lucideBox,
      lucideHouse,
      lucideLocateFixed,
      lucideMap,
      lucideMinus,
      lucidePlus,
      lucideSatellite,
    }),
  ],
  templateUrl: './city-map.html',
  styleUrl: './city-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CityMap {
  private readonly env = inject(APP_ENV);
  protected readonly i18n = inject(I18n);
  private readonly trip = inject(Trip);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');
  private readonly tooltip = viewChild.required<ElementRef<HTMLElement>>('tooltip');
  private readonly reducedMotion = prefersReducedMotion();

  readonly companies = input.required<readonly CompanyPoint[]>();
  /** Colours by category. */
  readonly looks = input.required<ReadonlyMap<string, SectorLook>>();
  /** Marked in gold. */
  readonly savedSlugs = input.required<ReadonlySet<string>>();
  /** Brings the saved companies into view when it turns on. */
  readonly savedOnly = input(false);
  readonly shownSlugs = input.required<ReadonlySet<string>>();
  readonly selectedSlug = input.required<string | null>();
  readonly hoveredSlug = input.required<string | null>();

  /** While set, the camera follows this view and the map is only a backdrop. */
  readonly tourView = input<CityView | null>(null);

  readonly companySelect = output<string | null>();
  readonly companyHover = output<string | null>();
  readonly statusChange = output<MapStatus>();
  /** Where to stand to see the selected company, once its streets have loaded. */
  readonly streetSpots = output<StreetSpots | null>();

  private readonly map = signal<EngineMap | null>(null);
  private pins: CompanyPins | null = null;
  private building: CompanyBuilding | null = null;
  private tripLayer: TripLayer | null = null;
  /** The first position after asking for it brings the camera there. */
  private wantsMe = true;
  private engineName: MapEngine['name'] = 'maplibre';
  /** Mapbox's own style has no plain street map to switch to. */
  protected readonly hasStreetMap = signal(false);
  protected readonly base = signal<BaseMap>('photos');
  private introDone = false;
  private destroyed = false;

  private readonly bySlug = computed(() => new Map(this.companies().map((c) => [c.slug, c])));
  protected readonly tooltipName = computed(() => {
    const company = this.bySlug().get(this.hoveredSlug() ?? '');
    return company ? this.i18n.pick(company.name) : '';
  });

  constructor() {
    afterNextRender(() => void this.start());

    effect(() => {
      const map = this.map();
      const companies = this.companies();
      if (!map || !companies.length) return;
      this.pins?.setCompanies(companies, this.looks(), this.savedSlugs(), this.i18n.lang());
      if (!this.introDone) this.playIntro(map);
    });

    effect(() => {
      const shown = this.shownSlugs();
      const selected = this.selectedSlug();
      const hovered = this.hoveredSlug();
      const focus = this.bySlug().get(selected ?? '');
      if (!this.map()) return;
      this.pins?.change(
        (slug) =>
          slug === selected || slug === hovered
            ? LEVEL.focused
            : shown.has(slug)
              ? LEVEL.shown
              : LEVEL.hidden,
        focus ? [focus.longitude, focus.latitude] : OLD_RIYADH,
      );
    });

    let onlySaved = false;
    effect(() => {
      const [map, savedOnly] = [this.map(), this.savedOnly()];
      if (!map || savedOnly === onlySaved) return;
      onlySaved = savedOnly;
      untracked(() => {
        if (this.selectedSlug() || this.tourView()) return;
        const saved = this.companies().filter(({ slug }) => this.savedSlugs().has(slug));
        if (savedOnly && saved.length)
          this.frame(
            map,
            saved.map((company): Position => [company.longitude, company.latitude]),
          );
        else if (!savedOnly) this.goHome();
      });
    });

    let touring = false;
    effect(() => {
      const map = this.map();
      const view = this.tourView();
      if (!map) return;
      this.pins?.setSmall(!!view);
      if (view) this.followTour(map, view, touring ? 3600 : 6000);
      else if (touring) this.goHome(3600);
      touring = !!view;
    });

    let previous: string | null = null;
    effect(() => {
      const map = this.map();
      const slug = this.selectedSlug();
      const company = this.bySlug().get(slug ?? '');
      if (!map || slug === previous) return;
      this.building?.clear();
      this.streetSpots.emit(null);
      if (company) {
        const at: Position = [company.longitude, company.latitude];
        const { color } = this.looks().get(company.categorySlug) ?? sectorLook('');
        this.visit(map, company);
        // Outlines only exist in tiles for close views, so this waits until the camera is there.
        map.once('idle', () => {
          if (this.selectedSlug() !== slug || this.engineName !== 'maplibre') return;
          this.building?.show(at, color);
          this.streetSpots.emit(findStreetSpots(loadedStreets(map), at));
        });
      } else if (previous) this.goHome();
      previous = slug;
    });

    effect(() => {
      const map = this.map();
      const lang = this.i18n.lang();
      if (!map) return;
      if (this.engineName === 'maplibre') {
        for (const layer of NAMED_LAYERS) map.setLayoutProperty(layer, 'text-field', placeName(lang));
      } else (map as unknown as { setLanguage(lang: string): void }).setLanguage(lang);
    });

    effect(() => {
      const map = this.map();
      const company = this.bySlug().get(this.hoveredSlug() ?? '');
      const element = this.tooltip().nativeElement;
      element.hidden = !company;
      if (!map || !company) return;
      const place = () => {
        const { x, y } = map.project([company.longitude, company.latitude]);
        element.style.transform = `translate(${x}px, ${y}px) translate(-50%, 16px)`;
      };
      place();
      map.on('move', place);
      return () => map.off('move', place);
    });

    effect(() => {
      const fix = this.trip.location.fix();
      const map = this.map();
      if (!map) return;
      this.tripLayer?.setPosition(fix);
      if (!fix) this.wantsMe = true;
      else if (fix.source === 'device' && this.wantsMe && !untracked(this.tourView))
        untracked(() => this.flyToMe(fix.at));
    });

    effect(() => {
      const route = this.trip.route();
      const map = this.map();
      if (!map) return;
      this.tripLayer?.setRoute(route?.line.points ?? null);
      if (route && untracked(this.trip.phase) !== 'moving') this.frame(map, route.line.points);
    });

    effect(() => {
      const [map, phase, here] = [this.map(), this.trip.phase(), this.trip.onRoute()];
      const fix = this.trip.location.fix();
      if (!map || phase !== 'moving' || !here || !fix) return;
      this.tripLayer?.setProgress(here.along / untracked(this.trip.route)!.line.length);
      if (!this.trip.keepCentred()) return;
      map.easeTo({
        center: fix.at as [number, number],
        zoom: 17.2,
        pitch: 64,
        bearing: here.bearing,
        padding: this.padding(),
        duration: this.time(1000),
        easing: (t) => t,
      });
    });

    effect(() => {
      const [map, arrived] = [this.map(), this.trip.phase() === 'arrived'];
      const company = untracked(this.trip.destination);
      if (!map || !arrived || !company) return;
      map.flyTo({
        center: [company.longitude, company.latitude],
        zoom: 17,
        pitch: 45,
        padding: this.padding(),
        duration: this.time(1800),
      });
    });

    effect(() => {
      const map = this.map();
      if (map) map.getCanvas().style.cursor = this.trip.phase() === 'choosing' ? 'crosshair' : '';
    });

    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.pins?.destroy();
      this.tripLayer?.destroy();
      this.map()?.remove();
    });
  }

  protected zoom(by: number): void {
    const map = this.map();
    map?.easeTo({ zoom: map.getZoom() + by, duration: this.time(400) });
  }

  protected toggleBase(): void {
    const map = this.map();
    if (!map) return;
    this.base.update((base) => (base === 'photos' ? 'streets' : 'photos'));
    showBaseMap(map, this.base());
  }

  protected toggleTilt(): void {
    const map = this.map();
    map?.easeTo({ pitch: map.getPitch() > 20 ? 0 : TILT, duration: this.time(900) });
  }

  protected showMe(): void {
    const fix = this.trip.location.fix();
    if (this.trip.phase() === 'moving') return this.trip.keepCentred.set(true);
    if (fix?.source === 'device') return this.flyToMe(fix.at);
    this.trip.location.start();
  }

  private flyToMe(at: Position): void {
    this.wantsMe = false;
    if (this.trip.phase() !== 'off' || distanceBetween(at, CITY_CENTER) > CITY_RADIUS_M) return;
    this.map()?.flyTo({
      center: at as [number, number],
      zoom: 14.5,
      pitch: 50,
      padding: this.padding(),
      duration: this.time(2400),
    });
  }

  /** Shows a whole route or group of places, from straight above so that no tower hides it. */
  private frame(map: EngineMap, points: readonly Position[]): void {
    const [lngs, lats] = [points.map((p) => p[0]), points.map((p) => p[1])];
    map.stop();
    map.setPadding(this.padding());
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: 60, maxZoom: 16.5, pitch: 0, bearing: 0, duration: this.time(1800) },
    );
  }

  /** The part of the map that panels cover. The camera aims at the middle of the rest. */
  private padding(): { top: number; bottom: number; left: number; right: number } {
    const { clientWidth: width, clientHeight: height } = this.container().nativeElement;
    const onLanding = !!this.tourView();
    if (width < WIDE)
      return onLanding
        ? { top: 72, bottom: height * 0.68 - 72, left: 0, right: 0 }
        : { top: 0, bottom: height * 0.42, left: 0, right: 0 };
    const side = onLanding ? width * PAPER : PANEL_PX;
    return this.i18n.lang() === 'ar'
      ? { top: 0, bottom: 0, left: 0, right: side }
      : { top: 0, bottom: 0, left: side, right: 0 };
  }

  protected goHome(ms = 2200): void {
    this.map()?.flyTo({ ...this.homeView(), duration: this.time(ms) });
  }

  private async start(): Promise<void> {
    this.statusChange.emit('loading');
    try {
      const engine = await loadMapEngine(this.env.mapboxToken);
      if (this.destroyed) return;
      this.engineName = engine.name;
      const map = engine.createMap({
        container: this.container().nativeElement,
        ...this.openingView(),
        maxPitch: 76,
        minZoom: 8,
        attributionControl: { compact: true },
      });
      const fail = () => this.map() ?? this.statusChange.emit('failed');
      const timeout = setTimeout(fail, 20_000);
      map.on('error', (event) => {
        console.error('Map error:', event.error?.message);
        // A rejected Mapbox token. Single missing tiles are not fatal.
        const status = (event.error as { status?: number } | undefined)?.status;
        if (status === 401 || status === 403) fail();
      });
      map.once('load', () => {
        clearTimeout(timeout);
        if (this.destroyed) return map.remove();
        if (engine.name === 'maplibre') void addCityDetails(map, () => this.destroyed);
        this.hasStreetMap.set(engine.name === 'maplibre');
        if (engine.name === 'maplibre') this.building = new CompanyBuilding(map);
        this.pins = new CompanyPins(map, engine.name === 'mapbox', this.reducedMotion);
        this.tripLayer = new TripLayer(map, engine.name === 'mapbox', this.reducedMotion);
        this.listen(map);
        this.map.set(map);
        this.statusChange.emit('ready');
      });
    } catch (error) {
      console.error('Map failed to start:', error);
      if (!this.destroyed) this.statusChange.emit('failed');
    }
  }

  private listen(map: EngineMap): void {
    let hovered: string | null = null;
    map.on('click', (event) => {
      if (this.trip.phase() === 'choosing') this.trip.startFrom([event.lngLat.lng, event.lngLat.lat]);
      else this.companySelect.emit(this.pins?.slugAt(event.point) ?? null);
    });
    map.on('dragstart', () => this.trip.keepCentred.set(false));
    map.on('mousemove', (event) => {
      if (this.trip.phase() === 'choosing') return;
      const slug = this.pins?.slugAt(event.point) ?? null;
      if (slug === hovered) return;
      hovered = slug;
      map.getCanvas().style.cursor = slug ? 'pointer' : '';
      this.companyHover.emit(slug);
    });
    map.on('mouseout', () => {
      if (hovered) this.companyHover.emit((hovered = null));
    });
  }

  private playIntro(map: EngineMap): void {
    this.introDone = true;
    if (!this.selectedSlug() && !this.tourView()) this.goHome(4200);
  }

  private followTour(map: EngineMap, view: CityView, ms: number): void {
    const wide = this.container().nativeElement.clientWidth >= WIDE;
    map.flyTo({
      ...view,
      zoom: view.zoom - (wide ? 0 : 1.1),
      padding: this.padding(),
      duration: this.time(ms),
      curve: 1.3,
    });
  }

  private visit(map: EngineMap, company: CompanyPoint): void {
    const bearing = map.getBearing() + 35;
    const center: [number, number] = [company.longitude, company.latitude];
    const essential = { center, padding: this.padding() };
    map.flyTo({ ...essential, zoom: 16, pitch: 60, bearing, duration: this.time(2800), curve: 1.35 });
  }

  /** Where the camera waits before the first flight: a little back from its goal. */
  private openingView(): CityView {
    const view = this.tourView();
    return view
      ? { ...view, zoom: view.zoom - 1.2, pitch: 45, bearing: view.bearing - 25 }
      : { center: CITY_CENTER, zoom: this.homeView().zoom - 1.4, pitch: 0, bearing: 0 };
  }

  private homeView() {
    const wide = this.container().nativeElement.clientWidth >= WIDE;
    return {
      center: CITY_CENTER,
      zoom: wide ? 11.6 : 10.6,
      pitch: TILT,
      bearing: -14,
      padding: this.padding(),
    };
  }

  private time(ms: number): number {
    return this.reducedMotion ? 0 : ms;
  }
}
