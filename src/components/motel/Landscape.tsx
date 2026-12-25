import { useEffect, useMemo } from "react";
import {
  BackSide,
  BufferGeometry,
  CapsuleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Matrix4,
  Vector3,
} from "three";
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../cave/textures";
import { tsl, type N } from "../tsl";
import * as C from "./constants";

// Everything beyond the motel's walls: the sunset, the hills, and a desert
// that was only ever laid out as far as the grid.

// Where the light comes from: just above the hills in the south-west.
export const SUN_DIR = new Vector3(-0.78, 0.075, 0.62).normalize();
// Where the sun is drawn: the same bearing, a little higher, so that its
// lower stripes go down behind the hills and the rest clears them.
const DISC_DIR = new Vector3(-0.78, 0.125, 0.62).normalize();
const DISC_R = 0.15;
const SUN_ANGLE = Math.atan2(SUN_DIR.z, SUN_DIR.x);

const { Fn, abs, acos, clamp, dot, exp, float, floor, fract, fwidth, max, min, mix, normalize, positionLocal, positionWorld, sin, smoothstep, step, vec3 } = tsl;

const sunDisc = vec3(DISC_DIR.x, DISC_DIR.y, DISC_DIR.z);

// The colour of the dusk in a direction, with the sun's glow but not the sun.
const duskColor: (dir: N) => N = Fn(([d]: [N]) => {
  const h = clamp(d.y, 0, 1);
  const angle = acos(clamp(dot(d, sunDisc), -1, 1));
  // Peach on the horizon, hot pink, violet, then deep blue overhead.
  let col: N = mix(vec3(1.0, 0.44, 0.3), vec3(0.84, 0.17, 0.42), smoothstep(0, 0.13, h));
  col = mix(col, vec3(0.33, 0.1, 0.43), smoothstep(0.1, 0.34, h));
  col = mix(col, vec3(0.055, 0.045, 0.2), smoothstep(0.28, 0.82, h));
  // Long flat clouds, lit pink from below on the sun's side.
  const wave = sin(d.x.mul(5).add(d.z.mul(3))).mul(0.012);
  const y = d.y.add(wave);
  const band = sin(y.mul(74).add(d.x.mul(3)))
    .mul(sin(y.mul(29).sub(d.z.mul(4))))
    .mul(sin(d.x.mul(7).sub(d.z.mul(9))).mul(0.3).add(0.7));
  const cloud = smoothstep(0.3, 0.72, band)
    .mul(smoothstep(0.07, 0.15, h))
    .mul(smoothstep(0.5, 0.26, h));
  const lit = mix(vec3(0.36, 0.12, 0.42), vec3(1.15, 0.42, 0.42), exp(angle.mul(-1.5)));
  col = mix(col, lit, cloud.mul(0.6));
  const outside = max(angle.sub(DISC_R), 0);
  const glow = vec3(1, 0.36, 0.3).mul(exp(outside.mul(-9)).mul(0.42).add(exp(outside.mul(-2.2)).mul(0.16)));
  const inside = smoothstep(DISC_R, DISC_R - 0.003, angle);
  return col.add(glow.mul(mix(float(1), float(0.45), inside)));
});

// The sunset, without its stars.
const sunsetColor: (dir: N) => N = Fn(([d]: [N]) => {
  const angle = acos(clamp(dot(d, sunDisc), -1, 1));
  // The sun: yellow over orange over hot pink, cut into stripes that widen
  // towards the bottom. The sky shows through the cuts.
  const t = clamp(d.y.sub(DISC_DIR.y).div(DISC_R).mul(0.5).add(0.5), 0, 1);
  let disc: N = mix(vec3(1.5, 0.22, 0.62), vec3(1.6, 0.62, 0.28), smoothstep(0.36, 0.72, t));
  disc = mix(disc, vec3(1.65, 1.18, 0.5), smoothstep(0.7, 1.02, t));
  const line = fract(t.mul(13));
  const gap = mix(0.5, 0.14, smoothstep(0.2, 0.68, t));
  const cut = smoothstep(gap.add(0.05), gap, line).mul(step(t, 0.69));
  const inside = smoothstep(DISC_R, DISC_R - 0.003, angle);
  return mix(duskColor(d), disc, inside.mul(cut.oneMinus()));
});

// The dusk in a damp floor: the sun is only a long streak in it.
export const dampReflection: (dir: N) => N = Fn(([d]: [N]) => {
  const flat = normalize(vec3(d.x, 0.0001, d.z));
  const off = acos(clamp(dot(flat, normalize(vec3(DISC_DIR.x, 0, DISC_DIR.z))), -1, 1));
  const streak = exp(off.mul(off).mul(-70)).mul(exp(d.y.mul(-3.5)));
  return duskColor(d).add(vec3(1.5, 0.62, 0.42).mul(streak));
});

// The sunset in a window, over the hills opposite.
export const windowReflection: (dir: N) => N = Fn(([d]: [N]) => {
  const crest = sin(d.x.mul(9)).mul(0.018).add(sin(d.x.mul(23).add(1.3)).mul(0.008)).add(0.075);
  return mix(vec3(0.17, 0.06, 0.24), sunsetColor(d), smoothstep(crest, crest.add(0.006), d.y));
});

export function Sky() {
  const material = useMemo(() => {
    const m = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
    m.colorNode = Fn(() => {
      const d = normalize(positionLocal);
      // Stars, only well above the afterglow.
      const star = step(0.9975, fract(sin(dot(floor(d.mul(480)), vec3(12.9898, 78.233, 37.719))).mul(43758.5453)));
      return sunsetColor(d).add(vec3(0.6, 0.55, 0.75).mul(star).mul(smoothstep(0.3, 0.62, d.y)));
    })();
    return m;
  }, []);
  useEffect(() => () => material.dispose(), [material]);

  return (
    <mesh material={material} scale={[300, 300, 300]} renderOrder={-10}>
      <sphereGeometry args={[1, 64, 40]} />
    </mesh>
  );
}

// Three ranges of hills, each a ring. Every wave completes a whole number of
// turns, or the ring doesn't meet itself and leaves a cliff in the east.
function ridgeGeometry(radius: number, high: number, seed: number, foot: Color, crest: Color) {
  const N = 360;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const tri = (x: number) => Math.abs(((x / Math.PI) % 2 + 2) % 2 - 1);
  for (let i = 0; i <= N; i++) {
    const ang = (i / N) * Math.PI * 2;
    const r = radius + Math.sin(ang * 5 + seed) * 6;
    // Pointed, not rolling: folded waves make peaks and saddles.
    let h =
      0.5 * tri(ang * 7 + seed) +
      0.28 * tri(ang * 17 + seed * 2.3) +
      0.14 * tri(ang * 41 + seed * 3.1) +
      0.18 * Math.sin(ang * 3 + seed);
    // A pass in the hills where the sun goes down.
    const away = Math.acos(Math.cos(ang - SUN_ANGLE));
    const pass = Math.min(1, Math.max(0, (away - 0.12) / 0.4));
    h = Math.max(0.05, h) * (0.16 + 0.84 * pass * pass * (3 - 2 * pass));
    positions.push(Math.cos(ang) * r, -4, Math.sin(ang) * r);
    positions.push(Math.cos(ang) * r, 1 + high * h, Math.sin(ang) * r);
    colors.push(foot.r, foot.g, foot.b, crest.r, crest.g, crest.b);
  }
  for (let i = 0; i < N; i++) {
    const k = i * 2;
    indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return g;
}

export function Mountains() {
  const geos = useMemo(
    () => [
      ridgeGeometry(240, 58, 0.7, new Color("#d0587f"), new Color("#8a3f7c")),
      ridgeGeometry(195, 36, 2.9, new Color("#a03d74"), new Color("#562a66")),
      ridgeGeometry(150, 17, 5.2, new Color("#6d2c62"), new Color("#2c174a")),
    ],
    [],
  );
  useEffect(() => () => geos.forEach((g) => g.dispose()), [geos]);
  return (
    <group name="hills">
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} renderOrder={-5}>
          <meshBasicMaterial vertexColors side={DoubleSide} fog={false} />
        </mesh>
      ))}
    </group>
  );
}

const CELL = 6;

export function OutsideGround() {
  // Four pieces round the courtyard, not one plane under it: the pool is a
  // hole in the deck, and a lid under it would hide the water.
  const material = useMemo(() => {
    const m = new MeshBasicNodeMaterial({ fog: false });
    m.colorNode = Fn(() => {
      const xz = positionWorld.xz;
      const dist = xz.length();
      // Violet sand, taking the horizon's pink with distance.
      const far = smoothstep(30, 165, dist);
      const sand = mix(vec3(0.075, 0.03, 0.12), vec3(0.42, 0.1, 0.27), far);
      // Grid lines a constant width near by, never thinner than a pixel, and
      // fading out before they could shimmer.
      const g = xz.div(CELL);
      const w = fwidth(g).max(0.0001);
      const near = abs(fract(g.sub(0.5)).sub(0.5));
      const half = w.mul(0.7).max(0.009);
      const line = smoothstep(half.add(w), half, near).mul(smoothstep(0.55, 0.12, w));
      const lines = min(line.x.add(line.y), 1);
      const neon = mix(vec3(0.95, 0.2, 0.85), vec3(1.05, 0.42, 0.5), far);
      return sand.add(neon.mul(lines).mul(smoothstep(170, 70, dist)));
    })() as Node<"vec3">;
    return m;
  }, []);
  useEffect(() => () => material.dispose(), [material]);
  const FAR = 260;
  return (
    <group name="outside-ground">
      {(
        [
          [0, -(C.HALF_L + FAR / 2), FAR * 2, FAR],
          [0, C.HALF_L + FAR / 2, FAR * 2, FAR],
          [-(C.HALF_W + FAR / 2), 0, FAR, C.HALF_L * 2],
          [C.HALF_W + FAR / 2, 0, FAR, C.HALF_L * 2],
        ] as const
      ).map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, -0.08, z]} rotation={[-Math.PI / 2, 0, 0]} material={material}>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
    </group>
  );
}

// One saguaro, 1 m tall: a trunk and two raised arms.
export function saguaroGeometry() {
  const part = (r: number, len: number, x: number, y: number, tilt = 0) =>
    new CapsuleGeometry(r, len, 3, 8).applyMatrix4(
      new Matrix4().makeRotationZ(tilt).setPosition(x, y, 0),
    );
  const parts = [
    part(0.075, 0.85, 0, 0.5),
    part(0.045, 0.12, -0.13, 0.42, Math.PI / 2),
    part(0.045, 0.26, -0.21, 0.57),
    part(0.042, 0.1, 0.13, 0.55, Math.PI / 2),
    part(0.042, 0.18, 0.2, 0.66),
  ];
  const merged = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return merged;
}

// Cacti standing about in the desert, in silhouette.
export function DesertCacti() {
  const geometry = useMemo(() => {
    const r = mulberry32(64);
    const one = saguaroGeometry();
    const all: BufferGeometry[] = [];
    while (all.length < 26) {
      const ang = r() * Math.PI * 2;
      const dist = 38 + r() * 75;
      const s = 3.2 + r() * 3;
      // None in front of the sun.
      if (Math.acos(Math.cos(ang - SUN_ANGLE)) < 0.2) continue;
      const m = new Matrix4()
        .makeRotationY(-ang + Math.PI / 2 + (r() - 0.5))
        .scale(new Vector3(s, s, s))
        .setPosition(Math.cos(ang) * dist, -0.1, Math.sin(ang) * dist);
      all.push(one.clone().applyMatrix4(m));
    }
    const merged = mergeGeometries(all)!;
    all.forEach((g) => g.dispose());
    one.dispose();
    return merged;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh name="desert-cacti" geometry={geometry}>
      <meshBasicMaterial color="#2a1440" fog={false} />
    </mesh>
  );
}
