// The island's sky in TSL: a dusky magenta horizon under a slate and mauve
// dome, drifting fbm clouds, and the striped synthwave sun.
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
  smoothstep,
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

    // Dusk: a magenta band on the horizon, slate blue above it, going mauve
    // overhead. Kept well under the sun, so that the sun glows.
    let color: N = mix(vec3(0.41, 0.175, 0.36), vec3(0.265, 0.3, 0.405), smoothstep(0.02, 0.22, h));
    color = mix(color, vec3(0.31, 0.265, 0.385), smoothstep(0.24, 0.62, h));

    // FBM clouds, domain-warped so their shapes slowly evolve: a few large
    // ones, high up, leaving the sun's part of the sky clear.
    const sunDir = normalize(uSunDir);
    const angle = acos(clamp(dot(dir, sunDir), -1, 1));
    const uv = dir.xz.div(max(h, 0.05));
    const p = uv.mul(0.8).add(vec2(uTime.mul(0.03), uTime.mul(0.0125))).add(vec2(41.7, 9.3));
    const warp = vec2(fbm(p.add(vec2(1.7, 9.2)).add(uTime.mul(0.02))), fbm(p.add(vec2(8.3, 2.8)).sub(uTime.mul(0.015))));
    const cn = fbm(p.add(warp.mul(1.1)));
    const cover = smoothstep(0.43, 0.56, cn);
    const alpha = cover
      .mul(smoothstep(0.12, 0.28, h))
      .mul(smoothstep(0.55, 0.85, h).oneMinus())
      .mul(smoothstep(0.17, 0.36, angle))
      .mul(0.92);
    // Lit through the thin edges, a little darker where they're thick.
    const cloudCol = mix(vec3(0.43, 0.4, 0.47), vec3(0.6, 0.585, 0.62), smoothstep(0.45, 0.62, cn));
    color = mix(color, cloudCol, alpha);

    // The retro sun. 0 at the bottom of the disc, 1 at the top.
    const sunR = 0.144;
    const yNorm = clamp(dir.y.sub(sunDir.y).div(sunR).mul(0.5).add(0.5), 0, 1);
    // Its glow: pink above, cyan below, close round the rim and faint far out.
    const outside = max(angle.sub(sunR), 0);
    const glow = exp(outside.mul(-26)).mul(0.34).add(exp(outside.mul(-7)).mul(0.06));
    color = color.add(mix(vec3(0.3, 0.8, 0.9), vec3(1, 0.42, 0.8), smoothstep(0.25, 0.6, yNorm)).mul(glow));

    // Pale rose to hot pink, then neon cyan from just under the middle.
    // Values over 1 so the bloom picks the disc up.
    const upper = mix(vec3(1.12, 0.4, 0.98), vec3(1.12, 0.78, 0.86), smoothstep(0.55, 1, yNorm));
    const lower = mix(vec3(0.42, 1.12, 1.18), vec3(0.55, 1.05, 1.14), smoothstep(0, 0.44, yNorm));
    const cyan = smoothstep(0.445, 0.435, yNorm);
    const sunColor = mix(upper, lower, cyan);
    // Scan lines: wide gaps at the bottom, narrowing upwards and dying out
    // in the pink.
    const line = fract(yNorm.mul(22));
    const gap = mix(0.46, 0.3, smoothstep(0, 0.45, yNorm));
    const aa = 0.06;
    const bar = smoothstep(gap, gap.add(aa), line).mul(smoothstep(1, 1 - aa, line));
    const lines = bar.oneMinus().mul(mix(0.4, 1, cyan)).mul(smoothstep(0.78, 0.45, yNorm));
    const disc = smoothstep(sunR, sunR - 0.0025, angle);
    const behind = mix(color, sunColor, 0.32);
    return mix(color, mix(sunColor, behind, lines), disc);
  });

  const material = new MeshBasicNodeMaterial({ side: BackSide, fog: false });
  material.colorNode = sky();
  return { material, uSunDir, uTime };
}
