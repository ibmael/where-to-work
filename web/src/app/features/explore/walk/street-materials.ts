import {
  CanvasTexture,
  EquirectangularReflectionMapping,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
} from 'three';

type Draw = (c: CanvasRenderingContext2D, width: number, height: number) => void;

function paint(width: number, height: number, draw: Draw): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [width, height];
  draw(canvas.getContext('2d')!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

/** Fine dust, so that large surfaces do not look like plastic. */
function grain(c: CanvasRenderingContext2D, width: number, height: number, strength: number): void {
  const image = c.getImageData(0, 0, width, height);
  let seed = 7;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 16_807) % 2_147_483_647;
    const shift = (seed / 2_147_483_647 - 0.5) * strength;
    for (let k = 0; k < 3; k++) image.data[i + k] += shift;
  }
  c.putImageData(image, 0, 0);
}

function pane(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  c.fillStyle = 'rgb(0 0 0 / 0.2)';
  c.fillRect(x - 6, y - 6, w + 12, h + 14);
  const glass = c.createLinearGradient(x, y, x + w, y + h);
  glass.addColorStop(0, '#6d7f8a');
  glass.addColorStop(0.5, '#33414b');
  glass.addColorStop(1, '#4f626e');
  c.fillStyle = glass;
  c.fillRect(x, y, w, h);
  c.fillStyle = '#e8e6e0';
  c.fillRect(x + w / 2 - 2, y, 4, h);
  c.fillStyle = 'rgb(255 255 255 / 0.75)';
  c.fillRect(x - 9, y + h + 4, w + 18, 7);
}

/** Two floors of windows, 14 m wide and 6.6 m high. */
const upperFloors: Draw = (c, width, height) => {
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, width, height);
  const [bay, floor] = [width / 4, height / 2];
  for (let row = 0; row < 2; row++) {
    c.fillStyle = 'rgb(0 0 0 / 0.1)';
    c.fillRect(0, (row + 1) * floor - 5, width, 5);
    for (let column = 0; column < 4; column++) {
      const wide = (row + column) % 3 !== 1;
      const w = bay * (wide ? 0.42 : 0.24);
      pane(c, column * bay + (bay - w) / 2, row * floor + floor * 0.24, w, floor * 0.46);
      if (!wide) {
        c.fillStyle = '#d5d3cc';
        c.fillRect(column * bay + bay * 0.68, row * floor + floor * 0.55, bay * 0.2, floor * 0.17);
      }
    }
  }
  grain(c, width, height, 12);
};

/** The floor at the street, 14 m wide and 3.6 m high: a gate, a door and barred windows. */
const streetFloor: Draw = (c, width, height) => {
  c.fillStyle = '#f0ece4';
  c.fillRect(0, 0, width, height);
  c.fillStyle = 'rgb(0 0 0 / 0.12)';
  c.fillRect(0, height * 0.86, width, height * 0.14);
  c.fillStyle = '#6a5a4a';
  c.fillRect(width * 0.06, height * 0.22, width * 0.24, height * 0.78);
  c.fillStyle = 'rgb(255 255 255 / 0.16)';
  for (let i = 1; i < 8; i++) c.fillRect(width * (0.06 + i * 0.03), height * 0.22, 3, height * 0.78);
  c.fillStyle = '#4d4238';
  c.fillRect(width * 0.44, height * 0.3, width * 0.09, height * 0.7);
  pane(c, width * 0.64, height * 0.3, width * 0.1, height * 0.36);
  pane(c, width * 0.84, height * 0.3, width * 0.1, height * 0.36);
  grain(c, width, height, 14);
};

/** Frames between the glass of a tower, 6 m wide and 7.6 m high. White is glass, dark is frame. */
const glassFrames: Draw = (c, width, height) => {
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#8b959b';
  for (let column = 0; column < 4; column++) c.fillRect((column * width) / 4, 0, 3, height);
  c.fillStyle = '#717c83';
  for (let row = 0; row < 2; row++) c.fillRect(0, ((row + 1) * height) / 2 - 12, width, 12);
};

/** Walls by the metre. Each building tints them with its own colour. */
export function wallMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ map: paint(1024, 512, upperFloors), vertexColors: true });
  const extra = {
    streetFloor: { value: paint(1024, 256, streetFloor) },
    glassFrames: { value: paint(256, 256, glassFrames) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, extra);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D streetFloor;\nuniform sampler2D glassFrames;\nfloat isGlass;',
      )
      .replace(
        '#include <map_fragment>',
        `vec4 upperWall = texture2D(map, vec2(vMapUv.x / 14.0, (vMapUv.y - 3.6) / 6.6));
         vec4 lowerWall = texture2D(streetFloor, vec2(vMapUv.x / 14.0, vMapUv.y / 3.6));
         vec4 glassWall = texture2D(glassFrames, vec2(vMapUv.x / 6.0, vMapUv.y / 7.6));
         vec4 stoneWall = mix(upperWall, lowerWall, step(vMapUv.y, 3.6));
         isGlass = step(vColor.r, vColor.b);
         diffuseColor *= mix(stoneWall, glassWall, isGlass);`,
      )
      // Glass shows the sky it faces: bright from below, darker towards the street.
      .replace(
        '#include <opaque_fragment>',
        `vec3 seen = reflect(-normalize(vViewPosition), normal);
         float height = dot(seen, normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz));
         vec3 mirrored = mix(vec3(0.16, 0.19, 0.2), vec3(0.62, 0.72, 0.78), smoothstep(-0.12, 0.06, height));
         mirrored = mix(mirrored, vec3(0.13, 0.31, 0.53), smoothstep(0.08, 0.9, height));
         float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
         vec3 glass = mix(outgoingLight * 0.4, mirrored, 0.5 + edge * 0.4) * glassWall.rgb;
         outgoingLight = mix(outgoingLight, glass, isGlass);
         #include <opaque_fragment>`,
      );
  };
  material.addEventListener('dispose', () => {
    material.map?.dispose();
    for (const { value } of Object.values(extra)) value.dispose();
  });
  return material;
}

/** Light paving with joints, for the strip beside each street. */
export function pavementMaterial(): MeshLambertMaterial {
  const map = paint(256, 256, (c, width, height) => {
    c.fillStyle = '#c9c0b0';
    c.fillRect(0, 0, width, height);
    c.fillStyle = 'rgb(70 60 48 / 0.28)';
    for (let i = 0; i < 24; i++) c.fillRect((i * width) / 24, 0, 1, height);
    for (let i = 0; i < 4; i++) c.fillRect(0, (i * height) / 4, width, 2);
    grain(c, width, height, 24);
  });
  map.repeat.set(1, 1 / 2);
  const material = new MeshLambertMaterial({
    map,
    polygonOffset: true,
    polygonOffsetFactor: -0.5,
    polygonOffsetUnits: -2,
  });
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

export const dust = (): CanvasTexture =>
  paint(256, 256, (c, width, height) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, width, height);
    grain(c, width, height, 110);
  });

/** The aerial photo as ground. Close to the eyes, where its pixels would show, it turns into soft dusty soil. */
export function groundPhoto(map: Texture, dustMap: Texture, metres: number): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ map });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['dustMap'] = { value: dustMap };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D dustMap;')
      .replace(
        '#include <map_fragment>',
        `vec3 photo = texture2D(map, vMapUv).rgb;
         vec3 soil = texture2D(map, vMapUv, 4.0).rgb * 0.55 + vec3(0.17, 0.145, 0.11);
         float speck = texture2D(dustMap, vMapUv * ${(metres / 2.5).toFixed(2)}).r;
         float close = 1.0 - smoothstep(8.0, 60.0, length(vViewPosition));
         diffuseColor.rgb *= mix(photo, soil * (0.72 + speck * 1.2), close * 0.85);`,
      );
  };
  return material;
}

/** Asphalt with worn edges, and a dashed line on the wider streets. */
export function roadMaterial(dashes: boolean): MeshLambertMaterial {
  const map = paint(256, 512, (c, width, height) => {
    c.fillStyle = '#6b6966';
    c.fillRect(0, 0, width, height);
    c.fillStyle = 'rgb(40 38 36 / 0.16)';
    for (const x of [0.2, 0.42, 0.58, 0.8]) c.fillRect(width * (x - 0.05), 0, width * 0.1, height);
    c.fillStyle = '#cfc8ba';
    c.fillRect(0, 0, width * 0.025, height);
    c.fillRect(width * 0.975, 0, width * 0.025, height);
    if (dashes) {
      c.fillStyle = '#eeeae0';
      c.fillRect(width * 0.49, 0, width * 0.02, height * 0.45);
    }
    grain(c, width, height, 26);
  });
  map.repeat.set(1, 1 / 9);
  const material = new MeshLambertMaterial({
    map,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  material.addEventListener('dispose', () => map.dispose());
  return material;
}

export const HAZE = '#dfe5e6';

/** A clear dusty sky that ends in the same haze as the streets. */
export function sky(): CanvasTexture {
  const texture = paint(16, 512, (c, width, height) => {
    const air = c.createLinearGradient(0, 0, 0, height);
    air.addColorStop(0, '#5b94c9');
    air.addColorStop(0.3, '#93bcdc');
    air.addColorStop(0.47, '#d3dfe5');
    air.addColorStop(0.5, HAZE);
    c.fillStyle = air;
    c.fillRect(0, 0, width, height);
  });
  texture.mapping = EquirectangularReflectionMapping;
  return texture;
}
