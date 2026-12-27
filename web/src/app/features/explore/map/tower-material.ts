import {
  BackSide,
  Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  WebGLRenderer,
} from 'three';

/**
 * Wall materials worked out per pixel: glass panes that mirror the sky, each hung at a slightly different
 * angle as real ones are, or stone with recessed windows. Colours are not in the map data, so they are
 * chosen from common Riyadh facades.
 */
export function towerMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ envMapIntensity: 0.95 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 facade;\nvarying vec4 vFacade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${WALLS}`)
      .replace('#include <color_fragment>', 'Wall wall = wallAt(vFacade);\ndiffuseColor.rgb = wall.color;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = wall.roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wall.metalness;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + wall.tilt);')
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        float haze = 1.0 - exp(-length(vViewPosition) / 16000.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.70, 0.66, 0.60), haze * 0.7);`,
      );
  };
  return material;
}

const WALLS = /* glsl */ `
varying vec4 vFacade;
struct Wall { vec3 color; float roughness; float metalness; vec3 tilt; };

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

/* 1 inside the gap between lines, 0 on a line. Fades to the average when lines get thinner than a pixel. */
float openness(float at, float size, float line) {
  float cell = at / size;
  float blur = fwidth(cell);
  float gap = line / size;
  float f = abs(fract(cell) - 0.5);
  float sharp = 1.0 - smoothstep(0.5 - gap * 0.5 - blur, 0.5 - gap * 0.5 + blur, f);
  return mix(sharp, 1.0 - gap, smoothstep(0.25, 0.7, blur));
}

Wall wallAt(vec4 facade) {
  float u = facade.x, z = facade.y, style = facade.z, seed = facade.w;
  float pick = fract(seed * 0.618034);
  Wall wall;
  wall.tilt = vec3(0.0);
  if (style > 4.5) {
    wall.color = mix(vec3(0.27, 0.25, 0.21), vec3(0.45, 0.42, 0.36), pick);
    wall.roughness = 0.95;
    wall.metalness = 0.0;
    return wall;
  }
  bool isStone = style > 0.5 && style < 1.5;
  float storey = isStone ? 3.6 : 4.0;
  float bay = isStone ? mix(2.6, 4.2, fract(pick * 7.0)) : 1.6;
  vec2 pane = floor(vec2(u / bay, z / storey));
  float far = smoothstep(0.25, 0.8, max(fwidth(u / bay), fwidth(z / storey)));
  float vary = mix(hash(pane + seed), 0.5, far);

  if (isStone) {
    vec3 stone = pick < 0.35 ? vec3(0.62, 0.47, 0.30) : pick < 0.65 ? vec3(0.72, 0.62, 0.48)
      : pick < 0.85 ? vec3(0.46, 0.31, 0.20) : vec3(0.60, 0.53, 0.44);
    float window = openness(u, bay, bay * 0.48) * openness(z, storey, storey * 0.45);
    if (z < 0.4) window = 0.0;
    float grime = 0.92 + 0.08 * smoothstep(0.0, 14.0, z);
    wall.color = mix(stone * grime, mix(vec3(0.10, 0.12, 0.14), vec3(0.26, 0.29, 0.31), vary), window);
    wall.roughness = mix(0.92, 0.16, window);
    wall.metalness = mix(0.0, 0.75, window);
    return wall;
  }

  vec3 glass = pick < 0.3 ? vec3(0.42, 0.62, 0.78) : pick < 0.6 ? vec3(0.34, 0.42, 0.48)
    : pick < 0.8 ? vec3(0.44, 0.62, 0.62) : vec3(0.60, 0.70, 0.76);
  vec3 frame = vec3(0.13, 0.15, 0.17);
  if (style > 1.5 && style < 2.5) glass = vec3(0.48, 0.70, 0.90);
  if (style > 2.5 && style < 3.5) { glass = vec3(0.36, 0.40, 0.42); frame = vec3(0.70, 0.71, 0.71); }
  if (style > 3.5) { glass = vec3(0.80, 0.56, 0.22); frame = vec3(0.52, 0.38, 0.18); }

  float open = openness(u, bay, 0.12) * openness(z, storey, style > 2.5 && style < 3.5 ? 1.7 : 0.5);
  wall.color = mix(frame, glass * mix(0.82, 1.14, vary), open);
  wall.roughness = mix(0.5, 0.07, open);
  wall.metalness = mix(0.6, 1.0, open);
  vec2 lean = vec2(hash(pane * 1.7 + seed), hash(pane * 2.3 - seed)) - 0.5;
  /* Whole walls are never perfectly flat either, which bends the reflected sky. */
  float bend = sin(z * 0.045 + seed) * 0.05 + sin(u * 0.11 + z * 0.02) * 0.03;
  wall.tilt = vec3(lean.x, -lean.x, lean.y) * 0.05 * (1.0 - far) * open + vec3(0.0, 0.0, bend + 0.2);
  return wall;
}
`;

/** What the glass mirrors: a pale afternoon sky, a dusty horizon with low buildings, and sand. */
export function skyReflection(renderer: WebGLRenderer): Texture {
  const sky = new Mesh(
    new SphereGeometry(10, 48, 32),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 dir; void main() { dir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 dir;
        void main() {
          vec3 d = normalize(dir);
          float turn = atan(d.y, d.x) * 14.0;
          float skyline = 0.035 + 0.05 * fract(sin(floor(turn) * 91.7) * 437.5);
          vec3 above = mix(vec3(0.52, 0.55, 0.56), vec3(0.09, 0.20, 0.40), pow(clamp(d.z, 0.0, 1.0), 0.42));
          vec3 below = mix(vec3(0.21, 0.20, 0.18), vec3(0.07, 0.075, 0.08), clamp(-d.z * 1.8, 0.0, 1.0));
          vec3 color = mix(below, above, smoothstep(skyline - 0.015, skyline + 0.015, d.z));
          vec3 sun = normalize(vec3(0.32, -0.55, 0.77));
          color += vec3(1.0, 0.93, 0.8) * (pow(max(dot(d, sun), 0.0), 500.0) * 14.0 + pow(max(dot(d, sun), 0.0), 12.0) * 0.35);
          gl_FragColor = vec4(color, 1.0);
        }`,
    }),
  );
  const scene = new Scene().add(sky);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(scene, 0.0, 0.1, 100);
  generator.dispose();
  sky.geometry.dispose();
  (sky.material as ShaderMaterial).dispose();
  return texture;
}
