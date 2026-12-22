// Ripples from someone wading: the 2D wave equation on a square of water that
// follows the player, so waves spread, cross and bounce off walls.
//
// Each step is one small pass from one texture into another (not a compute
// shader, which the WebGL2 fallback can't sample the results of as simply).
// A texel holds the height, the height one step ago, and the curvature.
// Once the water has settled, nothing is drawn until the next footstep.

import {
  Color,
  HalfFloatType,
  NodeMaterial,
  QuadMesh,
  RenderTarget,
  Vector2,
  Vector4,
  type Renderer,
} from "three/webgpu";
import { tsl, type N } from "../tsl";

const { float, max, min, mix, screenUV, smoothstep, texture, uniform, vec2, vec4 } = tsl;

const SIZE = 16; // metres along a side of the simulated square
const RESOLUTION = 320; // 5 cm a texel
const TEXEL = SIZE / RESOLUTION;
const STEP = 1 / 120;
const MAX_STEPS = 8; // after a hitch, slow down rather than catch up
// Metres per second. Must stay under TEXEL / STEP / √2 = 4.2 to be stable.
// Twice what such shallow water would do: you walk at 5, and the waves should
// roll out ahead of you soon after you stop.
const SPEED = 2.6;
const DAMPING = 0.993; // of the velocity, per step
const SETTLED = 7; // seconds after the last disturbance

const STRIDE = 0.95; // metres between footfalls
const FOOT_AHEAD = 0.3;
const FOOT_ASIDE = 0.15;
const TELEPORT = 2; // metres in a frame: not a walk

export interface Wader {
  x: number;
  z: number;
  inWater: boolean; // feet below the surface
}

export class WaterRipples {
  private readonly targets: [RenderTarget, RenderTarget];
  private readonly field: N; // the latest texture; every reader shares it
  private readonly origin = uniform(new Vector2()); // the square's low corner
  private readonly shift = uniform(new Vector2()); // its move since the last step, in uv
  // Dents this step: x, z, radius, depth (metres).
  private readonly foot = uniform(new Vector4(0, 0, 1, 0));
  private readonly wake = uniform(new Vector4(0, 0, 1, 0));
  private readonly quad: QuadMesh;
  private readonly clear = new Color();
  private readonly isOpen: (xz: N) => N;
  private last: Wader | null = null;
  private pending = 0;
  private walked = 0;
  private side = 1;
  private calmFor = Infinity;

  // `isOpen`: 1 where there is water at xz, 0 in a wall or on dry floor.
  constructor(isOpen: (xz: N) => N) {
    this.isOpen = isOpen;
    const make = () =>
      new RenderTarget(RESOLUTION, RESOLUTION, { type: HalfFloatType, depthBuffer: false });
    this.targets = [make(), make()];
    this.field = texture(this.targets[0].texture);

    const xz: N = this.origin.add(screenUV.mul(SIZE));
    const uv: N = screenUV.add(this.shift);
    const here = this.read(uv);
    // A wall stands as high as the water against it, which reflects a wave.
    const beside = (x: number, z: number) =>
      mix(here.x, this.read(uv.add(vec2(x, z).div(RESOLUTION))).x, isOpen(xz.add(vec2(x, z).mul(TEXEL))));
    const curve: N = beside(1, 0).add(beside(-1, 0)).add(beside(0, 1)).add(beside(0, -1)).sub(here.x.mul(4)).toVar();
    const courant = (SPEED * STEP) / TEXEL;

    // A dent with a raised rim, that displaces water rather than removing it.
    const dent = (d: N) => {
      const from = xz.sub(d.xy).div(d.z);
      const q = from.dot(from);
      return q.oneMinus().mul(q.negate().exp()).mul(d.w);
    };
    // Waves fade out before the edge of the square.
    const edge = min(min(screenUV.x, screenUV.y), min(screenUV.x.oneMinus(), screenUV.y.oneMinus()));
    const height = here.x
      .add(here.x.sub(here.y).mul(DAMPING))
      .add(curve.mul(courant * courant))
      .sub(dent(this.foot))
      .sub(dent(this.wake))
      .mul(isOpen(xz))
      .mul(smoothstep(0, 0.08, edge).mul(0.1).add(0.9))
      .clamp(-0.1, 0.1);

    const material = new NodeMaterial();
    material.depthTest = material.depthWrite = false;
    material.fragmentNode = vec4(height, here.x, curve.div(TEXEL * TEXEL), 1);
    this.quad = new QuadMesh(material);
  }

  // The field at `uv`, flat outside the square.
  private read(uv: N): N {
    const inside = uv.sub(0.5).abs();
    return this.field.sample(uv).mul(max(inside.x, inside.y).lessThan(0.5).select(float(1), float(0)));
  }

  private at(xz: N): N {
    return this.read(xz.sub(this.origin).div(SIZE)).mul(this.isOpen(xz));
  }

  // The slope of the surface at world xz.
  slope(xz: N): N {
    const h = (x: number, z: number) => this.at(xz.add(vec2(x, z).mul(TEXEL))).x;
    return vec2(h(1, 0).sub(h(-1, 0)), h(0, 1).sub(h(0, -1))).div(2 * TEXEL);
  }

  // Light on the floor under xz, around 1: crests focus it, troughs spread it.
  light(xz: N, strength: number): N {
    return this.at(xz).z.mul(-strength).add(1).clamp(0.45, 2.4);
  }

  update(renderer: Renderer, wader: Wader, delta: number) {
    const last = this.last;
    this.last = { ...wader };
    const dx = last ? wader.x - last.x : 0;
    const dz = last ? wader.z - last.z : 0;
    const moved = Math.hypot(dx, dz);
    const wading = wader.inWater && last !== null && moved < TELEPORT;
    if (wading && moved > 1e-4) this.calmFor = 0;
    // Coming down into the water, off the step or out of a jump.
    const splash = wading && !last.inWater;
    if (splash) this.calmFor = 0;
    if (this.calmFor > SETTLED) return;

    // Nothing is lost in frames too short for a step: footfalls wait.
    if (wading) this.walked += moved;
    if (splash) {
      this.foot.value.set(wader.x, wader.z, 0.34, 0.045);
      this.walked = 0;
    } else if (wading && this.walked >= STRIDE) {
      this.walked %= STRIDE;
      this.side = -this.side;
      const [ux, uz] = [dx / moved, dz / moved];
      this.foot.value.set(
        wader.x + ux * FOOT_AHEAD - uz * FOOT_ASIDE * this.side,
        wader.z + uz * FOOT_AHEAD + ux * FOOT_ASIDE * this.side,
        0.17,
        0.032,
      );
    }

    this.pending = Math.min(this.pending + delta, STEP * MAX_STEPS);
    // Half a step of slack, so a 60 Hz display gets two steps a frame.
    const steps = Math.floor(this.pending / STEP + 0.5);
    if (steps < 1) return;
    this.pending -= steps * STEP;
    this.calmFor += steps * STEP;

    // Follow the player by whole texels, so the field is never resampled.
    const snap = (v: number) => Math.round((v - SIZE / 2) / TEXEL) * TEXEL;
    const { x: oldX, y: oldZ } = this.origin.value;
    this.origin.value.set(snap(wader.x), snap(wader.z));
    this.shift.value.set((this.origin.value.x - oldX) / SIZE, (this.origin.value.y - oldZ) / SIZE);

    const previous = renderer.getRenderTarget();
    const alpha = renderer.getClearAlpha();
    renderer.getClearColor(this.clear);
    renderer.setClearColor(0x000000, 0);
    // The legs push water aside all the way, not just at each footfall.
    const push = wading ? Math.min(moved / Math.max(delta, 1e-3), 5) * 0.0003 : 0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      this.wake.value.set(wader.x - dx * (1 - t), wader.z - dz * (1 - t), 0.2, push);
      const [from, to] = this.targets;
      this.field.value = from.texture;
      renderer.setRenderTarget(to);
      this.quad.render(renderer);
      this.targets.reverse();
      this.field.value = to.texture;
      this.shift.value.set(0, 0);
      this.foot.value.w = 0;
    }
    renderer.setRenderTarget(previous);
    renderer.setClearColor(this.clear, alpha);
  }

  dispose() {
    for (const t of this.targets) t.dispose();
    (this.quad.material as NodeMaterial).dispose();
  }
}
