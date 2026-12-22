import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import { useWorldFrame } from "../WorldActive";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  Shape,
  type Material,
  type Texture,
} from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { tsl, type N } from "../tsl";
import DoorTrigger from "../DoorTrigger";
import MallDoor from "../mall/MallDoor";
import { markWorldReady } from "../worldStore";
import { makeBackSoonTexture } from "../stockroom/textures";
import * as C from "./constants";
import {
  makeCarpetTexture,
  makeConsolePanelTexture,
  makeCueSheetTexture,
  makeExitTexture,
  makeFabricTexture,
  makeNeonWordTexture,
  makeNightSampleTexture,
  makePriceBoardTexture,
  makeProjectorPlateTexture,
  makeSkyChartTexture,
  makeStarBallTexture,
  makeStubTexture,
  makeTextPanel,
  makeWallTexture,
} from "./textures";

// QA hook: ?freeze=1 holds the projector, the twinkle and the Milky Way's
// drift still, so the flicker-diff tool can isolate geometry.
const FREEZE = new URLSearchParams(window.location.search).has("freeze");

// The Agora Planetarium, behind a to-let unit on the mall's upper gallery:
// where the night is made. A violet foyer with a ticket booth and a sample of
// night in a case, and through a curtained passage the dome, where the
// projector shows the sky over Plato's Cove at 18:47: the sunset held in the
// west, the stars already out, and constellations made of the island's own
// inventory. The moon is on call elsewhere.

type Vec3 = [number, number, number];

export default function PlanetariumWorld({ active }: { active: boolean }) {
  const a = useAssets();
  useEffect(() => {
    markWorldReady("planetarium");
  }, []);

  return (
    <group name="planetarium-world">
      <ambientLight intensity={0.22} color="#8a6ad0" />
      <hemisphereLight intensity={0.55} color="#7a5cc8" groundColor="#1a0c26" />
      <Shell a={a} />
      <Dome a={a} />
      <Foyer a={a} />
      <Seats a={a} />
      <Projector a={a} />
      <Console a={a} />
      <MallDoor
        x={C.DOOR_X}
        z={C.DOOR_Z}
        normal={[0, -1]}
        card="BACK IN 5 MINUTES"
      />
      <DoorTrigger to="mall" x={C.DOOR_X} z={C.DOOR_Z} normal={[0, -1]} active={active} />
    </group>
  );
}

// ── Shared materials ──────────────────────────────────────────────────────

type Assets = ReturnType<typeof makeAssets>;

function std(params: ConstructorParameters<typeof MeshStandardMaterial>[0]) {
  return new MeshStandardMaterial(params);
}

function glow(r: number, g: number, b: number) {
  return new MeshBasicMaterial({ color: new Color(r, g, b), toneMapped: false });
}

function makeAssets() {
  const foyerW = C.FOYER_HALF_W * 2;
  const foyerL = C.FOYER_Z1 - C.FOYER_Z0;
  const floorW = C.BOUNDS.maxX - C.BOUNDS.minX;
  const floorL = C.BOUNDS.maxZ - C.BOUNDS.minZ;
  const panel = (
    lines: Parameters<typeof makeTextPanel>[0],
    opts: Parameters<typeof makeTextPanel>[1],
    extra: ConstructorParameters<typeof MeshStandardMaterial>[0] = {},
  ) => std({ map: makeTextPanel(lines, opts), roughness: 0.5, ...extra });
  const starBall = makeStarBallTexture();
  const mats = {
    carpet: std({ map: makeCarpetTexture([floorW / 3, floorL / 3]), roughness: 0.95 }),
    wallLong: std({ map: makeWallTexture([foyerL / 1.2, C.FOYER_H / 1.2]), roughness: 0.9 }),
    wallShort: std({ map: makeWallTexture([foyerW / 1.2, C.FOYER_H / 1.2]), roughness: 0.9 }),
    fabric: std({
      map: makeFabricTexture([(2 * Math.PI * C.DOME_R) / 1.4, 1]),
      roughness: 1,
      side: BackSide,
    }),
    ceiling: std({ color: "#140b22", roughness: 1 }),
    trim: std({ color: "#3fd6c8", roughness: 0.35, metalness: 0.4 }),
    pinkTrim: std({ color: "#ff6fb5", roughness: 0.35, metalness: 0.3 }),
    cove: std({ color: "#241638", roughness: 0.8, side: BackSide }),
    velvet: new MeshPhysicalMaterial({
      color: "#a8164f",
      roughness: 0.75,
      sheen: 1,
      sheenColor: new Color("#ff7ab8"),
      sheenRoughness: 0.45,
    }),
    curtain: new MeshPhysicalMaterial({
      color: "#7c1450",
      roughness: 0.8,
      sheen: 1,
      sheenColor: new Color("#ff7ab8"),
      sheenRoughness: 0.5,
      side: DoubleSide,
    }),
    seatFrame: std({ color: "#2a2233", roughness: 0.4, metalness: 0.7 }),
    brass: std({ color: "#c9a35a", roughness: 0.3, metalness: 0.9 }),
    darkMetal: std({ color: "#1e1a28", roughness: 0.45, metalness: 0.7 }),
    projectorBody: std({ color: "#3a2f52", roughness: 0.4, metalness: 0.6 }),
    starBall: std({
      map: starBall,
      emissiveMap: starBall,
      emissive: new Color(2.2, 2.2, 2.4),
      roughness: 0.3,
      metalness: 0.5,
    }),
    laminate: std({ color: "#f27ab4", roughness: 0.35 }),
    boothDark: std({ color: "#120b1c", roughness: 0.9 }),
    glass: std({
      color: "#a7c7e6",
      metalness: 0.3,
      roughness: 0.05,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: DoubleSide,
    }),
    deskTop: std({ color: "#2e2838", roughness: 0.5 }),
    consolePanel: std({ map: makeConsolePanelTexture(), roughness: 0.5 }),
    cueSheet: std({ map: makeCueSheetTexture(), roughness: 0.85 }),
    clipboard: std({ color: "#8a6a44", roughness: 0.7 }),
    backSoon: std({ map: makeBackSoonTexture(), roughness: 0.8, side: DoubleSide }),
    mug: std({ color: "#3fd6c8", roughness: 0.35 }),
    stub: std({ map: makeStubTexture(), roughness: 0.8 }),
    priceBoard: std({ map: makePriceBoardTexture(), roughness: 0.6 }),
    plate: std({ map: makeProjectorPlateTexture(), roughness: 0.35, metalness: 0.6 }),
    exit: new MeshBasicMaterial({ map: makeExitTexture(["EXIT", "TO THE AGORA"]), color: new Color(1.4, 1.4, 1.4), toneMapped: false }),
    domeNeon: new MeshBasicMaterial({
      map: makeNeonWordTexture("THE DOME", "#ff5fb8", "#ff2f9a"),
      color: new Color(2.2, 2.2, 2.2),
      transparent: true,
      blending: AdditiveBlending, // the black ground disappears
      depthWrite: false,
      toneMapped: false,
    }),
    tickets: new MeshBasicMaterial({
      map: makeNeonWordTexture("TICKETS", "#5ff3e6", "#20d6c8"),
      color: new Color(2, 2, 2),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    eyes: panel(
      [
        { text: "PLEASE ALLOW", size: 34 },
        { text: "5 MINUTES", size: 52, color: "#ff8fcf" },
        { text: "FOR YOUR EYES", size: 34 },
        { text: "TO ADJUST", size: 34 },
      ],
      { w: 512, h: 384, bg: "#1b1030", fg: "#f3e9ff", border: "#3fd6c8" },
    ),
    foundingPlaque: panel(
      [
        { text: "THE AGORA PLANETARIUM", size: 40 },
        { text: "OPENED 21 JUNE 1987", size: 28, weight: "500" },
        { text: "", size: 12 },
        { text: "NIGHT IS NOT SUPPLIED BY THE MAINS.", size: 26, weight: "500" },
        { text: "IT IS MADE HERE, NIGHTLY.", size: 26, weight: "500" },
      ],
      { w: 768, h: 384, bg: "#c9a35a", fg: "#2a1c10", border: "#2a1c10" },
      { metalness: 0.6, roughness: 0.35 },
    ),
    caseLabel: panel(
      [
        { text: "NIGHT", size: 64 },
        { text: "(SAMPLE)", size: 34, weight: "500" },
        { text: "", size: 10 },
        { text: "MADE ON THE PREMISES.", size: 26, weight: "500" },
        { text: "PLEASE DO NOT OPEN THE CASE:", size: 26, weight: "500" },
        { text: "IT DOES NOT GO BACK IN.", size: 26, weight: "500" },
      ],
      { w: 512, h: 384, bg: "#f2ecf6", fg: "#24183a", border: "#24183a" },
    ),
    nightSample: (() => {
      const t = makeNightSampleTexture();
      return std({ map: t, emissiveMap: t, emissive: new Color(2.4, 2.4, 2.6), roughness: 1 });
    })(),
    // Little lights.
    downlight: glow(1.9, 1.3, 2.0),
    aisleLamp: glow(2.6, 1.6, 0.7),
    lampPink: glow(2.0, 0.7, 1.4),
    lampTeal: glow(0.6, 2.6, 2.4),
    lampGreen: glow(0.6, 2.4, 1.0),
    lampOff: std({ color: "#2a2630", roughness: 0.4 }),
  };
  return { mats };
}

function useAssets() {
  const a = useMemo(makeAssets, []);
  useEffect(
    () => () => {
      for (const m of Object.values(a.mats) as Material[]) {
        const t = m as MeshStandardMaterial;
        t.map?.dispose();
        t.emissiveMap?.dispose();
        m.dispose();
      }
    },
    [a],
  );
  return a;
}

// ── The shell ────────────────────────────────────────────────────────────

function Shell({ a }: { a: Assets }) {
  const m = a.mats;
  const floorW = C.BOUNDS.maxX - C.BOUNDS.minX;
  const floorL = C.BOUNDS.maxZ - C.BOUNDS.minZ;
  const foyerW = C.FOYER_HALF_W * 2;
  const foyerL = C.FOYER_Z1 - C.FOYER_Z0;
  const foyerCz = (C.FOYER_Z0 + C.FOYER_Z1) / 2;
  const H = C.FOYER_H;

  // The foyer's north wall, with the passage cut out of it.
  const northWall = useMemo(() => {
    const s = new Shape();
    s.moveTo(-C.FOYER_HALF_W, 0);
    s.lineTo(-C.PASSAGE_HALF_W, 0);
    s.lineTo(-C.PASSAGE_HALF_W, C.PASSAGE_H);
    s.lineTo(C.PASSAGE_HALF_W, C.PASSAGE_H);
    s.lineTo(C.PASSAGE_HALF_W, 0);
    s.lineTo(C.FOYER_HALF_W, 0);
    s.lineTo(C.FOYER_HALF_W, H);
    s.lineTo(-C.FOYER_HALF_W, H);
    s.closePath();
    return s;
  }, [H]);
  // ShapeGeometry's UVs are its coordinates in metres; the wall texture
  // repeats every 1.2 m in each direction already, so scale them to match.
  const northMat = useMemo(() => {
    const mat = m.wallShort.clone();
    const map = m.wallShort.map!.clone();
    map.repeat.set(1 / 1.2, 1 / 1.2);
    map.needsUpdate = true;
    mat.map = map;
    return mat;
  }, [m.wallShort]);
  useEffect(() => () => {
    northMat.map?.dispose();
    northMat.dispose();
  }, [northMat]);

  // The round wall below the dome, open where the passage comes through.
  const wallGeo = useMemo(
    () =>
      new CylinderGeometry(
        C.DOME_R,
        C.DOME_R,
        C.SPRING_Y,
        160,
        1,
        true,
        C.PASSAGE_HALF_ANGLE,
        Math.PI * 2 - 2 * C.PASSAGE_HALF_ANGLE,
      ),
    [],
  );
  const lintelGeo = useMemo(
    () =>
      new CylinderGeometry(
        C.DOME_R,
        C.DOME_R,
        C.SPRING_Y - C.PASSAGE_H,
        8,
        1,
        true,
        -C.PASSAGE_HALF_ANGLE,
        2 * C.PASSAGE_HALF_ANGLE,
      ),
    [],
  );
  useEffect(() => () => {
    wallGeo.dispose();
    lintelGeo.dispose();
  }, [wallGeo, lintelGeo]);

  // Small star downlights in the foyer ceiling.
  const downlights = useMemo(() => {
    const out: Vec3[] = [];
    for (let i = 0; i < 26; i++) {
      const x = -C.FOYER_HALF_W + 0.8 + ((i * 3.7) % (foyerW - 1.6));
      const z = C.FOYER_Z0 + 0.8 + ((i * 2.3 + (i % 3) * 1.1) % (foyerL - 1.6));
      out.push([x, H - 0.01, z]);
    }
    return out;
  }, [foyerW, foyerL, H]);

  return (
    <group name="shell">
      {/* One carpet under everything. */}
      <mesh
        position={[(C.BOUNDS.minX + C.BOUNDS.maxX) / 2, 0, (C.BOUNDS.minZ + C.BOUNDS.maxZ) / 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={m.carpet}
        receiveShadow>
        <planeGeometry args={[floorW, floorL]} />
      </mesh>

      {/* The foyer. */}
      <mesh position={[0, H, foyerCz]} rotation={[Math.PI / 2, 0, 0]} material={m.ceiling}>
        <planeGeometry args={[foyerW, foyerL]} />
      </mesh>
      <mesh position={[-C.FOYER_HALF_W, H / 2, foyerCz]} rotation={[0, Math.PI / 2, 0]} material={m.wallLong}>
        <planeGeometry args={[foyerL, H]} />
      </mesh>
      <mesh position={[C.FOYER_HALF_W, H / 2, foyerCz]} rotation={[0, -Math.PI / 2, 0]} material={m.wallLong}>
        <planeGeometry args={[foyerL, H]} />
      </mesh>
      <mesh position={[0, H / 2, C.FOYER_Z1]} rotation={[0, Math.PI, 0]} material={m.wallShort}>
        <planeGeometry args={[foyerW, H]} />
      </mesh>
      <mesh position={[0, 0, C.FOYER_Z0]} material={northMat}>
        <shapeGeometry args={[northWall]} />
      </mesh>
      {/* A pink and teal rail round the foyer at dado height. */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * (C.FOYER_HALF_W - 0.03), 1.05, foyerCz]} material={m.pinkTrim}>
            <boxGeometry args={[0.06, 0.08, foyerL - 0.02]} />
          </mesh>
          <mesh position={[s * (C.FOYER_HALF_W - 0.025), 0.93, foyerCz]} material={m.trim}>
            <boxGeometry args={[0.05, 0.05, foyerL - 0.02]} />
          </mesh>
        </group>
      ))}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * (C.PASSAGE_HALF_W + (C.FOYER_HALF_W - C.PASSAGE_HALF_W) / 2), 1.05, C.FOYER_Z0 + 0.03]}
          material={m.pinkTrim}>
          <boxGeometry args={[C.FOYER_HALF_W - C.PASSAGE_HALF_W - 0.12, 0.08, 0.06]} />
        </mesh>
      ))}
      <instancedMesh
        args={[undefined, m.downlight, downlights.length]}
        ref={(mesh) => {
          if (!mesh) return;
          const o = new Object3D();
          downlights.forEach((p, i) => {
            o.position.set(...p);
            o.rotation.set(Math.PI / 2, 0, 0);
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
          });
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingSphere();
        }}>
        <circleGeometry args={[0.05, 10]} />
      </instancedMesh>

      {/* The passage: jambs, and a head on the dome side. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (C.PASSAGE_HALF_W + 0.1), C.PASSAGE_H / 2, C.FOYER_Z0 - 0.2]} material={m.trim}>
          <boxGeometry args={[0.2, C.PASSAGE_H, 0.3]} />
        </mesh>
      ))}
      <mesh position={[0, C.PASSAGE_H + 0.05, C.FOYER_Z0 - 0.2]} material={m.trim}>
        <boxGeometry args={[C.PASSAGE_HALF_W * 2 + 0.4, 0.1, 0.3]} />
      </mesh>

      {/* The round wall and the bit over the passage. */}
      <mesh geometry={wallGeo} position={[C.DOME_X, C.SPRING_Y / 2, C.DOME_Z]} material={m.fabric} />
      <mesh
        geometry={lintelGeo}
        position={[C.DOME_X, C.PASSAGE_H + (C.SPRING_Y - C.PASSAGE_H) / 2, C.DOME_Z]}
        material={m.fabric}
      />
    </group>
  );
}

// ── The dome ─────────────────────────────────────────────────────────────

// The sky over Plato's Cove at 18:47, as the projector shows it: a violet
// night going navy at the zenith, the sunset held low in the west, two
// layers of stars, the Milky Way, and the chart (figures, names, the island's
// skyline) over the top. Output is linear HDR. (TSL; was a GLSL shader.)
function makeDomeMaterial(chart: Texture) {
  const {
    Fn, abs, asin, atan, clamp, dot, exp, float, floor, fract, length, max, mix, normalize,
    positionWorld, pow, sin, smoothstep, step, texture, uniform, vec2, vec3, dFdx, dFdy,
  } = tsl;
  const PI = Math.PI;
  const uTime = uniform(0);
  const center = vec3(C.DOME_X, C.SPRING_Y, C.DOME_Z);

  const hash13 = Fn(([q]: [N]) => {
    let p = fract(q.mul(0.1031));
    p = p.add(dot(p, p.zyx.add(31.32)));
    return fract(p.x.add(p.y).mul(p.z));
  });
  const hash33 = Fn(([p]: [N]) =>
    fract(
      sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))).mul(
        43758.5453123,
      ),
    ),
  );
  const noise = Fn(([p]: [N]) => {
    const i = floor(p);
    let f = fract(p);
    f = f.mul(f).mul(f.mul(-2).add(3));
    const h = (x: number, y: number, z: number) => hash13(i.add(vec3(x, y, z)));
    return mix(
      mix(mix(h(0, 0, 0), h(1, 0, 0), f.x), mix(h(0, 1, 0), h(1, 1, 0), f.x), f.y),
      mix(mix(h(0, 0, 1), h(1, 0, 1), f.x), mix(h(0, 1, 1), h(1, 1, 1), f.x), f.y),
      f.z,
    );
  });
  const fbm = Fn(([q]: [N]) => {
    let p = q;
    let v: N = float(0);
    let a = 0.5;
    for (let i = 0; i < 4; i++) {
      v = v.add(noise(p).mul(a));
      p = p.mul(2.03);
      a *= 0.5;
    }
    return v;
  });
  // One layer of stars: one candidate per cell of a 3D grid, kept if it is
  // bright enough, drawn as a soft dot.
  const stars = (dir: N, scale: number, keep: number, radius: number) => {
    const p = dir.mul(scale);
    const cell = floor(p);
    const f = fract(p);
    const r = hash33(cell);
    const h = hash13(cell.add(17));
    const at = r.mul(0.7).add(0.15);
    const d = length(f.sub(at));
    const tw = sin(uTime.mul(r.x.mul(3).add(1)).add(r.y.mul(40))).mul(0.25).add(0.75);
    return smoothstep(radius, 0, d)
      .mul(h.div(keep).oneMinus().mul(1.6).add(0.4))
      .mul(tw)
      .mul(step(h, keep));
  };

  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: true, fog: false });
  material.colorNode = Fn(() => {
    const dir = normalize(positionWorld.sub(center));
    const el = asin(clamp(dir.y, 0, 1));
    const h = el.div(PI * 0.5);
    const flat = max(length(dir.xz), 1e-4);
    // 1 to the west (-x), 0 to the east.
    const west = clamp(dir.x.negate().div(flat), -1, 1).mul(0.5).add(0.5);

    let col: N = mix(vec3(0.1, 0.035, 0.2), vec3(0.035, 0.014, 0.11), smoothstep(0, 0.35, h));
    col = mix(col, vec3(0.006, 0.006, 0.03), smoothstep(0.35, 1, h));

    // The sunset, held: orange at the waterline going pink, strongest in
    // the west and still a glow all round.
    const glowAmt = exp(h.mul(-7)).mul(pow(west, 2.2).mul(0.88).add(0.12));
    let sunset: N = mix(vec3(1, 0.38, 0.12), vec3(0.95, 0.12, 0.45), smoothstep(0, 0.14, h));
    sunset = mix(sunset, vec3(0.45, 0.12, 0.6), smoothstep(0.12, 0.35, h));
    col = col.add(sunset.mul(glowAmt).mul(1.25));

    // The cove lights' wash up the foot of the dome: teal east, pink west.
    col = col.add(mix(vec3(0.05, 0.5, 0.48), vec3(0.6, 0.1, 0.4), west).mul(exp(h.mul(-40))).mul(0.8));

    // The Milky Way, a tilted band, drifting very slowly.
    const n = vec3(0.42, 0.5, 0.76).normalize();
    const d = dot(dir, n);
    const q = dir.mul(5).add(vec3(uTime.mul(0.004), 0, 0));
    const cloud = fbm(q.mul(1.6));
    const band = exp(d.mul(d).negate().div(cloud.mul(0.02).add(0.03))).mul(smoothstep(0.25, 0.75, cloud.add(0.15)));
    const milky = mix(vec3(0.42, 0.25, 0.75), vec3(0.95, 0.35, 0.7), fbm(q.mul(3.1).add(7)));
    const dark = smoothstep(0.55, 0.7, fbm(q.mul(4).add(3)));
    col = col.add(milky.mul(band).mul(dark.mul(-0.25).add(0.42)).mul(smoothstep(0.03, 0.2, h)));

    // Stars, fewer and fainter toward the horizon's glow.
    let st: N = stars(dir, 140, 0.22, 0.16).add(stars(dir, 60, 0.12, 0.11).mul(2.2));
    st = st.add(band.mul(stars(dir, 260, 0.35, 0.2)).mul(0.8));
    col = col.add(vec3(0.95, 0.92, 1).mul(st).mul(smoothstep(0.04, 0.2, h)).mul(glowAmt.mul(-0.8).add(1)));

    // The chart, on top. Sample with the gradient of a seam-free azimuth so
    // the wrap at the south doesn't draw a line.
    const az = atan(dir.x, dir.z.negate());
    const uv = vec2(az.div(2 * PI).add(0.5), h);
    const uv2 = vec2(fract(uv.x.add(0.5)), h);
    const seamFree = abs(dFdx(uv2).x).add(abs(dFdy(uv2).x)).lessThan(abs(dFdx(uv).x).add(abs(dFdy(uv).x)));
    const dx = seamFree.select(dFdx(uv2), dFdx(uv));
    const dy = seamFree.select(dFdy(uv2), dFdy(uv));
    const chartSample = texture(chart, uv).grad(dx, dy);
    return mix(col, chartSample.rgb.mul(1.7), chartSample.a);
  })();
  return Object.assign(material, { uniforms: { uTime, uChart: { value: chart } } });
}

function Dome({ a }: { a: Assets }) {
  const m = a.mats;
  const material = useMemo(() => {
    return makeDomeMaterial(makeSkyChartTexture());
  }, []);
  useEffect(() => () => {
    (material.uniforms.uChart.value as Texture).dispose();
    material.dispose();
  }, [material]);
  useWorldFrame((_, dt) => {
    if (!FREEZE) material.uniforms.uTime.value += dt;
  });

  // The cove's LED strip: pink in the west fading through lilac to teal in
  // the east, by vertex colour.
  const stripGeo = useMemo(() => {
    const g = new CylinderGeometry(C.COVE_IN - 0.02, C.COVE_IN - 0.02, 0.05, 160, 1, true);
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const pink = new Color(3.0, 0.7, 1.9);
    const teal = new Color(0.5, 2.8, 2.6);
    const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const west = (-pos.getX(i) / (C.COVE_IN - 0.02)) * 0.5 + 0.5;
      c.copy(teal).lerp(pink, west);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute("color", new BufferAttribute(colors, 3));
    return g;
  }, []);
  const stripMat = useMemo(
    () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: BackSide }),
    [],
  );
  useEffect(() => () => {
    stripGeo.dispose();
    stripMat.dispose();
  }, [stripGeo, stripMat]);

  const ledge = C.SPRING_Y + 0.15 - C.COVE_Y;
  return (
    <group name="dome">
      <mesh position={[C.DOME_X, C.SPRING_Y, C.DOME_Z]} material={material}>
        <sphereGeometry args={[C.DOME_R, 128, 48, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {/* The cove: a ledge round the foot of the dome, its fascia facing
          in, the LEDs along its lower lip, and its top hiding the join. */}
      <mesh position={[C.DOME_X, C.COVE_Y + ledge / 2, C.DOME_Z]} material={m.cove}>
        <cylinderGeometry args={[C.COVE_IN, C.COVE_IN, ledge, 160, 1, true]} />
      </mesh>
      <mesh position={[C.DOME_X, C.COVE_Y, C.DOME_Z]} rotation={[Math.PI / 2, 0, 0]} material={m.cove}>
        <ringGeometry args={[C.COVE_IN, C.DOME_R + 0.01, 160]} />
      </mesh>
      <mesh position={[C.DOME_X, C.SPRING_Y + 0.15, C.DOME_Z]} rotation={[-Math.PI / 2, 0, 0]} material={m.cove}>
        <ringGeometry args={[C.COVE_IN, C.DOME_R + 0.01, 160]} />
      </mesh>
      <mesh geometry={stripGeo} position={[C.DOME_X, C.COVE_Y + 0.04, C.DOME_Z]} material={stripMat} />
      {/* The cove lights' colour on the room below. */}
      <pointLight position={[C.DOME_X - 10, 2.4, C.DOME_Z]} color="#ff4fa8" intensity={14} distance={16} decay={2} />
      <pointLight position={[C.DOME_X + 10, 2.4, C.DOME_Z]} color="#3fe0d2" intensity={11} distance={16} decay={2} />
      <pointLight position={[C.DOME_X, 2.4, C.DOME_Z - 10]} color="#a77bff" intensity={9} distance={14} decay={2} />
      <pointLight position={[C.DOME_X, 2.4, C.DOME_Z + 9]} color="#ff7ab8" intensity={8} distance={12} decay={2} />

      {/* Aisle lights along the four aisles. */}
      <AisleLights a={a} />

      {/* EXIT, low beside the passage, on the round wall. */}
      {(() => {
        const ang = C.PASSAGE_HALF_ANGLE + 0.1;
        const r = C.DOME_R - 0.04;
        const x = C.DOME_X + Math.sin(ang) * r;
        const z = C.DOME_Z + Math.cos(ang) * r;
        return (
          <mesh position={[x, 2.25, z]} rotation={[0, ang + Math.PI, 0]} material={m.exit}>
            <planeGeometry args={[0.7, 0.22]} />
          </mesh>
        );
      })()}
    </group>
  );
}

function AisleLights({ a }: { a: Assets }) {
  const spots = useMemo(() => {
    const out: Vec3[] = [];
    for (const [ux, uz] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      for (const r of [4.6, 6.1, 7.3, 8.5, 9.7]) {
        for (const side of [-1, 1]) {
          // Along both edges of the aisle.
          const off = side * 1.35;
          out.push([C.DOME_X + ux * r + uz * off, 0.012, C.DOME_Z + uz * r - ux * off]);
        }
      }
    }
    return out;
  }, []);
  return (
    <instancedMesh
      args={[undefined, a.mats.aisleLamp, spots.length]}
      ref={(mesh) => {
        if (!mesh) return;
        const o = new Object3D();
        spots.forEach((p, i) => {
          o.position.set(...p);
          o.rotation.set(-Math.PI / 2, 0, 0);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }}>
      <circleGeometry args={[0.045, 10]} />
    </instancedMesh>
  );
}

// ── The seats ────────────────────────────────────────────────────────────

// Each seat is a few parts, one instanced mesh per part. A seat's own frame:
// the sitter looks along -z, the back is behind them (+z), reclined.
interface Part {
  size: Vec3;
  at: Vec3;
  tilt?: number; // about x
  material: "velvet" | "seatFrame";
  // Placed on both sides (mirrored in x).
  pair?: boolean;
}
const SEAT_PARTS: Part[] = [
  { size: [0.2, 0.32, 0.2], at: [0, 0.16, 0.05], material: "seatFrame" },
  { size: [C.SEAT_W - 0.1, 0.15, 0.58], at: [0, 0.4, 0], material: "velvet" },
  { size: [C.SEAT_W - 0.08, 0.95, 0.14], at: [0, 0.86, 0.42], tilt: -0.5, material: "velvet" },
  { size: [0.07, 0.09, 0.5], at: [C.SEAT_W / 2 - 0.035, 0.64, 0.05], material: "seatFrame", pair: true },
  { size: [0.06, 0.24, 0.06], at: [C.SEAT_W / 2 - 0.035, 0.5, -0.12], material: "seatFrame", pair: true },
];

function Seats({ a }: { a: Assets }) {
  const refs = useRef<(InstancedMesh | null)[]>([]);
  useLayoutEffect(() => {
    const seat = new Object3D();
    const part = new Object3D();
    const mat = new Matrix4();
    SEAT_PARTS.forEach((p, k) => {
      const mesh = refs.current[k];
      if (!mesh) return;
      let i = 0;
      for (const s of C.SEATS) {
        seat.position.set(s.x, 0, s.z);
        seat.rotation.set(0, s.yaw, 0);
        seat.updateMatrix();
        for (const side of p.pair ? [-1, 1] : [1]) {
          part.position.set(p.at[0] * side, p.at[1], p.at[2]);
          part.rotation.set(p.tilt ?? 0, 0, 0);
          part.scale.set(...p.size);
          part.updateMatrix();
          mat.multiplyMatrices(seat.matrix, part.matrix);
          mesh.setMatrixAt(i++, mat);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    });
  }, []);

  const s = C.STUB_SEAT;
  return (
    <group name="seats">
      {SEAT_PARTS.map((p, k) => (
        <instancedMesh
          key={k}
          ref={(m) => {
            refs.current[k] = m;
          }}
          args={[undefined, a.mats[p.material], C.SEATS.length * (p.pair ? 2 : 1)]}
          castShadow
          receiveShadow>
          <boxGeometry args={[1, 1, 1]} />
        </instancedMesh>
      ))}
      {/* A ticket stub left on a seat in row A. */}
      <group position={[s.x, 0, s.z]} rotation={[0, s.yaw, 0]}>
        <mesh position={[0.06, 0.4 + 0.075 + 0.004, -0.06]} rotation={[-Math.PI / 2, 0, 0.4]} material={a.mats.stub}>
          <planeGeometry args={[0.16, 0.08]} />
        </mesh>
      </group>
    </group>
  );
}

// ── The projector ────────────────────────────────────────────────────────

function Projector({ a }: { a: Assets }) {
  const m = a.mats;
  const head = useRef<Group>(null);
  useWorldFrame((_, dt) => {
    if (head.current && !FREEZE) head.current.rotation.y += dt * 0.025;
  });
  const posts = 10;
  return (
    <group name="projector" position={[C.DOME_X, 0, C.DOME_Z]}>
      {/* The rail round it. */}
      <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.brass}>
        <torusGeometry args={[C.PROJECTOR_RAIL_R, 0.03, 8, 64]} />
      </mesh>
      {Array.from({ length: posts }, (_, k) => {
        const ang = (k / posts) * Math.PI * 2;
        return (
          <mesh
            key={k}
            position={[Math.sin(ang) * C.PROJECTOR_RAIL_R, 0.45, Math.cos(ang) * C.PROJECTOR_RAIL_R]}
            material={m.brass}>
            <cylinderGeometry args={[0.025, 0.025, 0.9, 8]} />
          </mesh>
        );
      })}
      {/* The pedestal, and its plate facing the passage. */}
      <mesh position={[0, C.PEDESTAL_H / 2, 0]} material={m.projectorBody} castShadow>
        <cylinderGeometry args={[C.PEDESTAL_R * 0.85, C.PEDESTAL_R, C.PEDESTAL_H, 32]} />
      </mesh>
      <mesh position={[0, 0.55, C.PEDESTAL_R * 0.93 + 0.02]} rotation={[-0.06, 0, 0]} material={m.plate}>
        <planeGeometry args={[0.6, 0.3]} />
      </mesh>
      {/* The column up to the head. */}
      <mesh position={[0, C.PEDESTAL_H + 0.5, 0]} material={m.darkMetal}>
        <cylinderGeometry args={[0.16, 0.2, 1.0, 16]} />
      </mesh>
      <group ref={head} position={[0, C.PROJECTOR_AXIS_Y, 0]}>
        {/* The yoke. */}
        <mesh position={[0, -0.6, 0]} material={m.darkMetal}>
          <boxGeometry args={[0.5, 0.18, 0.5]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[0, -0.25, s * 0.32]} material={m.darkMetal}>
            <boxGeometry args={[0.16, 0.7, 0.08]} />
          </mesh>
        ))}
        {/* The dumbbell: an axis tilted toward the pole, a star ball at
            each end, the planet cage in the middle. */}
        <group rotation={[0, 0, C.PROJECTOR_TILT]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={m.projectorBody}>
            <cylinderGeometry args={[0.13, 0.13, C.PROJECTOR_SPAN - 0.6, 16]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s} position={[(s * C.PROJECTOR_SPAN) / 2, 0, 0]}>
              <mesh material={m.starBall}>
                <sphereGeometry args={[C.BALL_R, 48, 24]} />
              </mesh>
              <mesh position={[-s * (C.BALL_R + 0.05), 0, 0]} rotation={[0, 0, Math.PI / 2]} material={m.darkMetal}>
                <cylinderGeometry args={[0.22, 0.3, 0.16, 20]} />
              </mesh>
            </group>
          ))}
          {/* The planet cage: a ring of small lamp housings. */}
          {Array.from({ length: 6 }, (_, k) => {
            const ang = (k / 6) * Math.PI * 2;
            return (
              <mesh
                key={k}
                position={[0, Math.cos(ang) * 0.3, Math.sin(ang) * 0.3]}
                rotation={[ang, 0, 0]}
                material={k === 3 ? m.lampOff : m.lampPink}>
                <cylinderGeometry args={[0.06, 0.06, 0.18, 10]} />
              </mesh>
            );
          })}
        </group>
      </group>
      {/* Its own small light, on the front rows. */}
      <pointLight position={[0, 2.4, 0]} color="#c9d8ff" intensity={5} distance={9} decay={2} />
    </group>
  );
}

// ── The console ──────────────────────────────────────────────────────────

function Console({ a }: { a: Assets }) {
  const m = a.mats;
  const w = C.CONSOLE_HALF_W * 2;
  const d = C.CONSOLE_Z1 - C.CONSOLE_Z0;
  const cz = (C.CONSOLE_Z0 + C.CONSOLE_Z1) / 2;
  const topY = C.CONSOLE_H;
  // The sloped panel along the back of the top.
  const panelD = 0.36;
  return (
    <group name="console">
      {/* Two pedestals and a modesty panel, with the knee hole between. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (C.CONSOLE_HALF_W - 0.25), (topY - 0.05) / 2, cz]} material={m.darkMetal}>
          <boxGeometry args={[0.5, topY - 0.05, d]} />
        </mesh>
      ))}
      <mesh position={[0, (topY - 0.05) / 2, C.CONSOLE_Z0 + 0.04]} material={m.darkMetal}>
        <boxGeometry args={[w - 1.0, topY - 0.05, 0.06]} />
      </mesh>
      <mesh position={[0, topY - 0.025, cz]} material={m.deskTop}>
        <boxGeometry args={[w, 0.05, d]} />
      </mesh>
      {/* Teal edge along the front. */}
      <mesh position={[0, topY - 0.025, C.CONSOLE_Z1 + 0.012]} material={m.trim}>
        <boxGeometry args={[w, 0.05, 0.02]} />
      </mesh>
      {/* The sloped panel: faders and lamps. */}
      <group position={[0, topY + 0.1, C.CONSOLE_Z0 + panelD / 2 + 0.02]} rotation={[0.55, 0, 0]}>
        <mesh material={m.darkMetal}>
          <boxGeometry args={[w - 0.1, 0.2, panelD]} />
        </mesh>
        <mesh position={[0, 0.101, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.consolePanel}>
          <planeGeometry args={[w - 0.16, panelD - 0.04]} />
        </mesh>
      </group>
      {/* On the desk: the cue sheet on a clipboard, a mug, the card. */}
      <group position={[-0.55, topY, C.CONSOLE_Z1 - 0.2]} rotation={[0, 0.18, 0]}>
        <mesh position={[0, 0.006, 0]} material={m.clipboard}>
          <boxGeometry args={[0.26, 0.012, 0.36]} />
        </mesh>
        <mesh position={[0, 0.0125, 0.01]} rotation={[-Math.PI / 2, 0, 0]} material={m.cueSheet}>
          <planeGeometry args={[0.22, 0.3]} />
        </mesh>
        <mesh position={[0, 0.02, -0.165]} material={m.brass}>
          <boxGeometry args={[0.1, 0.016, 0.03]} />
        </mesh>
      </group>
      <mesh position={[0.62, topY + 0.05, C.CONSOLE_Z1 - 0.16]} material={m.mug}>
        <cylinderGeometry args={[0.045, 0.04, 0.1, 16]} />
      </mesh>
      <mesh position={[0.15, topY + 0.07, C.CONSOLE_Z1 - 0.12]} rotation={[-0.35, 0, 0]} material={m.backSoon}>
        <planeGeometry args={[0.24, 0.14]} />
      </mesh>
      {/* A gooseneck lamp, left on. */}
      <group position={[1.25, topY, C.CONSOLE_Z0 + 0.25]}>
        <mesh position={[0, 0.015, 0]} material={m.darkMetal}>
          <cylinderGeometry args={[0.08, 0.09, 0.03, 16]} />
        </mesh>
        <mesh position={[-0.05, 0.22, 0.06]} rotation={[0.3, 0, 0.25]} material={m.darkMetal}>
          <cylinderGeometry args={[0.012, 0.012, 0.42, 6]} />
        </mesh>
        <mesh position={[-0.12, 0.42, 0.14]} rotation={[0.9, 0, 0]} material={m.lampPink}>
          <cylinderGeometry args={[0.03, 0.06, 0.08, 12]} />
        </mesh>
        <pointLight position={[-0.12, 0.3, 0.3]} color="#ff8fcf" intensity={2.2} distance={4} decay={2} />
      </group>
      {/* The operator's chair, pushed in. */}
      <group position={[0, 0, C.CHAIR_Z]}>
        <mesh position={[0, 0.03, 0]} material={m.darkMetal}>
          <cylinderGeometry args={[0.28, 0.28, 0.04, 5]} />
        </mesh>
        <mesh position={[0, 0.26, 0]} material={m.darkMetal}>
          <cylinderGeometry args={[0.03, 0.03, 0.42, 8]} />
        </mesh>
        <mesh position={[0, 0.5, 0]} material={m.velvet}>
          <boxGeometry args={[0.48, 0.09, 0.46]} />
        </mesh>
        <mesh position={[0, 0.85, 0.24]} rotation={[0.12, 0, 0]} material={m.velvet}>
          <boxGeometry args={[0.46, 0.55, 0.07]} />
        </mesh>
      </group>
    </group>
  );
}

// ── The foyer ────────────────────────────────────────────────────────────

function Foyer({ a }: { a: Assets }) {
  const m = a.mats;
  const poster = useTexture("/textures/planetarium/poster.webp");
  poster.colorSpace = SRGBColorSpace;
  const posterMat = useMemo(
    () => new MeshBasicMaterial({ map: poster, color: new Color(1.05, 1.05, 1.05), toneMapped: false }),
    [poster],
  );
  useEffect(() => () => posterMat.dispose(), [posterMat]);

  // A curtain: a plane rippled into folds.
  const curtainGeo = useMemo(() => {
    const g = new PlaneGeometry(0.9, C.PASSAGE_H + 0.3, 24, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, Math.sin((x / 0.9) * Math.PI * 7) * 0.06);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => curtainGeo.dispose(), [curtainGeo]);

  const bx = C.BOOTH_X0;
  const bz = (C.BOOTH_Z0 + C.BOOTH_Z1) / 2;
  const bw = C.BOOTH_X1 - C.BOOTH_X0;
  const bd = C.BOOTH_Z1 - C.BOOTH_Z0;
  const windowZ0 = C.BOOTH_Z0 + 2.0;
  const windowZ1 = C.BOOTH_Z1 - 0.3;
  const windowCz = (windowZ0 + windowZ1) / 2;
  const windowW = windowZ1 - windowZ0;

  return (
    <group name="foyer">
      <pointLight position={[-3, 3.0, 8.5]} color="#ff9ad0" intensity={10} distance={12} decay={2} />
      <pointLight position={[3, 3.0, 8.5]} color="#ff9ad0" intensity={8} distance={12} decay={2} />
      <pointLight position={[0, 3.0, 13.5]} color="#b89cff" intensity={10} distance={12} decay={2} />
      {/* A neon line round the top of the foyer's walls. */}
      <FoyerCoveLine a={a} />

      {/* Over the passage: the neon, and the signs either side. */}
      <mesh position={[0, 3.05, C.FOYER_Z0 + 0.03]} material={m.domeNeon}>
        <planeGeometry args={[1.9, 0.48]} />
      </mesh>
      <mesh position={[3.4, 1.75, C.FOYER_Z0 + 0.02]} material={m.eyes}>
        <planeGeometry args={[0.9, 0.675]} />
      </mesh>
      <mesh position={[-3.6, 1.65, C.FOYER_Z0 + 0.02]} material={m.foundingPlaque}>
        <planeGeometry args={[1.2, 0.6]} />
      </mesh>
      {/* Curtains, drawn back either side of the passage, on a rail. */}
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          geometry={curtainGeo}
          position={[s * (C.PASSAGE_HALF_W + 0.55), (C.PASSAGE_H + 0.3) / 2, C.FOYER_Z0 + 0.14]}
          material={m.curtain}
        />
      ))}
      <mesh position={[0, C.PASSAGE_H + 0.32, C.FOYER_Z0 + 0.14]} rotation={[0, 0, Math.PI / 2]} material={m.brass}>
        <cylinderGeometry args={[0.025, 0.025, C.PASSAGE_HALF_W * 2 + 2.4, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (C.PASSAGE_HALF_W + 1.2), C.PASSAGE_H + 0.32, C.FOYER_Z0 + 0.07]} material={m.brass}>
          <boxGeometry args={[0.04, 0.04, 0.14]} />
        </mesh>
      ))}

      {/* The ticket booth: pink laminate, a teal band, the window facing
          the foyer, the price board beside it. */}
      <mesh position={[bx + bw / 2, C.BOOTH_H / 2, bz]} material={m.laminate} castShadow>
        <boxGeometry args={[bw, C.BOOTH_H, bd]} />
      </mesh>
      <mesh position={[bx + bw / 2, C.BOOTH_H + 0.04, bz]} material={m.trim}>
        <boxGeometry args={[bw + 0.08, 0.08, bd + 0.08]} />
      </mesh>
      <mesh position={[bx - 0.005, 0.95, bz]} material={m.trim}>
        <boxGeometry args={[0.02, 0.1, bd]} />
      </mesh>
      {/* The window: a dark recess, the glass, a counter, and the card. */}
      <mesh position={[bx - 0.012, 1.5, windowCz]} rotation={[0, -Math.PI / 2, 0]} material={m.boothDark}>
        <planeGeometry args={[windowW, 0.95]} />
      </mesh>
      <mesh position={[bx - 0.06, 1.5, windowCz]} rotation={[0, -Math.PI / 2, 0]} material={m.glass}>
        <planeGeometry args={[windowW, 0.95]} />
      </mesh>
      {[windowZ0, windowZ1].map((z) => (
        <mesh key={z} position={[bx - 0.04, 1.5, z]} material={m.trim}>
          <boxGeometry args={[0.08, 0.99, 0.05]} />
        </mesh>
      ))}
      <mesh position={[bx - 0.04, 2.0, windowCz]} material={m.trim}>
        <boxGeometry args={[0.08, 0.05, windowW + 0.05]} />
      </mesh>
      <mesh position={[bx - 0.15, 1.02, windowCz]} material={m.laminate}>
        <boxGeometry args={[0.3, 0.05, windowW]} />
      </mesh>
      <mesh position={[bx - 0.035, 1.4, windowCz + 0.2]} rotation={[0, -Math.PI / 2, 0]} material={m.backSoon}>
        <planeGeometry args={[0.4, 0.24]} />
      </mesh>
      <mesh position={[bx - 0.012, 1.56, C.BOOTH_Z0 + 1.0]} rotation={[0, -Math.PI / 2, 0]} material={m.priceBoard}>
        <planeGeometry args={[1.2, 1.0]} />
      </mesh>
      <mesh position={[bx - 0.012, 2.27, bz]} rotation={[0, -Math.PI / 2, 0]} material={m.tickets}>
        <planeGeometry args={[1.5, 0.375]} />
      </mesh>

      {/* The night sample: a plinth, a glass case, and inside it, night. */}
      <group position={[C.CASE_X, 0, C.CASE_Z]}>
        <mesh position={[0, C.CASE_PLINTH_H / 2, 0]} material={m.laminate} castShadow>
          <boxGeometry args={[C.CASE_PLINTH, C.CASE_PLINTH_H, C.CASE_PLINTH]} />
        </mesh>
        <mesh position={[0, C.CASE_PLINTH_H + 0.02, 0]} material={m.trim}>
          <boxGeometry args={[C.CASE_PLINTH + 0.04, 0.04, C.CASE_PLINTH + 0.04]} />
        </mesh>
        <mesh position={[0, C.CASE_PLINTH_H + 0.04 + C.CASE_SIZE / 2, 0]} material={m.nightSample}>
          <boxGeometry args={[C.CASE_SIZE, C.CASE_SIZE, C.CASE_SIZE]} />
        </mesh>
        <mesh position={[0, C.CASE_PLINTH_H + 0.045 + 0.36, 0]} material={m.glass}>
          <boxGeometry args={[0.78, 0.72, 0.78]} />
        </mesh>
        <mesh position={[C.CASE_PLINTH / 2 + 0.006, 0.62, 0]} rotation={[0, Math.PI / 2, 0]} material={m.caseLabel}>
          <planeGeometry args={[0.6, 0.45]} />
        </mesh>
        <pointLight position={[0.6, 2.2, 0]} color="#d9c2ff" intensity={1.6} distance={3.5} decay={2} />
      </group>

      {/* The show poster, in a lightbox on the west wall. */}
      <group position={[-C.FOYER_HALF_W, 0, C.POSTER_Z]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 1.65, 0.05]} material={m.darkMetal}>
          <boxGeometry args={[C.POSTER_W + 0.12, C.POSTER_H + 0.12, 0.1]} />
        </mesh>
        <mesh position={[0, 1.65, 0.101]} material={posterMat}>
          <planeGeometry args={[C.POSTER_W, C.POSTER_H]} />
        </mesh>
      </group>
    </group>
  );
}

// Teal along the side walls, pink along the end walls, just under the
// ceiling.
function FoyerCoveLine({ a }: { a: Assets }) {
  const H = C.FOYER_H - 0.08;
  const L = C.FOYER_Z1 - C.FOYER_Z0;
  const cz = (C.FOYER_Z0 + C.FOYER_Z1) / 2;
  const W = C.FOYER_HALF_W * 2;
  return (
    <>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (C.FOYER_HALF_W - 0.03), H, cz]} material={a.mats.lampTeal}>
          <boxGeometry args={[0.04, 0.04, L - 0.1]} />
        </mesh>
      ))}
      {[C.FOYER_Z0 + 0.03, C.FOYER_Z1 - 0.03].map((z) => (
        <mesh key={z} position={[0, H, z]} material={a.mats.lampPink}>
          <boxGeometry args={[W - 0.1, 0.04, 0.04]} />
        </mesh>
      ))}
    </>
  );
}

useTexture.preload("/textures/planetarium/poster.webp");
