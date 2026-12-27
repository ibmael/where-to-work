import type { CustomLayerInterface, CustomRenderMethodInput } from 'maplibre-gl';
import { DirectionalLight, Matrix4, Mesh, PerspectiveCamera, Scene, Vector4, WebGLRenderer } from 'three';
import type { EngineMap } from './map-engine';
import { Solid, towerGeometry } from './tower-geometry';
import { skyReflection, towerMaterial } from './tower-material';

const EARTH_M = 40_075_016.686;
const FROM_ZOOM = 11.5;

export interface CityModel {
  readonly origin: [number, number];
  readonly names: readonly { en: string; ar: string; at: [number, number] }[];
  readonly solids: readonly Solid[];
}

/** Riyadh's taller buildings as lit 3D models, drawn into the map's own canvas and depth. */
export class CityTowers implements CustomLayerInterface {
  readonly id = 'towers';
  readonly type = 'custom';
  readonly renderingMode = '3d';
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly toMercator: Matrix4;
  private renderer?: WebGLRenderer;
  private map?: EngineMap;

  constructor(private readonly model: CityModel) {
    const [lng, lat] = model.origin;
    const sin = Math.sin((lat * Math.PI) / 180);
    const scale = 1 / (EARTH_M * Math.cos((lat * Math.PI) / 180));
    this.toMercator = new Matrix4()
      .makeTranslation(lng / 360 + 0.5, 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI), 0)
      .scale({ x: scale, y: -scale, z: scale } as never);
  }

  onAdd(map: unknown, gl: WebGL2RenderingContext): void {
    this.map = map as EngineMap;
    this.renderer = new WebGLRenderer({ canvas: gl.canvas, context: gl, antialias: true });
    this.renderer.autoClear = false;
    const sun = new DirectionalLight('#ffe9c4', 3);
    sun.position.set(0.32, -0.55, 0.77);
    this.scene.add(sun, new Mesh(towerGeometry(this.model.solids), towerMaterial()));
    this.scene.environment = skyReflection(this.renderer);
    // The camera's frustum is only known as one matrix, so the mesh is always drawn.
    for (const child of this.scene.children) child.frustumCulled = false;
    this.renderer.resetState();
  }

  render(_gl: unknown, { defaultProjectionData }: CustomRenderMethodInput): void {
    if (!this.renderer || !this.map || this.map.getZoom() < FROM_ZOOM) return;
    const full = new Matrix4()
      .fromArray(defaultProjectionData.mainMatrix as unknown as number[])
      .multiply(this.toMercator);
    // The one point that every sight line passes through is the camera. Reflections need to know it.
    const eye = new Vector4(0, 0, 1, 0).applyMatrix4(full.clone().invert());
    this.camera.position.set(eye.x / eye.w, eye.y / eye.w, eye.z / eye.w);
    this.camera.updateMatrixWorld();
    this.camera.projectionMatrix.copy(full).multiply(this.camera.matrixWorld);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
  }

  onRemove(): void {
    this.scene.environment?.dispose();
    for (const child of this.scene.children) {
      if (!(child instanceof Mesh)) continue;
      child.geometry.dispose();
      child.material.dispose();
    }
    this.renderer?.dispose();
  }
}
