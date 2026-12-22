// The island's sky in TSL (was src/shaders/sky.frag.glsl): a pink horizon
// band under a lavender-to-periwinkle dome, the striped synthwave sun, and
// drifting fbm clouds.
import { BackSide, MeshBasicNodeMaterial, Vector3 } from "three/webgpu";
import { tsl, type N } from "../tsl";

const {
  Fn,
  acos,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
  vec3,
} = tsl;

const hash = Fn(([q]: [N]) => {
  let p = fract(q.mul(vec2(127.1, 311.7)));
  p = p.add(dot(p, p.add(17.5)));
  return fract(p.x.mul(p.y));
});

const noise = Fn(([p]: [N]) => {
  const i = floor(p);
  const f = fract(p);
  const u = f.mul(f).mul(f.mul(-2).add(3));
  return mix(
    mix(hash(i), hash(i.add(vec2(1, 0))), u.x),
    mix(hash(i.add(vec2(0, 1))), hash(i.add(vec2(1, 1))), u.x),
    u.y,
  );
});

const fbm = Fn(([q]: [N]) => {
  let p = q;
  let v: N = float(0);
  let a = 0.5;
  for (let i = 0; i < 6; i++) {
    v = v.add(noise(p).mul(a));
    p = p.mul(2.1).add(vec2(1.3, 0.7));
    a *= 0.5;
  }
  return v;
});

export function makeSkyMaterial(sunDirection: Vector3) {
  const uSunDir = uniform(sunDirection.clone());
  const uTime = uniform(0);

  const sky = Fn(() => {
    const dir = normalize(positionWorld);
    const h = dir.y;

    // Saturated pink horizon -> lavender mid -> cool periwinkle top. The cool
    // zenith is what makes the pink band and the sun read as glowing.
    let color: N = mix(vec3(0.97, 0.6, 0.76), vec3(0.74, 0.65, 0.81), smoothstep(0, 0.32, h));
    color = mix(color, vec3(0.47, 0.55, 0.72), smoothstep(0.2, 0.85, h));

    // The retro sun.
    const sunDir = normalize(uSunDir);
    const angle = acos(clamp(dot(dir, sunDir), -1, 1));
    const sunR = 0.144;
    // A tight pink halo.
    color = color.add(vec3(0.95, 0.35, 0.75).mul(exp(angle.mul(-8.75))).mul(0.4));

    // 0 at the bottom of the disc, 1 at the top. Neon cyan -> hot core ->
    // magenta; values over 1 so the bloom picks the disc up.
    const yNorm = clamp(dir.y.sub(sunDir.y).div(sunR).mul(0.5).add(0.5), 0, 1);
    let sunColor: N = mix(vec3(0.35, 1.05, 1.25), vec3(1.2, 0.42, 0.85), smoothstep(0, 1, yNorm));
    // (Squared by hand: pow() of a negative base is undefined on some GPUs.)
    const fromCore = yNorm.sub(0.55).mul(6.5);
    const core = exp(fromCore.mul(fromCore).negate());
    sunColor = sunColor.add(vec3(0.45, 0.35, 0.45).mul(core));
    // Scan lines in the lower (cyan) half, thinning towards the bottom.
    const t = float(0.5).sub(yNorm).div(0.5);
    const wave = sin(yNorm.mul(90));
    const thresh = float(-1).add(pow(max(t, 0), 1.15).mul(1.95));
    const scan = smoothstep(thresh.sub(0.06), thresh.add(0.06), wave);
    const scanMask = mix(float(1), scan, step(yNorm, 0.5));
    const edge = smoothstep(sunR, sunR * 0.9, angle);
    color = mix(color, sunColor, scanMask.mul(edge).mul(step(angle, sunR)));

    // FBM clouds, domain-warped so their shapes slowly evolve.
    const uv = dir.xz.div(max(h, 0.05));
    const p = uv.mul(2.2).add(vec2(uTime.mul(0.06), uTime.mul(0.025)));
    const warp = vec2(fbm(p.add(vec2(1.7, 9.2)).add(uTime.mul(0.04))), fbm(p.add(vec2(8.3, 2.8)).sub(uTime.mul(0.03))));
    const cn = fbm(p.add(warp.mul(1.5)));
    const cloudShape = smoothstep(0.44, 0.6, cn);
    const hFade = smoothstep(0.02, 0.2, h);
    const zFade = smoothstep(0.55, 0.85, h).oneMinus();
    const alpha = cloudShape.mul(hFade).mul(zFade).mul(0.9).mul(step(0.02, h));
    const cloudCol = mix(vec3(0.88, 0.85, 0.94), vec3(0.98, 0.96, 0.99), clamp(h.mul(2), 0, 1));
    return mix(color, cloudCol, alpha);
  });

  const material = new MeshBasicNodeMaterial({ side: BackSide, fog: false });
  material.colorNode = sky();
  return { material, uSunDir, uTime };
}
