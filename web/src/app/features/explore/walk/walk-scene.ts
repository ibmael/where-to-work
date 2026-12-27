import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Fog,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  PerspectiveCamera,
  Raycaster,
  Scene,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { Buildings, ROAD_KINDS, ROAD_WIDTHS, Map as TerrainMap, Roads, Tile, Utils } from 'three-map-terrain';
import { Position, bearingTo } from '../trip/line';
import { houses } from './houses';
import {
  HAZE,
  dust,
  groundPhoto,
  pavementMaterial,
  roadMaterial,
  sky,
  wallMaterial,
} from './street-materials';
import { EYE, Move, Stance, clamp, step } from './walker';

const ZOOM = 17;
/** Tiles of about 280 m on each side of the visitor. */
const AROUND = 2;
const RIYADH_ALTITUDE_M = 600;
const PHOTOS =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const PHOTO_CREDIT = 'Imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community';
const SMALL_ROADS = ['minor', 'service', 'track'];
/** The visitor stops this far from a wall. */
const ARM_M = 1.6;
const PAVEMENT_M = 1.6;
/** Turns to try when a wall is in the way, so that the visitor slides along it. */
const AROUND_WALL = [0, 25, -25, 50, -50, 75, -75];
const ARRIVAL_MS = 4200;
const READY_WITHIN_MS = 25_000;
const SUN = new Vector3(0.45, -0.6, 0.85).normalize();

export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

/** The streets around a company at walking height: real outlines, streets and roofs, in modelled walls. */
export class WalkScene {
  readonly moves = new Set<Move>();
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(62, 1, 0.3, 4000);
  private readonly sun = new DirectionalLight('#fff3dc', 3);
  private readonly fog = new Fog(HAZE, 260, 680);
  private readonly walls = wallMaterial();
  private readonly plainRoof = new MeshLambertMaterial({ color: '#cfc3ae' });
  private readonly roads = [roadMaterial(true), roadMaterial(false)];
  private readonly pavement = pavementMaterial();
  private readonly dust = dust();
  private readonly sky = sky();
  private readonly map: TerrainMap;
  private readonly buildings: Buildings;
  private readonly roofs = new Map<string, { tile: Tile; meshes: Mesh[] }>();
  /** Aerial photos by tile, for roofs. */
  private readonly photos = new Map<string, MeshLambertMaterial>();
  private readonly ray = new Raycaster();
  private readonly resizing: ResizeObserver;
  private readonly home: Stance;
  private stance: Stance;
  private ground = 0;
  private sign = new Vector3();
  private arrival: number;
  private frame = 0;
  private last = 0;
  private tile = '';
  private destroyed = false;

  constructor(
    private readonly container: HTMLElement,
    start: { readonly at: Position; readonly heading: number },
    private readonly company: Position,
    private readonly reducedMotion: boolean,
    private readonly onFrame: (company: ScreenPoint | null) => void,
  ) {
    const heading = this.headingWithCompany(start);
    this.home = this.stance = { ...start, heading, pitch: 6, eye: EYE.start };
    this.arrival = reducedMotion ? 0 : 1;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container.append(this.renderer.domElement);

    this.camera.up.set(0, 0, 1);
    this.scene.background = this.sky;
    // Three.js expects Y to be up in a sky image, but here Z is.
    this.scene.backgroundRotation.set(Math.PI / 2, 0, 0);
    this.scene.fog = this.fog;
    this.scene.add(new HemisphereLight('#dcebf5', '#b9a688', 1.7), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.4;
    Object.assign(this.sun.shadow.camera, {
      left: -150,
      right: 150,
      top: 150,
      bottom: -150,
      near: 1,
      far: 700,
    });

    const [lon, lat] = start.at;
    this.map = new TerrainMap({
      location: { lat, lon },
      source: { url: PHOTOS, maxZoom: 19, attribution: PHOTO_CREDIT },
      options: {
        zoom: ZOOM,
        nTiles: AROUND * 2 + 1,
        // One unit is one metre.
        tileSize: Utils.tileWidth(lat, ZOOM),
        tileSegments: 24,
        exaggeration: 1,
        baseAltitude: RIYADH_ALTITUDE_M,
      },
      material: {
        create: ({ texture, tile }) => this.groundMaterial(texture, tile),
      },
    });
    this.buildings = this.map.addLayer(
      new Buildings({
        source: houses(),
        featureColors: true,
        clip: false,
        material: (part) => (part === 'walls' ? this.walls : part === 'roofs' ? this.plainRoof : undefined),
      }),
    );
    this.buildings.onTileDrawn((tile) => this.dressBuildings(tile));
    const isMain = (kind: string) => !SMALL_ROADS.includes(kind) && kind !== 'path' && kind !== 'rail';
    [ROAD_KINDS.filter(isMain), ROAD_KINDS.filter((kind) => SMALL_ROADS.includes(kind))].forEach(
      (kinds, i) => {
        const roads = this.map.addLayer(
          new Roads({
            source: { api: 'openfreemap' },
            kinds,
            material: (part) => (part === 'surface' || part === 'deck' ? this.roads[i] : undefined),
          }),
        );
        roads.onTileDrawn(() => roads.group.traverse((object) => (object.receiveShadow = true)));
      },
    );
    const kinds = ROAD_KINDS.filter((kind) => kind !== 'path' && kind !== 'rail' && kind !== 'track');
    const pavement = this.map.addLayer(
      new Roads({
        source: { api: 'openfreemap' },
        kinds,
        bridges: false,
        widths: Object.fromEntries(kinds.map((kind) => [kind, ROAD_WIDTHS[kind] + PAVEMENT_M * 2])),
        material: (part) => (part === 'surface' ? this.pavement : undefined),
      }),
    );
    pavement.onTileDrawn(() => pavement.group.traverse((object) => (object.receiveShadow = true)));
    this.map.focus = this.camera.position;
    this.scene.add(this.map.terrain);

    this.resizing = new ResizeObserver(() => this.resize());
    this.resizing.observe(container);
    this.resize();
  }

  get credits(): string {
    return [...new Set(this.map.attributions)].join(' | ');
  }

  /** Resolves when the streets around the company are there to walk in. */
  async load(): Promise<void> {
    await this.map.init();
    await Promise.race([
      this.map.whenReady(),
      new Promise((resolve) => setTimeout(resolve, READY_WITHIN_MS)),
    ]);
    if (this.destroyed) return;
    if (!this.buildings.count) throw new Error('No buildings could be loaded');
    this.ground = this.groundAt(this.stance.at) ?? 0;
    this.sign = this.topOf(this.company);
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  look(dx: number, dy: number): void {
    const { heading, pitch } = this.stance;
    this.stance = {
      ...this.stance,
      heading: (heading - dx * 0.18 + 360) % 360,
      pitch: clamp(pitch + dy * 0.14, -80, 70),
    };
  }

  goHome(): void {
    this.stance = this.home;
    this.arrival = this.reducedMotion ? 0 : 0.5;
  }

  destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.resizing.disconnect();
    for (const layer of [...this.map.layers]) this.map.removeLayer(layer);
    this.map.clean();
    for (const thing of [
      this.walls,
      this.plainRoof,
      this.pavement,
      this.dust,
      ...this.roads,
      ...this.photos.values(),
      this.sky,
    ])
      thing.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick);
    const seconds = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.arrival = Math.max(0, this.arrival - (seconds * 1000) / ARRIVAL_MS);
    const next = step(this.stance, this.moves, seconds);
    this.stance = { ...next, at: this.wayPast(next) };
    const ground = this.groundAt(this.stance.at);
    if (ground !== undefined) this.ground += (ground - this.ground) * (1 - Math.exp(-8 * seconds));
    this.keepCityAround();
    this.render();
  };

  private render(): void {
    const { camera, stance, sun } = this;
    const above = this.arrival ** 3;
    const { x, y } = this.toScene(stance.at);
    const eye = stance.eye + above * 210;
    camera.position.set(x, y, this.ground + eye);
    const heading = (stance.heading * Math.PI) / 180;
    const pitch = ((stance.pitch - above * 46) * Math.PI) / 180;
    camera.lookAt(
      x + Math.sin(heading) * Math.cos(pitch),
      y + Math.cos(heading) * Math.cos(pitch),
      this.ground + eye + Math.sin(pitch),
    );
    this.fog.near = 220 + eye * 0.6;
    this.fog.far = 660 + eye * 0.5;
    // The shadows move in whole steps, otherwise their edges shimmer.
    const [sx, sy] = [Math.round(x / 20) * 20, Math.round(y / 20) * 20];
    sun.target.position.set(sx, sy, this.ground);
    sun.position.copy(SUN).multiplyScalar(330).add(sun.target.position);
    this.renderer.render(this.scene, camera);
    this.onFrame(this.companyOnScreen());
  }

  private companyOnScreen(): ScreenPoint | null {
    const point = this.sign.clone().project(this.camera);
    if (point.z > 1) return null;
    const { clientWidth: width, clientHeight: height } = this.container;
    return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
  }

  /** The next place to stand: straight on, along a wall, or where the visitor already is. */
  private wayPast(next: Stance): Position {
    const { at } = this.stance;
    if (next.at === at) return at;
    const [east, north] = [next.at[0] - at[0], next.at[1] - at[1]];
    for (const turn of AROUND_WALL) {
      const [sin, cos] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      // Slower the more they have to turn.
      const to: Position = [
        at[0] + (east * cos - north * sin) * cos,
        at[1] + (east * sin + north * cos) * cos,
      ];
      if (!this.hitsWall({ ...next, at: to })) return to;
    }
    return at;
  }

  private hitsWall(next: Stance): boolean {
    const [from, to] = [this.toScene(this.stance.at), this.toScene(next.at)];
    const direction = to.sub(from);
    this.ray.far = direction.length() + ARM_M;
    this.ray.set(from.setZ(this.ground + next.eye), direction.normalize());
    return !!this.buildings.pick(this.ray);
  }

  /** Just above the roof at a place, or above a house's height where there is no building. */
  private topOf(place: Position): Vector3 {
    const at = this.toScene(place);
    this.ray.far = 1000;
    this.ray.set(at.clone().setZ(900), new Vector3(0, 0, -1));
    const roof = this.buildings.pick(this.ray)?.point.z;
    return at.setZ((roof ?? (this.groundAt(place) ?? 0) + 7) + 3);
  }

  private toScene([lon, lat]: Position): Vector3 {
    const { x, y } = this.map.getPosition({ lat, lon, alt: 0 }, { loadTile: false });
    return new Vector3(x, y, 0);
  }

  private groundAt([lon, lat]: Position): number | undefined {
    return this.map.getTerrainPositionSync({ lat, lon }, { loadTile: false })?.z;
  }

  /** Loads the tiles ahead and drops those left behind when the visitor enters a new tile. */
  private keepCityAround(): void {
    const [lon, lat] = this.stance.at;
    const { x, y } = Utils.position2tile(lat, lon, ZOOM);
    if (this.tile === `${x}/${y}`) return;
    const first = !this.tile;
    this.tile = `${x}/${y}`;
    if (first) return;
    for (let i = x - AROUND; i <= x + AROUND; i++)
      for (let j = y - AROUND; j <= y + AROUND; j++)
        this.map.addTileSegment(i, j).catch((error) => console.warn('A part of the city is missing:', error));
    for (const tile of Object.values(this.map.tileCache))
      if (Math.max(Math.abs(tile.x - x), Math.abs(tile.y - y)) > AROUND + 1) {
        this.map.removeTileSegment(tile.x, tile.y);
        const key = keyOf(tile);
        this.photos.get(key)?.dispose();
        this.photos.delete(key);
        this.roofs.delete(key);
      }
  }

  private groundMaterial(texture: Texture | null, tile: Tile): MeshLambertMaterial {
    if (texture) {
      texture.anisotropy = 8;
      this.photos.get(keyOf(tile))?.dispose();
      this.photos.set(keyOf(tile), roofPhoto(texture));
      // Roofs of the tiles beside this one can reach into it.
      for (const { tile: owner } of [...this.roofs.values()])
        if (Math.abs(owner.x - tile.x) <= 1 && Math.abs(owner.y - tile.y) <= 1) this.dressRoofs(owner, tile);
    }
    tile.mesh.receiveShadow = true;
    return texture
      ? groundPhoto(texture, this.dust, this.map.options.tileSize)
      : new MeshLambertMaterial({ color: '#cdbb9b' });
  }

  private dressBuildings(tile: Tile): void {
    const roofs: Mesh[] = [];
    // The layer names what it draws "buildings roofs <tile>".
    for (const object of this.buildings.group.children) {
      if (!(object instanceof Mesh) || !object.name.endsWith(` ${tile.key()}`)) continue;
      object.castShadow = object.receiveShadow = true;
      if (object.name.includes(' roofs ')) roofs.push(object);
    }
    this.roofs.set(keyOf(tile), { tile, meshes: roofs });
    for (const other of Object.values(this.map.tileCache))
      if (Math.abs(other.x - tile.x) <= 1 && Math.abs(other.y - tile.y) <= 1) this.dressRoofs(tile, other);
  }

  /** Lays the part of the aerial photo that belongs to one tile over the roofs that another tile owns. */
  private dressRoofs({ x, y }: Tile, photographed: Tile): void {
    const photo = this.photos.get(keyOf(photographed));
    const size = this.map.options.tileSize;
    const [right, down] = [photographed.x - x, photographed.y - y];
    for (const roof of (photo && this.roofs.get(`${x}/${y}`)?.meshes) || []) {
      const { position, normal } = roof.geometry.attributes;
      const uv = new Float32Array(position.count * 2);
      let touches = false;
      for (let i = 0; i < position.count; i++) {
        const [u, v] = [position.getX(i) / size + 0.5 - right, position.getY(i) / size + 0.5 + down];
        uv.set([u, v], i * 2);
        touches ||= u > 0 && u < 1 && v > 0 && v < 1;
      }
      const name = keyOf(photographed);
      const old = roof.getObjectByName(name) as Mesh | undefined;
      if (old) old.material = photo!;
      if (old || !touches) continue;
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', position);
      geometry.setAttribute('normal', normal);
      geometry.setAttribute('uv', new BufferAttribute(uv, 2));
      geometry.setIndex(roof.geometry.index);
      const cover = new Mesh(geometry, photo);
      cover.name = name;
      cover.receiveShadow = true;
      // Only the roof itself answers to rays.
      cover.raycast = () => undefined;
      roof.add(cover);
    }
  }

  /** Turns towards the company as far as a narrow screen needs to show it. */
  private headingWithCompany({ at, heading }: { at: Position; heading: number }): number {
    const { clientWidth, clientHeight } = this.container;
    const halfHeight = Math.tan((this.camera.fov * Math.PI) / 360);
    const halfView = (Math.atan((halfHeight * clientWidth) / (clientHeight || 1)) * 180) / Math.PI;
    const company = bearingTo(at, this.company);
    const off = ((heading - company + 540) % 360) - 180;
    return (company + clamp(off, -halfView * 0.5, halfView * 0.5) + 360) % 360;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
}

const keyOf = ({ x, y }: Tile): string => `${x}/${y}`;

/** A photo that covers its own tile and nothing outside it. */
function roofPhoto(map: Texture): MeshLambertMaterial {
  const material = new MeshLambertMaterial({
    map,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      'if (vMapUv != clamp(vMapUv, 0.0, 1.0)) discard;\n#include <map_fragment>',
    );
  };
  return material;
}
