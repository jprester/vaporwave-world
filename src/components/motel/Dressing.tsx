import { useEffect, useMemo } from "react";
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  AdditiveBlending,
  DoubleSide,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mulberry32 } from "../cave/textures";
import { makeNeonTexture } from "../mall/textures";
import { saguaroGeometry } from "./Landscape";
import * as C from "./constants";

// The motel's trimmings: neon along its edges, the letters on the roof,
// festoon lights over the pool, and the planted beds. Each
// kind is merged into one mesh, so all of it costs about a dozen draw calls.

type V3 = [number, number, number];

function merge(parts: BufferGeometry[]) {
  // Boxes are indexed and some others aren't: make them all alike.
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(flat)!;
  for (const p of [...parts, ...flat]) p.dispose();
  return g;
}

const box = (w: number, h: number, d: number, at: V3) => new BoxGeometry(w, h, d).translate(...at);

function placed(g: BufferGeometry, at: V3, rot: V3 = [0, 0, 0], s = 1) {
  return g.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(...rot)),
      new Vector3(s, s, s),
    ),
  );
}

function neonTubes() {
  const x0 = -C.HALF_W + 0.1;
  const x1 = C.HALF_W - 0.1;
  const run = (y: number, z: number, a = x0, b = x1) =>
    box(b - a, 0.05, 0.05, [(a + b) / 2, y, z]);
  const pink = merge([
    // Along the parapet, and round the top of the pool plant.
    run(7.72, C.MOTEL_FRONT_Z + 0.1),
    run(C.PLANT_H - 0.12, C.PLANT_Z0 - 0.05, C.PLANT_X0, C.PLANT_X1),
    box(0.05, 0.05, C.PLANT_Z1 - C.PLANT_Z0, [C.PLANT_X0 - 0.05, C.PLANT_H - 0.12, (C.PLANT_Z0 + C.PLANT_Z1) / 2]),
  ]);
  // Under the balcony's edge, stopping where the stair begins.
  const cyan = merge([
    run(C.BALCONY_SOFFIT_Y + 0.02, C.BALCONY_Z + 0.14, x0, C.STAIR_X0 - 0.15),
  ]);
  return { pink, cyan };
}

function roofTruss() {
  const { x, y, w } = C.ROOF_SIGN;
  const z = C.MOTEL_FRONT_Z - 0.32;
  const parts: BufferGeometry[] = [y - 0.75, y + 0.75].map((h) => box(w, 0.07, 0.07, [x, h, z]));
  const n = 9;
  for (let i = 0; i < n; i++) {
    const px = x - w / 2 + 0.3 + (i / (n - 1)) * (w - 0.6);
    const top = y + 0.9;
    parts.push(box(0.07, top - C.ROOF_Y, 0.07, [px, (top + C.ROOF_Y) / 2, z]));
    // A brace back to the roof.
    parts.push(placed(new BoxGeometry(0.05, 2.6, 0.05), [px, C.ROOF_Y + 0.95, z - 0.85], [0.72, 0, 0]));
  }
  return merge(parts);
}

// The festoons' wires, and where their bulbs hang.
function festoons() {
  const wires: BufferGeometry[] = [];
  const bulbs: BufferGeometry[][] = [[], [], []];
  C.FESTOONS.forEach(({ from, to, sag }, k) => {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const at = (t: number) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t));
    const curve = new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
    wires.push(new TubeGeometry(curve, 40, 0.012, 4));
    const n = 22;
    for (let i = 1; i < n; i++) {
      const p = at(i / n);
      wires.push(box(0.05, 0.09, 0.05, [p.x, p.y - 0.05, p.z]));
      bulbs[(i + k) % 3].push(new SphereGeometry(0.075, 8, 6).translate(p.x, p.y - 0.15, p.z));
    }
  });
  C.FESTOON_POLES.forEach(([x, z, h]) => wires.push(new CylinderGeometry(0.05, 0.07, h, 8).translate(x, h / 2, z)));
  return { wires: merge(wires), bulbs: bulbs.map(merge) };
}

// An agave: a rosette of stiff, pointed, slightly cupped leaves.
function agave(r: () => number) {
  const pos: number[] = [];
  const LEAVES = 22;
  for (let i = 0; i < LEAVES; i++) {
    const a = i * 2.39996;
    const k = i / LEAVES;
    const lift = 0.25 + k * 1.15;
    const len = 0.62 - k * 0.2 + r() * 0.06;
    const out = new Vector3(Math.cos(a) * Math.cos(lift), Math.sin(lift), Math.sin(a) * Math.cos(lift));
    const side = new Vector3(-Math.sin(a), 0, Math.cos(a));
    const p = (t: number, w: number, up: number) =>
      out.clone().multiplyScalar(t * len).addScaledVector(side, w).add(new Vector3(0, up, 0));
    const base = [p(0.02, -0.035, 0.02), p(0.02, 0.035, 0.02)];
    const mid = [p(0.45, -0.06, 0.03), p(0.45, 0, 0), p(0.45, 0.06, 0.03)];
    const tip = p(1, 0, 0);
    for (const t of [
      [base[0], mid[0], mid[1]],
      [base[0], mid[1], base[1]],
      [base[1], mid[1], mid[2]],
      [mid[0], tip, mid[1]],
      [mid[1], tip, mid[2]],
    ]) for (const v of t) pos.push(v.x, v.y, v.z);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

function planting() {
  const r = mulberry32(12);
  const walls: BufferGeometry[] = [];
  const caps: BufferGeometry[] = [];
  const soil: BufferGeometry[] = [];
  const green: BufferGeometry[] = [];
  const blue: BufferGeometry[] = [];
  const bloom: BufferGeometry[] = [];
  const H = C.BED_H;
  for (const b of C.BEDS) {
    const cx = (b.x0 + b.x1) / 2;
    const cz = (b.z0 + b.z1) / 2;
    const w = b.x1 - b.x0;
    const d = b.z1 - b.z0;
    walls.push(box(w, H, d, [cx, H / 2, cz]));
    caps.push(box(w + 0.1, 0.06, d + 0.1, [cx, H + 0.02, cz]));
    soil.push(box(w - 0.2, 0.04, d - 0.2, [cx, H + 0.045, cz]));
    const long = Math.max(w, d);
    const y = H + 0.06;
    for (let t = 0.7; t < long - 0.5; t += 0.85 + r() * 0.35) {
      const off = (r() - 0.5) * 0.24;
      const at: V3 = w > d ? [b.x0 + t, y, cz + off] : [cx + off, y, b.z0 + t];
      if (C.FESTOON_POLES.some(([x, z]) => Math.hypot(x - at[0], z - at[2]) < 0.45)) continue;
      if (C.FLAMINGOS.some(([x, z]) => Math.hypot(x - at[0], z - at[2]) < 0.6)) continue;
      const kind = r();
      const spin: V3 = [0, r() * 6.28, 0];
      if (kind < 0.55) blue.push(placed(agave(r), at, spin, 0.85 + r() * 0.4));
      else if (kind < 0.75) green.push(placed(saguaroGeometry(), at, spin, 1 + r() * 0.75));
      else {
        // A low bush in flower.
        green.push(placed(new SphereGeometry(0.26, 8, 6), at));
        for (let i = 0; i < 34; i++) {
          const a = r() * 6.28;
          const e = r() * 1.4;
          bloom.push(
            new SphereGeometry(0.035 + r() * 0.025, 5, 4).translate(
              at[0] + Math.cos(a) * Math.cos(e) * 0.28,
              at[1] + Math.sin(e) * 0.28,
              at[2] + Math.sin(a) * Math.cos(e) * 0.28,
            ),
          );
        }
      }
    }
  }
  return {
    walls: merge(walls),
    caps: merge(caps),
    soil: merge(soil),
    green: merge(green),
    blue: merge(blue),
    bloom: merge(bloom),
  };
}

// Plastic flamingos. One of them has seen enough of the sunset.
function flamingos() {
  const pink: BufferGeometry[] = [];
  const dark: BufferGeometry[] = [];
  const y0 = C.BED_H + 0.05;
  for (const [x, z, yaw] of C.FLAMINGOS) {
    const add = (list: BufferGeometry[], g: BufferGeometry) =>
      list.push(placed(g, [x, y0, z], [0, yaw, 0]));
    const body = new SphereGeometry(0.15, 12, 8).scale(1.5, 0.85, 0.75).rotateZ(-0.2);
    add(pink, body.translate(0, 0.62, 0));
    add(pink, new ConeGeometry(0.08, 0.24, 8).rotateZ(1.9).translate(-0.27, 0.65, 0));
    const neck = new CatmullRomCurve3(
      ([[0.16, 0.66], [0.31, 0.72], [0.27, 0.87], [0.17, 0.98], [0.22, 1.1], [0.32, 1.08]] as const).map(
        ([a, b]) => new Vector3(a, b, 0),
      ),
    );
    add(pink, new TubeGeometry(neck, 20, 0.032, 7));
    add(pink, new SphereGeometry(0.052, 10, 8).translate(0.32, 1.08, 0));
    add(dark, new ConeGeometry(0.026, 0.13, 7).rotateZ(-2.2).translate(0.39, 1.04, 0));
    for (const s of [-1, 1]) add(dark, new CylinderGeometry(0.008, 0.008, 0.56, 5).translate(0.02, 0.28, s * 0.05));
  }
  return { pink: merge(pink), dark: merge(dark) };
}

function useDressing() {
  const d = useMemo(() => {
    const std = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness });
    const glow = (r: number, g: number, b: number) =>
      new MeshBasicMaterial({ color: new Color(r, g, b), toneMapped: false });
    const neonMat = (map: ReturnType<typeof makeNeonTexture>, k: number) =>
      new MeshBasicMaterial({
        map,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        color: new Color(k, k, k),
      });
    const roof = makeNeonTexture("SUNSET MOTEL", "#ff2f8e", { w: 2048, h: 256, size: 190, spacing: 0.14 });
    const office = makeNeonTexture("OFFICE", "#22e6ff", { w: 512, h: 128, size: 84, spacing: 0.14 });
    return {
      tubes: neonTubes(),
      truss: roofTruss(),
      lights: festoons(),
      beds: planting(),
      birds: flamingos(),
      textures: [roof, office],
      mats: {
        pink: glow(2.3, 0.4, 1.3),
        cyan: glow(0.25, 1.75, 2.0),
        bulbs: [glow(2.2, 1.45, 0.7), glow(2.1, 0.55, 1.2), glow(0.5, 1.7, 1.8)],
        roof: neonMat(roof, 2.1),
        office: neonMat(office, 2),
        steel: std("#3a2850", 0.7),
        bed: std("#e2a4c0", 0.9),
        cap: std("#f7e7e4", 0.75),
        soil: std("#5a3350", 1),
        green: std("#3f8f7c", 0.75),
        blue: new MeshStandardMaterial({ color: "#74b8b4", roughness: 0.6, side: DoubleSide }),
        bloom: std("#ff4fa0", 0.7),
        flamingo: std("#ff6fa8", 0.35),
        beak: std("#2a1a2e", 0.6),
      },
    };
  }, []);
  useEffect(
    () => () => {
      const { mats } = d;
      for (const x of [
        d.tubes.pink, d.tubes.cyan, d.truss, d.lights.wires, ...d.lights.bulbs,
        ...Object.values(d.beds), ...Object.values(d.birds), ...d.textures,
        ...Object.values(mats).flat(),
      ]) x.dispose();
    },
    [d],
  );
  return d;
}

export default function Dressing() {
  const { tubes, truss, lights, beds, birds, mats } = useDressing();
  const { x, y, w, h } = C.ROOF_SIGN;
  return (
    <group name="dressing">
      <mesh geometry={tubes.pink} material={mats.pink} />
      <mesh geometry={tubes.cyan} material={mats.cyan} />

      <mesh geometry={truss} material={mats.steel} />
      <mesh position={[x, y, C.MOTEL_FRONT_Z - 0.2]} material={mats.roof}>
        <planeGeometry args={[w, h]} />
      </mesh>
      {/* Behind the glass, at the top of the office window's first pane. */}
      <mesh position={[-19.73, 2.42, C.MOTEL_FRONT_Z - 0.16]} material={mats.office}>
        <planeGeometry args={[1.5, 0.375]} />
      </mesh>

      <mesh geometry={lights.wires} material={mats.steel} />
      {lights.bulbs.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.bulbs[i]} />
      ))}

      <mesh geometry={beds.walls} material={mats.bed} castShadow receiveShadow />
      <mesh geometry={beds.caps} material={mats.cap} receiveShadow />
      <mesh geometry={beds.soil} material={mats.soil} receiveShadow />
      <mesh geometry={beds.green} material={mats.green} castShadow receiveShadow />
      <mesh geometry={beds.blue} material={mats.blue} castShadow receiveShadow />
      <mesh geometry={beds.bloom} material={mats.bloom} />
      <mesh geometry={birds.pink} material={mats.flamingo} castShadow />
      <mesh geometry={birds.dark} material={mats.beak} />
    </group>
  );
}
