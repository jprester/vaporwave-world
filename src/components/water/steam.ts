// Steam over warm water, after three.js r188's webgpu_demo_hall: a
// VolumeNodeMaterial box over the pool, ray-marched, its density drifting 3D
// noise that rises off the surface and tears apart as it climbs. The demo
// lights its haze with a shadowed sun; here the steam only glows softly with
// the room's light (the demo's `scatteringEmissiveNode` part), so it needs no
// shadow map.
import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  Data3DTexture,
  LinearFilter,
  Mesh,
  RedFormat,
  RepeatWrapping,
  VolumeNodeMaterial,
  type ColorRepresentation,
} from "three/webgpu";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { tsl, type N } from "../tsl";
import { depthBehind, waterLayers, waterTime } from "./poolWater";

const { Fn, abs, color, float, fract, interleavedGradientNoise, length, max, screenCoordinate, screenUV, smoothstep, texture3D, vec2, vec3 } =
  tsl;

// One tileable 3D noise texture, shared by every steam volume: a single
// fetch instead of several procedural octaves.
let noise3D: Data3DTexture | null = null;
function sharedNoise3D() {
  if (noise3D) return noise3D;
  const size = 64;
  const data = new Uint8Array(size * size * size);
  const perlin = new ImprovedNoise();
  let i = 0;
  const s = 4 / size; // a 4-period lattice tiles over the texture
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const n = perlin.noise(x * s * 2, y * s * 2, z * s * 2) * 0.7 + perlin.noise(x * s * 5, y * s * 5, z * s * 5) * 0.3;
        data[i++] = 128 + 127 * Math.max(-1, Math.min(1, n * 1.6));
      }
  noise3D = new Data3DTexture(data, size, size, size);
  noise3D.format = RedFormat;
  noise3D.minFilter = noise3D.magFilter = LinearFilter;
  noise3D.wrapS = noise3D.wrapT = noise3D.wrapR = RepeatWrapping;
  noise3D.unpackAlignment = 1;
  noise3D.needsUpdate = true;
  return noise3D;
}

const STEAM_GAIN = 22;

export interface SteamOptions {
  waterY: number;
  // The basin's footprint: a box, or a circle (centre and radius).
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius?: number;
  height?: number; // how high it climbs before it's gone
  amount?: number;
  color?: ColorRepresentation; // the room's light in it
  steps?: number;
}

export function makeSteam(o: SteamOptions) {
  const height = o.height ?? 1.6;
  const noise = sharedNoise3D();
  const sample = (p: N) => texture3D(noise, p, 0).r;

  const material = new VolumeNodeMaterial();
  material.steps = o.steps ?? 28;
  material.transparent = true;
  material.depthWrite = false;
  material.blending = AdditiveBlending;
  // The volume is drawn without a depth test; this is what stops it at the
  // walls and floats in front of it. It reads the viewport, so the mesh goes
  // on the water layer below (see poolWater.ts), out of the mirrors.
  material.depthNode = depthBehind.sample(screenUV).r;
  // A jittered start per pixel hides the steps' banding.
  material.offsetNode = fract(interleavedGradientNoise(screenCoordinate).add(waterTime.mul(0.618)));

  const cx = (o.minX + o.maxX) / 2;
  const cz = (o.minZ + o.maxZ) / 2;
  const glow = color(new Color(o.color ?? "#ffe6f4")).mul(o.amount ?? 1);

  const steam = (p: N) => {
    // Inside the footprint, softly: 1 well inside, 0 past the edge.
    const shore = o.radius
      ? length(p.xz.sub(vec2(cx, cz))).sub(o.radius)
      : max(abs(p.x.sub(cx)).sub((o.maxX - o.minX) / 2), abs(p.z.sub(cz)).sub((o.maxZ - o.minZ) / 2));
    const overPool = smoothstep(-0.6, 0.2, shore).oneMinus();
    // Rising, drifting; the coarse noise curls the fine.
    const t = waterTime;
    const rise = vec3(t.mul(0.02), t.mul(-0.06), t.mul(0.01));
    const coarse = sample(p.mul(vec3(0.12, 0.2, 0.12)).add(rise.mul(0.5)));
    const fine = sample(p.mul(vec3(0.34, 0.5, 0.34)).add(rise).add(coarse.mul(0.6)));
    const climb = p.y.sub(o.waterY).div(height);
    // It tears apart as it climbs: the threshold rises with height.
    const wisps = smoothstep(climb.mul(0.35).add(0.3), climb.mul(0.2).add(0.75), coarse.mul(0.45).add(fine.mul(0.55)));
    return wisps.mul(smoothstep(0, 0.2, climb)).mul(smoothstep(0.2, 1, climb).oneMinus()).mul(overPool);
  };

  // No direct light on it: what it scatters is the room's glow. The volume
  // model scales emission by 0.01 per metre; a few metres of thick wisps
  // should come to a visible veil.
  material.scatteringNode = Fn(() => float(0));
  material.scatteringEmissiveNode = Fn(({ positionRay }: { positionRay: N }) => glow.mul(steam(positionRay)).mul(STEAM_GAIN));

  const pad = 0.2;
  const w = o.maxX - o.minX + pad * 2;
  const d = o.maxZ - o.minZ + pad * 2;
  const mesh = new Mesh(new BoxGeometry(w, height, d), material);
  mesh.position.set(cx, o.waterY + height / 2 + 0.01, cz);
  mesh.renderOrder = 3;
  mesh.layers.mask = waterLayers.mask;
  return {
    mesh,
    dispose: () => {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
