// Pool water in TSL, after three.js r188's `webgpu_demo_hall` (the sunlit
// indoor pool, mrdoob/three.js#36036).
//
// - One field of waves, as the slope of the surface, bends both what is seen
//   in and through the water and the light that enters it. It repeats every
//   WAVE_TILE metres, so a single caustics map serves a pool.
// - Caustics computed from those waves: a dense sheet of light, refracted
//   onto the floor and drawn into a texture, brighter where it folds into
//   less area. Red, green and blue bend a little differently.
// - The tiles under the water lit by that map, in focus at the floor.
// - A surface that is a Fresnel mix of a planar `reflector()` (stretched
//   vertically by the ripples, as on real water) and the scene behind it,
//   refracted, then absorbed along the path the view ray travels in the
//   water: red first, so the deep end turns blue.
//
// Usage, per pool: one `PoolCaustics` (it knows the depth and the light),
// `poolCausticsEmissive` on the materials of the basin, and
// `poolWaterMaterial` on the surface. Call `tickWater` once per frame.

import {
  AdditiveBlending,
  type Camera,
  OrthographicCamera,
  Color,
  DoubleSide,
  FrontSide,
  HalfFloatType,
  InstancedMesh,
  Layers,
  LinearMipmapLinearFilter,
  MeshStandardNodeMaterial,
  NodeMaterial,
  PlaneGeometry,
  RenderTarget,
  RepeatWrapping,
  Texture,
  Vector3,
  type ColorRepresentation,
  type Renderer,
} from "three/webgpu";
import type ReflectorNode from "three/src/nodes/utils/ReflectorNode.js";
import { tsl, type N } from "../tsl";
import type { WaterRipples } from "./ripples";

const {
  Fn,
  abs,
  cameraFar,
  cameraNear,
  cameraPosition,
  cameraViewMatrix,
  color,
  cos,
  dFdx,
  dFdy,
  diffuseColor,
  dot,
  exp,
  float,
  instanceIndex,
  length,
  linearDepth,
  max,
  normalView,
  normalWorldGeometry,
  positionGeometry,
  positionView,
  positionViewDirection,
  positionWorld,
  pow,
  refract,
  screenUV,
  smoothstep,
  texture,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  viewportDepthTexture,
  viewportTexture,
} = tsl;

// What is drawn so far, as a picture and as depth, for everything that looks
// through water or steam. Always sample these two: each viewport*Texture()
// call makes its own copy of the frame, and each copy makes the GPU store and
// reload the whole multisampled target (the Lido spent 4 ms a frame on it).
// These are copied once per view, before the first water is drawn.
export const sceneBehind: N = viewportTexture();
export const depthBehind: N = viewportDepthTexture();

// Water surfaces live on their own layer, which the player's camera sees and
// the mirrors' cameras do not: a surface that refracts the frame behind it
// can't also be drawn inside a reflection pass (the frame it reads would be
// the mirror's, resized under it), and the demo keeps them apart the same way.
export const WATER_LAYER = 2;
export const waterLayers = new Layers();
waterLayers.set(WATER_LAYER);

// Keep water out of a reflector's view, whichever camera it mirrors (the
// player's, or Plato TV's). Takes a reflector() node, or its base (WaterMesh
// keeps that as `_reflector`).
export function hideWaterFrom(reflection: ReflectorNode | N) {
  const base = (reflection as N).reflector ?? reflection;
  const virtualCamera = base.getVirtualCamera.bind(base);
  base.getVirtualCamera = (camera: Camera) => {
    const mirrored = virtualCamera(camera);
    mirrored.layers.disable(WATER_LAYER);
    return mirrored;
  };
}

export const WAVE_TILE = 6;
const WAVE_COUNT = 16;
const WAVE_STEEPNESS = 2.2;

// One clock for all water, advanced by `tickWater` (so ?freeze=1 and the QA
// hooks that step time hold it still, which TSL's own `time` would not).
export const waterTime = uniform(0);

export function tickWater(delta: number) {
  waterTime.value += delta;
}

// ── The waves ─────────────────────────────────────────────────────────────

// Sixteen waves from 1.5 m to 30 cm long, each a whole number of cycles
// across the tile, so the field tiles. Returns the slope of the surface.
const WAVES = Array.from({ length: WAVE_COUNT }, (_, i) => {
  const angle = i * 2.4;
  const cycles = 4 * Math.pow(5, i / (WAVE_COUNT - 1));
  const k = new Vector3(Math.round(Math.cos(angle) * cycles), Math.round(Math.sin(angle) * cycles), 0).multiplyScalar(
    (Math.PI * 2) / WAVE_TILE,
  );
  const len = Math.hypot(k.x, k.y);
  return {
    k: [k.x, k.y] as const,
    speed: Math.sqrt(9.8 * len) * 0.35, // deep-water waves, slowed down
    amp: 1 / (len * Math.sqrt(WAVE_COUNT)),
    phase: i * i,
  };
});

export const waterSlope = Fn(([xz]: [N]) => {
  const slope = vec2(0).toVar();
  for (const w of WAVES) {
    const k = vec2(w.k[0], w.k[1]);
    const wave = cos(dot(xz, k).sub(waterTime.mul(w.speed)).add(w.phase));
    slope.addAssign(k.mul(wave.mul(w.amp)));
  }
  return slope;
});

// ── Caustics ──────────────────────────────────────────────────────────────

export interface PoolCausticsOptions {
  depth: number; // water depth at the floor, metres
  sun: Vector3; // direction towards the sun (or the skylight)
  resolution?: number;
  grid?: number;
  refraction?: number;
  intensity?: number; // 1 is what the waves give; more sharpens the web
}

// A sheet of light the size of a wave tile, refracted by the waves onto the
// floor. It folds over itself, and what it gains in brightness is what it
// loses in area. Redrawn every frame into a tiling, mipmapped texture.
export class PoolCaustics {
  readonly target: RenderTarget;
  readonly sunDir: N;
  readonly depth: N;
  readonly refraction: N;
  readonly intensity: N;
  private readonly mesh: InstancedMesh;
  private readonly camera = new OrthographicCamera();
  private readonly clear = new Color();

  constructor({ depth, sun, resolution = 512, grid = 192, refraction = 0.035, intensity = 1 }: PoolCausticsOptions) {
    this.target = new RenderTarget(resolution, resolution, {
      type: HalfFloatType,
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      anisotropy: 8,
    });
    this.target.texture.wrapS = this.target.texture.wrapT = RepeatWrapping;
    this.sunDir = uniform(sun.clone().normalize());
    this.depth = uniform(depth);
    this.refraction = uniform(refraction);
    this.intensity = uniform(intensity);

    const material = new NodeMaterial();
    material.blending = AdditiveBlending;
    material.side = DoubleSide;
    material.depthTest = material.depthWrite = false;

    // One instance per channel: blue bends a little more than red.
    const channel = vec3(instanceIndex.equal(0), instanceIndex.equal(1), instanceIndex.equal(2));
    const ior = float(1.31).add(float(instanceIndex).mul(0.023));
    // Wider than the tile, for the light that comes in over its sides.
    const start: N = positionGeometry.xy.mul(WAVE_TILE * 1.2);
    const end: N = start.add(this.refractedOffset(waterSlope(start), ior));
    material.vertexNode = vec4(end.mul(vec2(2, -2)).div(WAVE_TILE), 0, 1);

    const from = varying(start);
    const dx = dFdx(from);
    const dy = dFdy(from);
    const texel = WAVE_TILE / resolution;
    material.fragmentNode = vec4(
      varying(channel)
        .mul(abs(dx.x.mul(dy.y).sub(dx.y.mul(dy.x))))
        .div(texel * texel)
        .min(40),
      1,
    );

    this.mesh = new InstancedMesh(new PlaneGeometry(1, 1, grid, grid), material, 3);
    this.mesh.frustumCulled = false;
  }

  // Where the sun, refracted by the waves, lands on the floor, relative to
  // where a flat surface would send it.
  refractedOffset(slope: N, ior: N): N {
    const land = (normal: N) => {
      const ray: N = refract(this.sunDir.negate(), normal, float(1).div(ior));
      return ray.xz.div(ray.y.negate().max(0.05)).mul(this.depth);
    };
    const tilt = slope.mul(this.refraction).mul(WAVE_STEEPNESS);
    return land(vec3(tilt.x.negate(), 1, tilt.y.negate()).normalize()).sub(land(vec3(0, 1, 0)));
  }

  // Sunlight under the water, around 1, by where its ray entered and how far
  // it got: the web comes into focus towards the floor.
  light(entry: N, depth: N): N {
    const focus = depth.div(this.depth).clamp(0, 1);
    const web = texture(this.target.texture, entry.div(WAVE_TILE).add(0.5))
      .bias(focus.oneMinus().mul(4))
      .rgb;
    return web.sub(1).mul(focus).mul(this.intensity).add(1).max(0.1);
  }

  update(renderer: Renderer) {
    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    renderer.render(this.mesh, this.camera);
    renderer.setRenderTarget(previous);
    renderer.setClearColor(this.clear, alpha);
  }

  dispose() {
    this.target.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as NodeMaterial).dispose();
    this.mesh.dispose();
  }
}

// ── The basin ─────────────────────────────────────────────────────────────

export interface PoolBounds {
  waterY: number;
  floorY: number;
  // Inner extents of the basin, world space. A round basin gives a radius;
  // its centre is then the middle of the box.
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius?: number;
  // Every surface the material is on lies in the water (a flooded floor):
  // skip the footprint test.
  anywhere?: boolean;
}

// 1 inside the basin's footprint at `s` (xz), 0 outside, a little soft.
function inBasin(s: N, b: PoolBounds): N {
  if (b.anywhere) return float(1);
  if (b.radius) {
    const c = vec2((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
    return smoothstep(b.radius + 0.05, b.radius - 0.1, length(s.sub(c)));
  }
  const lo = smoothstep(vec2(b.minX - 0.05, b.minZ - 0.05), vec2(b.minX + 0.1, b.minZ + 0.1), s);
  const hi = smoothstep(vec2(b.maxX + 0.05, b.maxZ + 0.05), vec2(b.maxX - 0.1, b.maxZ - 0.1), s);
  return lo.x.mul(lo.y).mul(hi.x).mul(hi.y);
}

// Light on the basin: trace the refracted ray from the fragment up to the
// surface, then where it entered samples the caustics. 0 above the water.
export function poolSunlight(caustics: PoolCaustics, b: PoolBounds): N {
  const L = caustics.sunDir;
  const up: N = refract(L.negate(), vec3(0, 1, 0), 1 / 1.33).negate();
  const p = positionWorld;
  const depth = float(b.waterY).sub(p.y);
  const entry = p.xz.add(up.xz.mul(depth.div(up.y)));
  // The waves also shift the edges of the patches of light.
  const shift = caustics.refractedOffset(waterSlope(entry), float(1.33)).mul(depth.div(caustics.depth).clamp(0, 1));
  const inPool = inBasin(entry.sub(shift), b);
  const under = smoothstep(0, 0.06, depth);
  const cosIn = max(dot(normalWorldGeometry, up), 0).mul(0.65).add(0.35);
  return caustics.light(entry, depth).mul(inPool).mul(under).mul(cosIn);
}

export interface CausticsLook {
  color?: ColorRepresentation; // the light under the water
  strength?: number;
  ripples?: WaterRipples;
}

// An emissive term for a basin material: its albedo, lit by the caustics.
// Use as (or add to) a node material's emissiveNode.
export function poolCausticsEmissive(caustics: PoolCaustics, b: PoolBounds, look: CausticsLook = {}): N {
  const tint = color(new Color(look.color ?? "#bff8f0")).mul(look.strength ?? 0.9);
  const light = diffuseColor.rgb.mul(tint).mul(poolSunlight(caustics, b));
  return look.ripples ? light.mul(look.ripples.light(positionWorld.xz, 0.4)) : light;
}

// ── The surface ───────────────────────────────────────────────────────────

export interface PoolWaterLook {
  normals: Texture; // a tiling water normal map
  reflection?: ReflectorNode; // a planar mirror at the water's level
  sky?: ColorRepresentation; // what the surface shows without a mirror
  scatter?: ColorRepresentation; // light scattered back out of the water
  absorb?: [number, number, number]; // per metre, red first
  clarity?: number;
  reflect?: number;
  refraction?: number;
  mirror?: number; // reflectance looking straight down; water's is 0.02
  distort?: number; // how far the waves pull the reflection about
  ripples?: WaterRipples; // someone wading in it
}

export function poolWaterMaterial(look: PoolWaterLook) {
  const material = new MeshStandardNodeMaterial();
  const clarity = uniform(look.clarity ?? 1);
  const reflectStrength = uniform(look.reflect ?? 1);
  const refraction = uniform(look.refraction ?? 0.035);
  const normals = look.normals;
  if (normals.wrapS !== RepeatWrapping || normals.wrapT !== RepeatWrapping) {
    normals.wrapS = normals.wrapT = RepeatWrapping;
    normals.needsUpdate = true;
  }

  // The waves, and the finer ripples of two normal maps drifting across
  // each other.
  const t = waterTime.mul(0.03);
  const p = positionWorld.xz;
  const ripplesA = texture(normals, p.mul(0.22).add(vec2(t, t.mul(0.45))));
  const ripplesB = texture(normals, p.mul(0.37).add(vec2(t.mul(-0.55), t.mul(0.8))));
  const ripples = ripplesA.add(ripplesB).mul(0.5);
  let ripple: N = ripples.xy.mul(2).sub(1).mul(0.3).add(waterSlope(p).mul(0.35));
  // A true slope, in the units of the ripples (see `n`, below).
  // The room is brighter ahead than overhead, so the side of a wave that
  // leans away from you catches more light than the side that faces you.
  let sheen: N = float(1);
  if (look.ripples) {
    const slope = look.ripples.slope(p).toVar();
    ripple = ripple.add(slope.div(0.13)).toVar();
    const ahead = p.sub(cameraPosition.xz).normalize();
    sheen = dot(slope, ahead).mul(-2.2).clamp(-0.35, 0.5).add(1);
  }
  const n = vec3(ripple.x.mul(-0.13), 1, ripple.y.mul(-0.13)).normalize();
  material.normalNode = cameraViewMatrix.mul(vec4(n, 0)).xyz.normalize();

  // The mirror, its reflections stretched vertically by the ripples.
  let mirrored: N;
  if (look.reflection) {
    const r = look.reflection;
    r.uvNode = (r.uvNode as N).add(ripple.mul(vec2(0.008, 0.026)).mul(look.distort ?? 1));
    mirrored = r.rgb;
  } else {
    mirrored = color(new Color(look.sky ?? "#f4c8e4"));
  }

  // What is seen through the surface: the opaque scene behind it, refracted,
  // then attenuated along the path the view ray travels in the water.
  const surfaceDepth = linearDepth();
  const toMetres = cameraFar.sub(cameraNear).mul(positionView.length().div(positionView.z.negate()));
  const bend = cameraViewMatrix.mul(vec4(ripple.x, 0, ripple.y, 0)).xy.mul(vec2(1, -1));
  const refractUV = screenUV.add(bend.mul(refraction).mul(3).div(positionView.z.negate()));
  const refractedDepth = linearDepth(depthBehind.sample(refractUV));
  // Never refract what is in front of the water.
  const sampleUV = refractedDepth.greaterThan(surfaceDepth).select(refractUV, screenUV);
  const path = linearDepth(depthBehind.sample(sampleUV)).sub(surfaceDepth).mul(toMetres).max(0);
  const absorb = look.absorb ?? [0.26, 0.05, 0.04];
  const transmittance = exp(vec3(...absorb).mul(clarity).mul(path).negate());
  const scatter = color(new Color(look.scatter ?? "#5cc6d2")).mul(0.45);
  const inScatter = scatter.mul(transmittance.g.oneMinus());
  const transmitted = sceneBehind.sample(sampleUV).rgb.mul(transmittance).add(inScatter);

  // Fresnel split between what passes through and what is mirrored.
  const NdotV = max(dot(normalView, positionViewDirection), 0);
  const fresnel = float(look.mirror ?? 0.02).add(float(1 - (look.mirror ?? 0.02)).mul(pow(NdotV.oneMinus(), 5)));

  material.transparent = true;
  material.depthWrite = false;
  material.side = FrontSide;
  // No direct lighting: glints come from what the mirror sees, broken up by
  // the ripples, not from a blown-out specular lobe.
  material.lights = false;
  material.colorNode = vec4(0, 0, 0, 1);
  material.backdropNode = transmitted.mul(fresnel.oneMinus()).mul(sheen);
  material.emissiveNode = mirrored.mul(fresnel).mul(reflectStrength).mul(sheen);

  return { material, clarity, reflect: reflectStrength, refraction };
}
