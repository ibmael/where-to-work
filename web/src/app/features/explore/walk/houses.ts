import { PMTiles } from 'pmtiles';
import {
  BuildingFeature,
  BuildingSource,
  Ring,
  buildingsFromVectorTile,
  overtureProperties,
} from 'three-map-terrain';

const CATALOG = 'https://stac.overturemaps.org/catalog.json';
const TILES = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles';
const ZOOM = 14;
export const TOWER_M = 28;

/** Paints and stones that are common in Riyadh. The data has no colours. */
const WALLS = ['#f2ece0', '#faf6ee', '#e6dcc8', '#ddd1bb', '#f5f1e8', '#d9ccb8', '#ebe3d3', '#cfc4b2'];
/** Bluer than it is red: the wall material draws these as glass. */
export const GLASS = '#a9c3d3';

let archive: Promise<PMTiles> | null = null;

/** Old releases are deleted after two months, so the newest one is looked up. */
function openArchive(): Promise<PMTiles> {
  archive ??= fetch(CATALOG)
    .then((response) => {
      if (!response.ok) throw new Error(`Overture answered ${response.status}`);
      return response.json() as Promise<{ latest: string }>;
    })
    .then(({ latest }) => new PMTiles(`${TILES}/${latest}/buildings.pmtiles`))
    .catch((error) => {
      archive = null;
      throw error;
    });
  return archive;
}

/** Real outlines of nearly every building, from OpenStreetMap and Microsoft, collected by Overture Maps. */
export const houses = (): BuildingSource =>
  new BuildingSource({
    minZoom: ZOOM,
    maxZoom: ZOOM,
    attribution: '© OpenStreetMap contributors, Microsoft, Overture Maps Foundation',
    async load({ z, x, y, signal }) {
      const tile = await (await openArchive()).getZxy(z, x, y, signal);
      if (!tile) return [];
      const found = await buildingsFromVectorTile(
        tile.data,
        { z, x, y },
        { layers: ['building', 'building_part'], properties: overtureProperties },
      );
      return found.map(finish);
    },
  });

/** Adds what the data leaves out: a height that fits the building's size, and a colour. */
export function finish(building: BuildingFeature): BuildingFeature {
  const { geometry } = building;
  const outer = geometry.type === 'Polygon' ? geometry.coordinates[0] : geometry.coordinates[0][0];
  const chance = chanceAt(outer);
  const height = building.height ?? likelyHeight(areaOf(outer), chance);
  const color = height >= TOWER_M ? GLASS : WALLS[Math.floor(chance * WALLS.length)];
  return { ...building, height, color };
}

/** Villas have two or three floors, blocks of flats up to six, and malls and depots are wide and low. */
export function likelyHeight(squareMetres: number, chance: number): number {
  if (squareMetres < 60) return 3.4;
  if (squareMetres < 900) return 7.4 + chance * 4;
  if (squareMetres < 3000) return 10 + chance * 9;
  return 9 + chance * 6;
}

export function areaOf(ring: Ring): number {
  const [lng, lat] = ring[0];
  const perLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  const points = ring.map((p) => [(p[0] - lng) * perLng, (p[1] - lat) * 111_320]);
  let twice = 0;
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
    twice += x * nextY - nextX * y;
  });
  return Math.abs(twice) / 2;
}

/** A number from 0 to 1 that is always the same for the same building. */
function chanceAt([[lng, lat]]: Ring): number {
  const mixed = Math.sin(lng * 91_283.17 + lat * 47_629.31) * 43_758.5453;
  return mixed - Math.floor(mixed);
}
