import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2, Vector3 } from 'three';

export const STYLES = ['glass', 'stone', 'blue', 'silver', 'gold', 'roof'] as const;
export type TowerStyle = (typeof STYLES)[number];

/** One entry of towers.json. Heights and x,y positions are in metres. */
export interface Solid {
  readonly style: TowerStyle;
  readonly seed: number;
  readonly z: readonly number[];
  readonly rings: readonly (readonly number[])[];
}

/** Corners sharper than this stay sharp. Gentler ones are shaded as one curved wall. */
const CREASE = Math.cos((32 * Math.PI) / 180);

/**
 * Joins every tower into one mesh, so the city costs one draw call. `facade` holds metres along the wall,
 * metres above the ground, the style's index and a number that varies the look between towers.
 */
export function towerGeometry(solids: readonly Solid[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const facade: number[] = [];
  const push = (p: Vector3, n: Vector3, u: number, v: number, style: TowerStyle, seed: number) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    facade.push(u, v, STYLES.indexOf(style), seed);
  };

  for (const { style, seed, z, rings } of solids) {
    const plans = rings.map(toPoints);
    const straight = plans.length === 1;
    for (let level = 0; level < z.length - 1; level++) {
      const low = plans[straight ? 0 : level];
      const high = plans[straight ? 0 : level + 1];
      const at = (ring: Vector2[], i: number, height: number) => {
        const point = ring[(i + ring.length) % ring.length];
        return new Vector3(point.x, point.y, height);
      };
      const walls = low.map((_, i) => {
        const a = at(low, i, z[level]);
        const along = at(low, i + 1, z[level]).sub(a);
        const up = at(high, i, z[level + 1]).sub(a);
        return along.cross(up).normalize();
      });
      let u = 0;
      for (let i = 0; i < low.length; i++) {
        const corners = [
          at(low, i, z[level]),
          at(low, i + 1, z[level]),
          at(high, i + 1, z[level + 1]),
          at(high, i, z[level + 1]),
        ];
        const width = corners[0].distanceTo(corners[1]);
        if (width < 0.01) continue;
        const wall = walls[i];
        const start = blend(wall, walls[(i - 1 + low.length) % low.length]);
        const end = blend(wall, walls[(i + 1) % low.length]);
        for (const corner of [0, 1, 2, 0, 2, 3]) {
          const isEnd = corner === 1 || corner === 2;
          push(corners[corner], isEnd ? end : start, u + (isEnd ? width : 0), corners[corner].z, style, seed);
        }
        u += width;
      }
    }
    const top = plans[plans.length - 1];
    const up = new Vector3(0, 0, 1);
    for (const face of ShapeUtils.triangulateShape(top, []))
      for (const i of face) push(new Vector3(top[i].x, top[i].y, z[z.length - 1]), up, 0, 0, 'roof', seed);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('facade', new BufferAttribute(new Float32Array(facade), 4));
  return geometry;
}

const blend = (wall: Vector3, neighbour: Vector3): Vector3 =>
  wall.dot(neighbour) > CREASE ? wall.clone().add(neighbour).normalize() : wall;

const toPoints = (flat: readonly number[]): Vector2[] =>
  Array.from({ length: flat.length / 2 }, (_, i) => new Vector2(flat[i * 2], flat[i * 2 + 1]));
