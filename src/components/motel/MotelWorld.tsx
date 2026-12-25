import { useEffect, useMemo, useRef, useState } from "react";
import { useLoader, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { useWorldFrame } from "../WorldActive";
import {
  AdditiveBlending,
  Box3,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  TubeGeometry,
  Vector3,
  type DirectionalLight,
  type Material,
} from "three";
import {
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  type Renderer,
} from "three/webgpu";
import { tsl } from "../tsl";
import {
  PoolCaustics,
  hideWaterFrom,
  poolCausticsEmissive,
  poolWaterMaterial,
  waterLayers,
  type PoolBounds,
} from "../water/poolWater";
import { useDisposable } from "../useDisposable";
import DoorTrigger from "../DoorTrigger";
import { markWorldReady } from "../worldStore";
import { useShadowPerFrame } from "../useShadowUpdates";
import { MODEL, useFittedModel, type FittedModel } from "../stockroom/models";
import {
  makeBarkTexture,
  makeClockTexture,
  makeFrondTexture,
  makeNeonTexture,
} from "../mall/textures";
import * as C from "./constants";
import Architecture from "./Architecture";
import Fixtures from "./Fixtures";
import Dressing from "./Dressing";
import { DesertCacti, Mountains, OutsideGround, SUN_DIR, Sky, dampReflection, windowReflection } from "./Landscape";
import {
  makeApronTexture,
  makeCopingMarkTexture,
  makeCanTexture,
  makeDadoTexture,
  makeGlowTexture,
  makeIceTexture,
  makeLabelTexture,
  makeRoomTexture,
  makeStuccoRelief,
  makeTowelTexture,
  makeDeckTexture,
  makeDisturbTexture,
  makeGateBoardTexture,
  makeGoldenHourPlaque,
  makeMotelBoardTexture,
  makeNumberTexture,
  makeOfficeSignTexture,
  makePoolRulesTexture,
  makePoolTileTexture,
  makeSmallSignTexture,
  makeStuccoTexture,
  makeUmbrellaTexture,
} from "./textures";

// QA hook: ?freeze=1 holds water, palms, the floating ring and the neon
// flicker still, so the flicker-diff tool can isolate geometry.
const FREEZE = new URLSearchParams(window.location.search).has("freeze");

// The Sunset Motel: a courtyard motel at permanent golden hour. The door in
// the cave's east wall comes out through the gate; the sun is going down in
// the west and has been for some time.

// The pool, for its water and caustics.
const POOL: PoolBounds = {
  waterY: C.WATER_Y,
  floorY: -C.POOL_DEPTH,
  minX: C.POOL_X - C.POOL_W / 2,
  maxX: C.POOL_X + C.POOL_W / 2,
  minZ: C.POOL_Z - C.POOL_D / 2,
  maxZ: C.POOL_Z + C.POOL_D / 2,
};

interface Props {
  active: boolean;
}

export default function MotelWorld({ active }: Props) {
  const a = useAssets();
  const gl = useThree((s) => s.gl) as unknown as Renderer;
  useWorldFrame(() => a.caustics.update(gl));
  useEffect(() => {
    markWorldReady("motel");
  }, []);
  // The palms sway, so it changes, but no faster than the frames.
  const sun = useRef<DirectionalLight>(null);
  useShadowPerFrame(sun);

  return (
    <group name="motel-world">
      <ambientLight intensity={0.5} color="#e6c4ff" />
      <hemisphereLight intensity={0.85} color="#c79bff" groundColor="#5a2a5c" />
      <directionalLight
        ref={sun}
        color="#ff9c74"
        intensity={2.7}
        position={[SUN_DIR.x * 90, SUN_DIR.y * 90, SUN_DIR.z * 90]}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        shadow-camera-near={1}
        shadow-camera-far={180}
        shadow-bias={-0.0006}
        shadow-normalBias={0.08}
      />
      <Sky />
      <Mountains />
      <OutsideGround />
      <DesertCacti />
      <Dressing />
      <Courtyard a={a} />
      <Building a={a} />
      <Architecture a={a} />
      <Fixtures a={a} />
      <Pool a={a} />
      <NeonSign a={a} />
      <Gate a={a} />
      <Palms a={a} />
      <Parasols a={a} />
      <PoolsideTable a={a} />
      <Fittings a={a} />
      <Venus a={a} />
      <PoolPlant a={a} />
      <DoorTrigger
        to="lido"
        x={C.PLANT_DOOR_X}
        z={C.PLANT_DOOR_Z}
        normal={[0, -1]}
        active={active}
      />
      <DoorTrigger
        to="cave"
        x={C.MOTEL_DOOR_X}
        z={C.MOTEL_DOOR_Z}
        normal={[-1, 0]}
        active={active}
      />
    </group>
  );
}

// ── Shared materials and textures ──────────────────────────────────────────

// The sun the old water shader painted on the pool's floor, now a decal on
// the real floor, seen through the water: a slotted disc, pink to orange.
function makePaintedSunTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 512, 0, 0);
  grad.addColorStop(0, "#d90d4d");
  grad.addColorStop(1, "#ff8029");
  ctx.save();
  ctx.beginPath();
  ctx.arc(256, 256, 250, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = grad;
  // Slots, wider towards the bottom.
  const slots = 10;
  for (let i = 0; i < slots; i++) {
    const y0 = (i / slots) * 512;
    const gap = 6 + (i / slots) * 26;
    ctx.fillRect(0, y0, 512, 512 / slots - gap);
  }
  ctx.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Mirrors the sunset in the damp deck, in patches, by Fresnel. It costs one
// look-up of the sky's own colour, not a second render of the scene.
function mirrored(m: MeshStandardNodeMaterial) {
  const { Fn, cameraPosition, dot, max, normalize, normalWorld, positionWorld, pow, reflect, sin, smoothstep, vec3 } = tsl;
  m.emissiveNode = Fn(() => {
    const view = normalize(positionWorld.sub(cameraPosition));
    const bounce = reflect(view, normalWorld);
    const fresnel = pow(max(dot(view.negate(), normalWorld), 0).oneMinus(), 4);
    const sky = dampReflection(normalize(vec3(bounce.x, max(bounce.y, 0.01), bounce.z)));
    const p = positionWorld.xz;
    const damp = sin(p.x.mul(0.9).add(sin(p.y.mul(0.7)).mul(1.6)))
      .mul(sin(p.y.mul(1.1).add(sin(p.x.mul(0.5)).mul(1.9))));
    return sky.mul(fresnel).mul(smoothstep(-0.5, 0.7, damp).mul(0.4).add(0.12));
  })();
  return m;
}

// Window glass: the dusk over the hills opposite, thin seen straight on and
// thicker at a slant.
function makeMirrorGlass() {
  const { Fn, cameraPosition, dot, max, normalize, normalWorld, positionWorld, pow, reflect } = tsl;
  const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const view = normalize(positionWorld.sub(cameraPosition));
  m.colorNode = Fn(() => windowReflection(reflect(view, normalWorld)))();
  m.opacityNode = pow(max(dot(view.negate(), normalWorld), 0).oneMinus(), 3).mul(0.6).add(0.2);
  return m;
}

function useAssets() {
  const assets = useMemo(() => {
    // The pool's light: the low sun, let in steeper than it is, or the whole
    // basin would sit in the deck's shadow (as in three.js r188's
    // webgpu_demo_hall, where the refracted light is traced the same way).
    const caustics = new PoolCaustics({
      depth: C.WATER_Y + C.POOL_DEPTH,
      sun: new Vector3(SUN_DIR.x, 0.7, SUN_DIR.z),
      intensity: 1.6,
    });
    const paintedSunMap = makePaintedSunTexture();
    const apron = makeApronTexture();
    const deck = makeDeckTexture([1, 1]);
    deck.wrapS = deck.wrapT = RepeatWrapping;
    const stucco = makeStuccoTexture([5, 2.5]);
    const poolTile = makePoolTileTexture([8, 4]);
    const roomWarm = makeRoomTexture("warm");
    const roomTv = makeRoomTexture("tv");
    const relief = makeStuccoRelief();
    const dado = makeDadoTexture();
    const canLabel = makeCanTexture();
    const stripeA = makeTowelTexture("#ff6fa0", "#ffeadf");
    const stripeB = makeTowelTexture("#3fb3ac", "#fdeef0");
    const drinksSign = makeLabelTexture("COLD DRINKS", 1024, 176, "#ff3f97", "#7a35c9", "#fff6ea");
    const soldOut = makeLabelTexture("SOLD OUT", 256, 102, "#fff1e2", "#ffe1d8", "#a5224f");
    const push = makeLabelTexture("PUSH", 256, 64, "#2b2436", "#2b2436", "#e8dff0");
    const display = makeLabelTexture("HAVE A NICE DAY", 512, 180, "#06231f", "#06231f", "#5dffd0");
    const iceSign = makeIceTexture();
    const glowSpot = makeGlowTexture();
    // Its relief fades out with distance, where it would only shimmer.
    const stucco3 = (color: string) => {
      const m = new MeshStandardNodeMaterial({ color, map: relief.map, roughness: 0.92, userData: { worldUv: true } });
      const near = tsl.smoothstep(16, 3, tsl.positionView.length());
      m.normalNode = tsl.bumpMap(tsl.texture(relief.bump), near.mul(2));
      return m;
    };
    const numbers = Array.from({ length: 11 }, (_, i) => makeNumberTexture(i + 1));
    const board = makeMotelBoardTexture();
    const gateBoard = makeGateBoardTexture();
    const neon = makeNeonTexture("VACANCY", "#ff356e", {
      w: 1024,
      h: 256,
      size: 170,
      spacing: 0.14,
    });
    const umbrella = makeUmbrellaTexture();
    const poolRules = makePoolRulesTexture();
    const golden = makeGoldenHourPlaque();
    const officeSign = makeOfficeSignTexture();
    const disturb = makeDisturbTexture();
    const phone = makeSmallSignTexture("PHONE", "DIAL 0 FOR OFFICE");
    const plant = makeSmallSignTexture("POOL PLANT", "STAFF ONLY · TO THE LIDO");
    const clock = makeClockTexture();
    const frond = makeFrondTexture();
    const bark = makeBarkTexture();
    const noDiving = makeCopingMarkTexture("NO DIVING");
    const depth = makeCopingMarkTexture("5 FT");

    const glass = new MeshStandardMaterial({
      color: "#a9f0e4",
      roughness: 0.3,
      metalness: 0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const mats = {
      deck: mirrored(new MeshStandardNodeMaterial({ map: deck, roughness: 0.8 })),
      apron: mirrored(new MeshStandardNodeMaterial({ map: apron, roughness: 0.6 })),
      stucco: new MeshStandardMaterial({ map: stucco, roughness: 0.9 }),
      stuccoFlat: new MeshStandardMaterial({ color: "#e3a3bd", roughness: 0.9 }),
      stuccoPale: new MeshStandardMaterial({ color: "#f3cdd6", roughness: 0.9 }),
      wallLow: stucco3("#e59bbb"),
      wallUp: stucco3("#f4cbd6"),
      dado: new MeshStandardMaterial({ map: dado, roughness: 0.28 }),
      mirrorGlass: makeMirrorGlass(),
      drape: new MeshStandardMaterial({ color: "#c9a3d6", roughness: 0.95, side: DoubleSide }),
      brass: new MeshStandardMaterial({ color: "#e0aa62", roughness: 0.35, metalness: 0.55 }),
      steel: new MeshStandardMaterial({ color: "#cfd3e2", roughness: 0.34, metalness: 0.55 }),
      block: new MeshStandardMaterial({ color: "#f6e0e6", roughness: 0.85 }),
      enamelPink: new MeshStandardMaterial({ color: "#e2407f", roughness: 0.3 }),
      enamelCream: new MeshStandardMaterial({ color: "#f8e9e4", roughness: 0.38 }),
      vinylPink: new MeshStandardMaterial({ color: "#ff7aa8", roughness: 0.5 }),
      vinylTeal: new MeshStandardMaterial({ color: "#4fb9b4", roughness: 0.5 }),
      vinylCream: new MeshStandardMaterial({ color: "#fdeee6", roughness: 0.5 }),
      cans: ["#ff4f7e", "#3cc9c4", "#ffc14d", "#a77bff", "#ff8a4c"].map(
        (color) => new MeshStandardMaterial({ color, map: canLabel, roughness: 0.3, metalness: 0.2, emissive: color, emissiveIntensity: 0.12 }),
      ),
      towelStripeA: new MeshStandardMaterial({ map: stripeA, roughness: 0.95, side: DoubleSide }),
      towelStripeB: new MeshStandardMaterial({ map: stripeB, roughness: 0.95, side: DoubleSide }),
      shelfGlow: new MeshBasicMaterial({ color: new Color(0.95, 0.72, 0.98), toneMapped: false }),
      drinksSign: new MeshBasicMaterial({ map: drinksSign, toneMapped: false, color: new Color(1.3, 1.3, 1.3) }),
      soldOut: new MeshStandardMaterial({ map: soldOut, roughness: 0.8 }),
      push: new MeshStandardMaterial({ map: push, roughness: 0.6 }),
      display: new MeshBasicMaterial({ map: display, toneMapped: false, color: new Color(1.4, 1.4, 1.4) }),
      iceSign: new MeshBasicMaterial({ map: iceSign, toneMapped: false, color: new Color(1.15, 1.15, 1.15) }),
      wallGlow: new MeshBasicMaterial({
        map: glowSpot,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        color: new Color(0.62, 0.3, 0.13),
      }),
      marble: new MeshStandardMaterial({ color: "#f6ecf4", roughness: 0.45 }),
      stuccoDark: new MeshStandardMaterial({ color: "#c07f8d", roughness: 0.9 }),
      cream: new MeshStandardMaterial({ color: "#f2ddc6", roughness: 0.75 }),
      teal: new MeshStandardMaterial({ color: "#1f7f7d", roughness: 0.5 }),
      doorTeal: new MeshStandardMaterial({ color: "#1b6d70", roughness: 0.55 }),
      chrome: new MeshStandardMaterial({ color: "#d3e3e5", metalness: 0.5, roughness: 0.42 }),
      white: new MeshStandardMaterial({ color: "#efe6dc", roughness: 0.65 }),
      dark: new MeshStandardMaterial({ color: "#241a2b", roughness: 0.8 }),
      frame: new MeshStandardMaterial({ color: "#3a2433", roughness: 0.65 }),
      poolTile: (() => {
        const m = new MeshStandardNodeMaterial({ map: poolTile, roughness: 0.42 });
        m.emissiveNode = poolCausticsEmissive(caustics, POOL, { color: "#ffe2c4", strength: 1.2 });
        return m;
      })(),
      glass,
      roomWarm: new MeshBasicMaterial({ map: roomWarm, toneMapped: false, color: new Color(1.3, 1.2, 1.1) }),
      roomTv: new MeshBasicMaterial({ map: roomTv, toneMapped: false, color: new Color(1.1, 1.3, 1.6) }),
      numbers: numbers.map(
        (map) =>
          new MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.45 }),
      ),
      board: new MeshStandardMaterial({
        map: board,
        roughness: 0.55,
        emissive: "#ff9a72",
        emissiveMap: board,
        emissiveIntensity: 0.5,
      }),
      gateBoard: new MeshStandardMaterial({
        map: gateBoard,
        roughness: 0.6,
        emissive: "#ffb082",
        emissiveMap: gateBoard,
        emissiveIntensity: 0.35,
      }),
      neon: new MeshBasicMaterial({
        map: neon,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
        color: new Color(2.2, 2.2, 2.2),
      }),
      neonFlat: new MeshBasicMaterial({ color: new Color(2.2, 0.42, 1.15), toneMapped: false }),
      umbrella: new MeshStandardMaterial({
        map: umbrella,
        roughness: 0.7,
        side: DoubleSide,
      }),
      poolRules: new MeshStandardMaterial({ map: poolRules, roughness: 0.7 }),
      golden: new MeshStandardMaterial({ map: golden, roughness: 0.35, metalness: 0.4 }),
      officeSign: new MeshStandardMaterial({ map: officeSign, roughness: 0.7 }),
      disturb: new MeshStandardMaterial({ map: disturb, roughness: 0.8, side: DoubleSide }),
      phone: new MeshStandardMaterial({ map: phone, roughness: 0.5 }),
      plant: new MeshStandardMaterial({ map: plant, roughness: 0.5 }),
      // The Lido's light, through a porthole and under the door.
      porthole: new MeshBasicMaterial({ color: new Color(0.9, 1.9, 1.85), toneMapped: false }),
      clock: new MeshStandardMaterial({ map: clock, roughness: 0.5 }),
      frond: new MeshStandardMaterial({
        map: frond,
        alphaTest: 0.5,
        side: DoubleSide,
        roughness: 0.4,
        color: "#cfe0b8",
      }),
      bark: new MeshStandardMaterial({ map: bark, roughness: 0.75 }),
      // Painted straight onto the coping: alpha-tested so they sort like the
      // surface under them, and pulled forward in depth so they never fight it.
      noDiving: new MeshStandardMaterial({
        map: noDiving,
        alphaTest: 0.35,
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      depth: new MeshStandardMaterial({
        map: depth,
        alphaTest: 0.35,
        roughness: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      towelPink: new MeshStandardMaterial({ color: "#e8909f", roughness: 0.95 }),
      towelCream: new MeshStandardMaterial({ color: "#f0dfc8", roughness: 0.95 }),
      sand: new MeshStandardMaterial({ color: "#c8a882", roughness: 1 }),
      drinkGlass: new MeshStandardMaterial({
        color: "#cdeee6",
        transparent: true,
        opacity: 0.5,
        roughness: 0.1,
        metalness: 0.1,
      }),
      bulb: new MeshBasicMaterial({ color: new Color(2.4, 1.6, 0.8), toneMapped: false }),
      porch: new MeshBasicMaterial({ color: new Color(1.1, 0.55, 0.24), toneMapped: false }),
      paintedSun: (() => {
        const m = new MeshStandardNodeMaterial({
          map: paintedSunMap,
          transparent: true,
          roughness: 0.4,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        m.emissiveNode = poolCausticsEmissive(caustics, POOL, { color: "#ffe2c4", strength: 1.2 });
        return m;
      })(),
    };

    const all: { dispose: () => void }[] = [
      deck, stucco, poolTile, roomWarm, roomTv, relief.map, relief.bump, dado, canLabel,
      stripeA, stripeB, drinksSign, soldOut, push, display, iceSign, glowSpot,
      ...numbers, board, gateBoard, neon, umbrella, poolRules,
      golden, officeSign, disturb, phone, plant, clock, frond, bark,
      apron, noDiving, depth, paintedSunMap, caustics,
      ...Object.values(mats).flatMap((m) => (Array.isArray(m) ? m : [m])),
    ];
    return { mats, caustics, all };
  }, []);

  useEffect(
    () => () => {
      for (const item of assets.all) item.dispose();
    },
    [assets],
  );

  return assets;
}

export type Assets = ReturnType<typeof useAssets>;

// ── The courtyard floor and its walls ──────────────────────────────────────

// The deck's UVs are scaled by world size so one texture tile is always 4 m.
function deckGeometry(w: number, d: number) {
  const g = new PlaneGeometry(w, d);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) * w) / 4, (uv.getY(i) * d) / 4);
  }
  g.rotateX(-Math.PI / 2);
  return g;
}

function DeckPlane({ w, d, x, z, material }: {
  w: number;
  d: number;
  x: number;
  z: number;
  material: Material;
}) {
  const geo = useMemo(() => deckGeometry(w, d), [w, d]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} position={[x, 0, z]} material={material} receiveShadow />;
}

function Courtyard({ a }: { a: Assets }) {
  const poolWest = C.POOL_X - C.POOL_W / 2;
  const poolEast = C.POOL_X + C.POOL_W / 2;
  const poolSouth = C.POOL_Z + C.POOL_D / 2;
  const poolNorth = C.POOL_Z - C.POOL_D / 2;

  return (
    <group name="courtyard">
      {/* Deck in four pieces around the pool. */}
      <DeckPlane
        w={C.HALF_W * 2}
        d={C.HALF_L - poolSouth}
        x={0}
        z={(poolSouth + C.HALF_L) / 2}
        material={a.mats.deck}
      />
      <DeckPlane
        w={C.HALF_W * 2}
        d={poolNorth + C.HALF_L}
        x={0}
        z={(poolNorth - C.HALF_L) / 2}
        material={a.mats.deck}
      />
      <DeckPlane
        w={poolWest + C.HALF_W}
        d={C.POOL_D}
        x={(poolWest - C.HALF_W) / 2}
        z={C.POOL_Z}
        material={a.mats.deck}
      />
      <DeckPlane
        w={C.HALF_W - poolEast}
        d={C.POOL_D}
        x={(poolEast + C.HALF_W) / 2}
        z={C.POOL_Z}
        material={a.mats.deck}
      />
      <Fence a={a} />

      {/* A border of checkered tile round the pool, a centimetre proud. */}
      {[
        { x: C.POOL_X, z: poolNorth - 0.95, w: C.POOL_W + 3.2, d: 1.2 },
        { x: C.POOL_X, z: poolSouth + 0.95, w: C.POOL_W + 3.2, d: 1.2 },
        { x: poolWest - 0.95, z: C.POOL_Z, w: 1.3, d: C.POOL_D + 0.7 },
        { x: poolEast + 0.95, z: C.POOL_Z, w: 1.3, d: C.POOL_D + 0.7 },
      ].map((p, i) => (
        <Apron key={i} {...p} material={a.mats.apron} />
      ))}

      {/* The pool's edge: a low coping all round. */}
      {[
        { w: C.POOL_W + 0.7, d: 0.35, x: C.POOL_X, z: poolNorth - 0.18 },
        { w: C.POOL_W + 0.7, d: 0.35, x: C.POOL_X, z: poolSouth + 0.18 },
        { w: 0.35, d: C.POOL_D + 0.7, x: poolWest - 0.18, z: C.POOL_Z },
        { w: 0.35, d: C.POOL_D + 0.7, x: poolEast + 0.18, z: C.POOL_Z },
      ].map((b, i) => (
        <mesh key={i} position={[b.x, 0.06, b.z]} material={a.mats.cream} receiveShadow>
          <boxGeometry args={[b.w, 0.12, b.d]} />
        </mesh>
      ))}
    </group>
  );
}

// Tiles line up across the border's four pieces: UVs come from the world.
function Apron({ x, z, w, d, material }: { x: number; z: number; w: number; d: number; material: Material }) {
  const geo = useMemo(() => {
    const g = new PlaneGeometry(w, d).rotateX(-Math.PI / 2);
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + x) / 0.8, (p.getZ(i) + z) / 0.8);
    return g;
  }, [x, z, w, d]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} position={[x, 0.012, z]} material={material} receiveShadow />;
}

function Fence({ a }: { a: Assets }) {
  const H = 1.15;
  return (
    <group name="fence">
      {/* West and south, low enough to see the sunset over. */}
      <mesh position={[-C.HALF_W + 0.15, H / 2, 0]} material={a.mats.stuccoFlat} castShadow>
        <boxGeometry args={[0.3, H, C.HALF_L * 2]} />
      </mesh>
      <mesh position={[0, H / 2, C.HALF_L - 0.15]} material={a.mats.stuccoFlat} castShadow>
        <boxGeometry args={[C.HALF_W * 2, H, 0.3]} />
      </mesh>
      <mesh position={[-C.HALF_W + 0.15, H + 0.03, 0]} material={a.mats.cream}>
        <boxGeometry args={[0.38, 0.07, C.HALF_L * 2]} />
      </mesh>
      <mesh position={[0, H + 0.03, C.HALF_L - 0.15]} material={a.mats.cream}>
        <boxGeometry args={[C.HALF_W * 2, 0.07, 0.38]} />
      </mesh>
      {/* A line of painted tile along the fence, catching the light. */}
      <mesh position={[-C.HALF_W + 0.31, 0.62, 0]} material={a.mats.teal}>
        <boxGeometry args={[0.02, 0.12, C.HALF_L * 2]} />
      </mesh>
      <mesh position={[0, 0.62, C.HALF_L - 0.31]} material={a.mats.teal}>
        <boxGeometry args={[C.HALF_W * 2, 0.12, 0.02]} />
      </mesh>
    </group>
  );
}

// ── The motel building, rooms and office ────────────────────────────────────

// Architecture.tsx builds the facade, 0.2 m thick, with its front face at
// MOTEL_FRONT_Z; anything behind it ends at its back face.
const BEHIND_FACADE_Z = C.MOTEL_FRONT_Z - 0.2;

function Building({ a }: { a: Assets }) {
  return (
    <group name="motel-building">
      {/* The roof, the end walls and the office's side walls all stop at the
          back of the facade (BEHIND_FACADE_Z), not its front: a box reaching
          the front face puts its own face in the same plane as the facade's,
          and the two z-fight while you walk (a dark streak under the parapet,
          a flickering strip down each corner and beside the office window). */}
      <mesh position={[0, 7.05, (C.MOTEL_BACK_Z + BEHIND_FACADE_Z) / 2]} material={a.mats.dark}>
        <boxGeometry args={[C.HALF_W * 2, 0.2, BEHIND_FACADE_Z - C.MOTEL_BACK_Z]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s * (C.HALF_W - 0.15), 3.95, (C.MOTEL_BACK_Z + BEHIND_FACADE_Z) / 2]}
          material={a.mats.stuccoDark}
          castShadow
          receiveShadow>
          <boxGeometry args={[0.3, 7.9, BEHIND_FACADE_Z - C.MOTEL_BACK_Z]} />
        </mesh>
      ))}
      <mesh position={[0, 3.95, -19.9]} material={a.mats.stuccoDark} receiveShadow>
        <boxGeometry args={[C.HALF_W * 2, 7.9, 0.2]} />
      </mesh>

      <Office a={a} />
    </group>
  );
}

function Fitted({
  model,
  position,
  rotation = [0, 0, 0],
  material,
}: {
  model: FittedModel;
  // Replaces the model's own.
  material?: Material;
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const object = useMemo(() => {
    const o = model.clone();
    o.traverse((m) => {
      if (!(m instanceof Mesh)) return;
      if (material) m.material = material;
      m.castShadow = true;
    });
    return o;
  }, [model, material]);
  return (
    <group position={position} rotation={rotation}>
      <primitive object={object} position={model.offset} scale={model.scale} />
    </group>
  );
}

function Office({ a }: { a: Assets }) {
  const helios = useFittedModel(MODEL.helios, 0.8);
  return (
    <group name="office">
      <mesh position={[-16.9, 2.97, C.MOTEL_FRONT_Z + 0.04]} material={a.mats.officeSign}>
        <planeGeometry args={[1.7, 0.44]} />
      </mesh>
      {/* Beside the office door, clear of the downpipe and the pilaster. */}
      <mesh position={[-13.42, 1.55, C.MOTEL_FRONT_Z + 0.012]} material={a.mats.golden}>
        <planeGeometry args={[0.62, 0.31]} />
      </mesh>

      {/* The room behind the glass. */}
      <mesh position={[-17.5, 0.01, -15.45]} rotation={[-Math.PI / 2, 0, 0]} material={a.mats.deck}>
        <planeGeometry args={[7, 2.9]} />
      </mesh>
      <mesh position={[-17.5, 2.9, -15.45]} rotation={[Math.PI / 2, 0, 0]} material={a.mats.cream}>
        <planeGeometry args={[7, 2.9]} />
      </mesh>
      <mesh position={[-17.5, 1.45, C.OFFICE_BACK_Z]} material={a.mats.stuccoDark}>
        <boxGeometry args={[7.2, 2.9, 0.12]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[s === -1 ? -20.9 : -14.1, 1.45, (C.OFFICE_BACK_Z + BEHIND_FACADE_Z) / 2]}
          material={a.mats.stuccoDark}>
          <boxGeometry args={[0.12, 2.9, BEHIND_FACADE_Z - C.OFFICE_BACK_Z]} />
        </mesh>
      ))}

      {/* Counter, key rack, clock, guest book, bell, phone, lamp. */}
      <mesh position={[-17.4, 0.52, -15.5]} material={a.mats.teal}>
        <boxGeometry args={[3.7, 1.04, 0.24]} />
      </mesh>
      <mesh position={[-17.4, 1.08, -15.55]} material={a.mats.cream}>
        <boxGeometry args={[4, 0.08, 0.8]} />
      </mesh>
      <mesh position={[-17.9, 2.05, -16.78]} material={a.mats.frame}>
        <boxGeometry args={[2.4, 1.2, 0.06]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => (
        <group key={i} position={[-18.75 + (i % 6) * 0.34, 1.75 - Math.floor(i / 6) * 0.42, -16.71]}>
          <mesh material={a.mats.chrome}>
            <boxGeometry args={[0.05, 0.16, 0.02]} />
          </mesh>
          <mesh position={[0, -0.11, 0]} material={a.mats.golden}>
            <boxGeometry args={[0.075, 0.09, 0.012]} />
          </mesh>
        </group>
      ))}
      <mesh position={[-16.2, 2.1, -16.7]} material={a.mats.clock}>
        <circleGeometry args={[0.32, 32]} />
      </mesh>
      <mesh position={[-16.6, 1.14, -15.5]} rotation={[0, 0.2, 0]} material={a.mats.cream}>
        <boxGeometry args={[0.38, 0.035, 0.3]} />
      </mesh>
      <mesh position={[-15.9, 1.16, -15.55]} material={a.mats.chrome}>
        <sphereGeometry args={[0.055, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh position={[-19.2, 1.12, -15.6]} material={a.mats.dark}>
        <cylinderGeometry args={[0.06, 0.08, 0.08, 12]} />
      </mesh>
      <mesh position={[-19.2, 1.34, -15.6]} material={a.mats.chrome}>
        <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
      </mesh>
      <mesh position={[-19.2, 1.62, -15.6]} material={a.mats.cream}>
        <coneGeometry args={[0.2, 0.22, 16, 1, true]} />
      </mesh>
      <mesh position={[-19.2, 1.6, -15.6]} material={a.mats.bulb}>
        <sphereGeometry args={[0.045, 10, 8]} />
      </mesh>
      <pointLight
        position={[-19.2, 1.58, -15.45]}
        color="#ffc07a"
        intensity={4.2}
        distance={7}
        decay={1.8}
      />
      <mesh position={[-16.3, 1.14, -15.5]} material={a.mats.dark}>
        <boxGeometry args={[0.26, 0.08, 0.2]} />
      </mesh>
      <mesh position={[-16.3, 1.19, -15.5]} rotation={[0, 0, Math.PI / 2]} material={a.mats.dark}>
        <cylinderGeometry args={[0.035, 0.035, 0.26, 10]} />
      </mesh>
      <Fitted model={helios} position={[-17.75, 1.12, -15.6]} rotation={[0, 0.35, 0]} />
    </group>
  );
}

// ── The pool ───────────────────────────────────────────────────────────────

// The water, after three.js r188's webgpu_demo_hall: a mirror at the
// surface (the sunset, the motel, the palms in it), Fresnel-mixed with the
// pool seen through it, refracted and bluer with depth.
function Water({ a }: { a: Assets }) {
  const normals = useLoader(TextureLoader, "/textures/waternormals.jpg");
  const water = useMemo(() => {
    const reflection = tsl.reflector({ resolutionScale: 0.6 });
    reflection.target.rotateX(-Math.PI / 2);
    reflection.target.position.set(C.POOL_X, C.WATER_Y, C.POOL_Z);
    hideWaterFrom(reflection);
    const { material } = poolWaterMaterial({
      normals,
      reflection,
      scatter: "#3fb7b0",
      absorb: [0.4, 0.09, 0.08],
    });
    return { reflection, material };
  }, [normals]);
  useDisposable(water, () => {
    water.material.dispose();
    water.reflection.dispose();
  });

  return (
    <>
      <primitive object={water.reflection.target} />
      <mesh
        position={[C.POOL_X, C.WATER_Y, C.POOL_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={water.material}
        layers={waterLayers}>
        <planeGeometry args={[C.POOL_W - 0.02, C.POOL_D - 0.02]} />
      </mesh>
      {/* The sun painted on the bottom. */}
      <mesh
        position={[C.POOL_X, -C.POOL_DEPTH + 0.005, C.POOL_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={a.mats.paintedSun}>
        <planeGeometry args={[6, 6]} />
      </mesh>
    </>
  );
}

function Pool({ a }: { a: Assets }) {
  const pos = C.POOL_Z;
  const halfW = C.POOL_W / 2;
  const halfD = C.POOL_D / 2;
  return (
    <group name="pool">
      {/* Tiled basin: a floor and four inner walls, so the water is visible. */}
      <mesh
        position={[C.POOL_X, -C.POOL_DEPTH, C.POOL_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={a.mats.poolTile}>
        <planeGeometry args={[C.POOL_W, C.POOL_D]} />
      </mesh>
      {[
        { x: C.POOL_X, z: C.POOL_Z - halfD + 0.01, yaw: 0, w: C.POOL_W },
        { x: C.POOL_X, z: C.POOL_Z + halfD - 0.01, yaw: Math.PI, w: C.POOL_W },
        { x: C.POOL_X - halfW + 0.01, z: C.POOL_Z, yaw: Math.PI / 2, w: C.POOL_D },
        { x: C.POOL_X + halfW - 0.01, z: C.POOL_Z, yaw: -Math.PI / 2, w: C.POOL_D },
      ].map((wall, i) => (
        <mesh
          key={i}
          position={[wall.x, -C.POOL_DEPTH / 2, wall.z]}
          rotation={[0, wall.yaw, 0]}
          material={a.mats.poolTile}>
          <planeGeometry args={[wall.w, C.POOL_DEPTH]} />
        </mesh>
      ))}
      {/* A pale band at the waterline. */}
      {[
        { x: C.POOL_X, z: C.POOL_Z - halfD + 0.01, w: C.POOL_W, d: 0.04 },
        { x: C.POOL_X, z: C.POOL_Z + halfD - 0.01, w: C.POOL_W, d: 0.04 },
        { x: C.POOL_X - halfW + 0.01, z: C.POOL_Z, w: 0.04, d: C.POOL_D },
        { x: C.POOL_X + halfW - 0.01, z: C.POOL_Z, w: 0.04, d: C.POOL_D },
      ].map((b, i) => (
        <mesh key={i} position={[b.x, C.WATER_Y + 0.04, b.z]} material={a.mats.cream}>
          <boxGeometry args={[b.w, 0.1, b.d]} />
        </mesh>
      ))}
      <Water a={a} />
      {/* The diving board, still promising a depth the pool does not have. */}
      <group name="diving-board" position={[C.POOL_X, 0, C.POOL_Z - halfD - 0.6]}>
        <mesh position={[0, 0.2, 0]} material={a.mats.cream} castShadow receiveShadow>
          <boxGeometry args={[1.0, 0.4, 1.15]} />
        </mesh>
        <mesh position={[0, 0.44, 0]} material={a.mats.teal}>
          <boxGeometry args={[1.04, 0.08, 1.19]} />
        </mesh>
        <mesh position={[0, 0.62, 0.9]} rotation={[0.03, 0, 0]} material={a.mats.cream} castShadow>
          <boxGeometry args={[0.6, 0.08, 2.6]} />
        </mesh>
        <mesh position={[0, 0.64, 2.16]} material={a.mats.teal}>
          <boxGeometry args={[0.62, 0.1, 0.12]} />
        </mesh>
        <mesh position={[0, 0.68, -0.1]} rotation={[0, 0, Math.PI / 2]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.03, 0.03, 0.62, 8]} />
        </mesh>
      </group>

      {/* A chrome ladder at the east end. */}
      {[-0.28, 0.28].map((dz) => (
        <mesh key={dz} position={[C.POOL_X + halfW - 0.25, 0.28, C.POOL_Z + dz]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.035, 0.035, 1.4, 10]} />
        </mesh>
      ))}
      {[0.12, 0.5, 0.88].map((y) => (
        <mesh key={y} position={[C.POOL_X + halfW - 0.25, y, C.POOL_Z]} rotation={[Math.PI / 2, 0, 0]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.03, 0.03, 0.6, 8]} />
        </mesh>
      ))}
      {/* A ring left floating. */}
      <FloatingRing />
      {/* Depth marks, painted on the south coping: the same depth at both
          ends, and a warning nobody at the diving board can see. */}
      {[
        { x: C.POOL_X - halfW + 1.2, m: a.mats.depth, w: 0.5 },
        { x: C.POOL_X, m: a.mats.noDiving, w: 1.0 },
        { x: C.POOL_X + halfW - 1.2, m: a.mats.depth, w: 0.5 },
      ].map((p, i) => (
        <mesh key={i} position={[p.x, 0.121, pos + halfD + 0.18]} rotation={[-Math.PI / 2, 0, 0]} material={p.m}>
          <planeGeometry args={[p.w, 0.25]} />
        </mesh>
      ))}
    </group>
  );
}

function FloatingRing() {
  const ref = useRef<Group>(null);
  useWorldFrame((state) => {
    if (FREEZE) return;
    const t = state.clock.getElapsedTime();
    if (!ref.current) return;
    ref.current.position.y = C.WATER_Y + 0.06 + Math.sin(t * 0.8) * 0.025;
    ref.current.rotation.y = t * 0.08;
    ref.current.rotation.z = Math.sin(t * 0.55) * 0.04;
  });
  return (
    <group ref={ref} position={[C.POOL_X + 2.8, C.WATER_Y + 0.06, C.POOL_Z + 1.4]}>
      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
        <torusGeometry args={[0.52, 0.16, 12, 28]} />
        <meshStandardMaterial color="#ff7d9a" roughness={0.55} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.36, 0.05, 8, 20]} />
        <meshStandardMaterial color="#ffe2c4" roughness={0.6} />
      </mesh>
    </group>
  );
}

// ── The sign, the gate and the courtyard fittings ──────────────────────────

function NeonSign({ a }: { a: Assets }) {
  const neonRef = useRef<MeshBasicMaterial | null>(null);
  const light = useRef<PointLight | null>(null);
  useWorldFrame((state) => {
    if (FREEZE) return;
    const t = state.clock.getElapsedTime();
    // A tired tube: mostly steady, with an occasional stutter.
    const stutter = Math.sin(t * 27.3) > 0.995 ? 0.55 : 1;
    const flicker = (0.96 + 0.04 * Math.sin(t * 2.3)) * stutter;
    if (neonRef.current) neonRef.current.color.setScalar(1.9 * flicker);
    if (light.current) light.current.intensity = 9 * flicker;
  });

  return (
    <group name="neon-sign" position={[C.SIGN_X, 0, C.SIGN_Z]}>
      <mesh position={[0, C.SIGN_POLE_H / 2, C.SIGN_POLE_DZ]} material={a.mats.chrome} castShadow>
        <cylinderGeometry args={[0.12, 0.17, C.SIGN_POLE_H, 10]} />
      </mesh>
      <mesh position={[0, 2.2, C.SIGN_POLE_DZ]} material={a.mats.dark}>
        <boxGeometry args={[0.5, 0.35, 0.35]} />
      </mesh>
      {/* The board, facing the courtyard (and a dark back). */}
      <mesh position={[0, 8.0, 0.06]} material={a.mats.board} castShadow>
        <planeGeometry args={[6.4, 3.2]} />
      </mesh>
      <mesh position={[0, 8.0, -0.06]} material={a.mats.dark}>
        <boxGeometry args={[6.6, 3.35, 0.12]} />
      </mesh>
      {/* Neon border, because a sign this size deserves one. */}
      {[
        [0, 9.66, 6.4, 0.06],
        [0, 6.34, 6.4, 0.06],
        [-3.17, 8.0, 0.06, 3.38],
        [3.17, 8.0, 0.06, 3.38],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.1]} material={a.mats.neonFlat}>
          <boxGeometry args={[w, h, 0.04]} />
        </mesh>
      ))}
      <mesh position={[0, 5.86, 0.09]} material={a.mats.neon} ref={(m) => { neonRef.current = m ? (m.material as MeshBasicMaterial) : null; }}>
        <planeGeometry args={[4.2, 1.0]} />
      </mesh>
      <pointLight
        ref={light}
        position={[0, 7.2, 1.2]}
        color="#ff3d7f"
        intensity={9}
        distance={24}
        decay={1.8}
      />
      {/* A light from the board itself, so the pole reads at night. */}
      <pointLight position={[0, 8.2, 1.4]} color="#ffb07a" intensity={3.5} distance={13} decay={2} />
    </group>
  );
}

function Gate({ a }: { a: Assets }) {
  const { scene } = useGLTF(MODEL.door);
  const door = useMemo(() => scene.clone(true), [scene]);
  const { spill, gap } = useMemo(() => {
    const g = document.createElement("canvas");
    g.width = 128;
    g.height = 64;
    const ctx = g.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.4)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);
    ctx.globalCompositeOperation = "destination-in";
    const side = ctx.createLinearGradient(0, 0, 128, 0);
    side.addColorStop(0, "rgba(0,0,0,0)");
    side.addColorStop(0.22, "rgba(0,0,0,1)");
    side.addColorStop(0.78, "rgba(0,0,0,1)");
    side.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 128, 64);
    const map = new CanvasTexture(g);
    map.colorSpace = SRGBColorSpace;
    return {
      spill: new MeshBasicMaterial({
        map,
        color: new Color(1.5, 1.05, 0.8),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      gap: new MeshBasicMaterial({ color: new Color(2.2, 1.55, 1.05), toneMapped: false }),
    };
  }, []);
  useEffect(
    () => () => {
      spill.map?.dispose();
      spill.dispose();
      gap.dispose();
    },
    [spill, gap],
  );

  const wallX = C.HALF_W - 0.15;
  const northLen = C.MOTEL_DOOR_Z - C.GATE_WIDTH / 2 + 0.05 - -C.HALF_L;
  const southLen = C.HALF_L - (C.MOTEL_DOOR_Z + C.GATE_WIDTH / 2 - 0.05);

  return (
    <group name="gate">
      {/* The east wall, low, with the gate opening between the pylons. */}
      <mesh position={[wallX, 0.575, -C.HALF_L + northLen / 2]} material={a.mats.stucco} castShadow receiveShadow>
        <boxGeometry args={[0.3, 1.15, northLen]} />
      </mesh>
      <mesh position={[wallX, 0.575, C.HALF_L - southLen / 2]} material={a.mats.stucco} castShadow receiveShadow>
        <boxGeometry args={[0.3, 1.15, southLen]} />
      </mesh>
      {[
        { z: -C.HALF_L + northLen / 2, d: northLen },
        { z: C.HALF_L - southLen / 2, d: southLen },
      ].map((s, i) => (
        <mesh key={i} position={[wallX, 1.18, s.z]} material={a.mats.cream}>
          <boxGeometry args={[0.4, 0.07, s.d]} />
        </mesh>
      ))}
      {/* The door itself, warm light under it. */}
      <group position={[C.MOTEL_DOOR_X, 0, C.MOTEL_DOOR_Z]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Explicit, so the clone never inherits a transform from the cached
            original. */}
        <primitive object={door} position={[0, 0, 0]} rotation={[0, 0, 0]} scale={1} />
        <mesh position={[0, 0.012, 0.32]} material={gap}>
          <planeGeometry args={[1.7, 0.03]} />
        </mesh>
        <mesh position={[0, 0.006, 0.95]} rotation={[-Math.PI / 2, 0, 0]} material={spill}>
          <planeGeometry args={[2.3, 1.4]} />
        </mesh>
        <pointLight position={[0, 0.18, 0.8]} color="#ffb27a" intensity={2.6} distance={4.5} decay={2} />
      </group>
    </group>
  );
}

// ── Palm trees, loungers and the poolside table ─────────────────────────────

function frondGeometry() {
  const g = new PlaneGeometry(1.15, 3.6, 4, 12);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const w = pos.getX(i);
    const l = pos.getY(i) + 1.8;
    const y = 0.78 * l - 0.22 * l * l + 0.24 * (w / 0.58) ** 2 * (l / 3.6);
    pos.setXYZ(i, l, y, w);
  }
  g.computeVertexNormals();
  return g;
}

function Palm({ x, z, height, seed, a, frond }: {
  x: number;
  z: number;
  height: number;
  seed: number;
  a: Assets;
  frond: BufferGeometry;
}) {
  const crown = useRef<Group>(null);
  const { trunk, top } = useMemo(() => {
    const lean = new Vector3(Math.sin(seed) * 0.55, 0, Math.cos(seed * 1.3) * 0.55);
    const curve = new CatmullRomCurve3([
      new Vector3(0, 0.1, 0),
      new Vector3(lean.x * 0.2, height * 0.45, lean.z * 0.2),
      new Vector3(lean.x * 0.6, height * 0.8, lean.z * 0.6),
      new Vector3(lean.x, height, lean.z),
    ]);
    return { trunk: new TubeGeometry(curve, 14, 0.17, 8, false), top: curve.getPoint(1) };
  }, [height, seed]);
  useEffect(() => () => trunk.dispose(), [trunk]);
  useWorldFrame((state) => {
    if (FREEZE || !crown.current) return;
    const t = state.clock.getElapsedTime();
    crown.current.rotation.z = Math.sin(t * 0.7 + seed) * 0.012;
    crown.current.rotation.x = Math.cos(t * 0.55 + seed) * 0.01;
  });

  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.04, 0]} material={a.mats.dark} receiveShadow>
        <cylinderGeometry args={[0.52, 0.58, 0.1, 14]} />
      </mesh>
      <mesh position={[0, 0.09, 0]} material={a.mats.sand} receiveShadow>
        <cylinderGeometry args={[0.46, 0.5, 0.06, 14]} />
      </mesh>
      <mesh geometry={trunk} material={a.mats.bark} castShadow />
      <group ref={crown} position={top}>
        {Array.from({ length: 9 }, (_, k) => (
          <mesh
            key={k}
            geometry={frond}
            material={a.mats.frond}
            rotation={[
              Math.sin(k * 2.7) * 0.2,
              seed + (k / 9) * Math.PI * 2,
              Math.sin(k * 1.7) * 0.24 - 0.04,
            ]}
            castShadow
          />
        ))}
      </group>
      <mesh position={[top.x, top.y, top.z]} material={a.mats.dark}>
        <sphereGeometry args={[0.2, 10, 8]} />
      </mesh>
    </group>
  );
}

function Palms({ a }: { a: Assets }) {
  const frond = useMemo(() => frondGeometry(), []);
  useEffect(() => () => frond.dispose(), [frond]);
  return (
    <group name="palms">
      {C.PALMS.map(([x, z, height], i) => (
        <Palm key={i} x={x} z={z} height={height} seed={i * 1.7 + 0.4} a={a} frond={frond} />
      ))}
      <pointLight position={[14, 1.2, 13]} color="#ffb27a" intensity={2} distance={7} decay={2} />
    </group>
  );
}

function Parasols({ a }: { a: Assets }) {
  return (
    <group name="parasols">
      {/* Two parasols, furled a little. */}
      {C.UMBRELLAS.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.35, 0]} material={a.mats.chrome}>
            <cylinderGeometry args={[0.035, 0.04, 2.7, 8]} />
          </mesh>
          <mesh position={[0, 2.65, 0]} material={a.mats.umbrella} castShadow>
            <coneGeometry args={[1.85, 0.5, 12, 1, true]} />
          </mesh>
          <mesh position={[0, 2.93, 0]} material={a.mats.chrome}>
            <sphereGeometry args={[0.05, 8, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function cleanClone(source: Group) {
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  return clone;
}

function PoolsideTable({ a }: { a: Assets }) {
  const { scene: tableScene } = useGLTF("/models/furniture/table.glb");
  const { scene: chairScene } = useGLTF("/models/furniture/chair.glb");
  const table = useMemo(() => cleanClone(tableScene), [tableScene]);
  const chairA = useMemo(() => cleanClone(chairScene), [chairScene]);
  const chairB = useMemo(() => cleanClone(chairScene), [chairScene]);
  const { scene: boomboxScene } = useGLTF("/models/furniture/boombox.glb");
  const boombox = useMemo(() => cleanClone(boomboxScene), [boomboxScene]);
  const tableRef = useRef<Group>(null);
  const [top, setTop] = useState(0.75);

  useEffect(() => {
    if (!tableRef.current) return;
    const box = new Box3().setFromObject(tableRef.current);
    if (!box.isEmpty()) setTop(box.max.y);
  }, []);

  return (
    <>
    {[chairA, chairB].map((chair, i) => {
      const { at, yaw } = C.TABLE_CHAIRS[i];
      return <primitive key={i} object={chair} position={[at[0], 0, at[1]]} rotation={[0, yaw, 0]} />;
    })}
    <group position={[C.TABLE[0], 0, C.TABLE[1]]} rotation={[0, C.TABLE_YAW, 0]}>
      <primitive ref={tableRef} object={table} />
      <primitive object={boombox} position={[0.3, top, -0.1]} rotation={[0, 0.7, 0]} />
      {/* Two glasses, left from the afternoon. */}
      {[
        { p: [-0.55, 0.2] as const, h: 0.14 },
        { p: [0.62, 0.42] as const, h: 0.16 },
      ].map((g, i) => (
        <mesh key={i} position={[g.p[0], top + g.h / 2, g.p[1]]} material={a.mats.drinkGlass}>
          <cylinderGeometry args={[0.045, 0.038, g.h, 10, 1, true]} />
        </mesh>
      ))}
      {/* An ashtray with one cigarette in it. */}
      <mesh position={[0.05, top + 0.02, 0.66]} material={a.mats.cream}>
        <cylinderGeometry args={[0.1, 0.085, 0.035, 14]} />
      </mesh>
      <mesh position={[0.05, top + 0.045, 0.66]} rotation={[0, 0.6, Math.PI / 2]} material={a.mats.white}>
        <cylinderGeometry args={[0.012, 0.012, 0.13, 6]} />
      </mesh>
    </group>
    </>
  );
}

// ── Vending, ice, phone, cart, signs, ashtray ───────────────────────────────

function Fittings({ a }: { a: Assets }) {
  return (
    <group name="fittings">
      {/* Pool rules on a post. */}
      <group position={[C.POOL_SIGN[0], 0, C.POOL_SIGN[1]]}>
        <mesh position={[0, 0.72, -0.09]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.035, 0.035, 1.44, 8]} />
        </mesh>
        <mesh position={[0, 1.32, 0.03]} material={a.mats.poolRules} castShadow>
          <planeGeometry args={[0.86, 0.64]} />
        </mesh>
        <mesh position={[0, 1.32, 0.0]} material={a.mats.dark}>
          <boxGeometry args={[0.94, 0.72, 0.03]} />
        </mesh>
      </group>

      {/* An ashtray on a stand, still holding the afternoon. */}
      <group position={[C.ASHTRAY[0], 0, C.ASHTRAY[1]]}>
        <mesh position={[0, 0.34, 0]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.04, 0.06, 0.68, 8]} />
        </mesh>
        <mesh position={[0, 0.7, 0]} material={a.mats.chrome}>
          <cylinderGeometry args={[0.3, 0.26, 0.12, 14]} />
        </mesh>
        <mesh position={[0, 0.755, 0]} material={a.mats.sand}>
          <cylinderGeometry args={[0.27, 0.27, 0.02, 14]} />
        </mesh>
        {[0, 1.9, 3.6].map((ang, i) => (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.13, 0.775, Math.sin(ang) * 0.13]}
            rotation={[0, ang, Math.PI / 2]}
            material={a.mats.cream}>
            <cylinderGeometry args={[0.014, 0.014, 0.14, 6]} />
          </mesh>
        ))}
      </group>

    </group>
  );
}

function Venus({ a }: { a: Assets }) {
  const venus = useFittedModel(MODEL.venus, 2.05);
  return (
    <group position={[C.VENUS[0], 0, C.VENUS[1]]}>
      <mesh position={[0, C.VENUS_PLINTH_H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.35, C.VENUS_PLINTH_H, 1.35]} />
        <meshStandardMaterial color="#d8c3b8" roughness={0.8} />
      </mesh>
      <Fitted model={venus} position={[0, C.VENUS_PLINTH_H, 0]} rotation={[0, 0.9, 0]} material={a.mats.marble} />
    </group>
  );
}

// ── Preloads ───────────────────────────────────────────────────────────────

useGLTF.preload(MODEL.door);
useGLTF.preload(MODEL.helios);
useGLTF.preload(MODEL.venus);
useGLTF.preload("/models/furniture/table.glb");
useGLTF.preload("/models/furniture/chair.glb");
useGLTF.preload("/models/furniture/boombox.glb");

// ── The pool plant ──────────────────────────────────────────────────────────

// A stucco hut against the south wall, where the pool's pumps would be. The
// door is the island's; the light under it, and in the porthole, is the
// Lido's, bright and aqua.
function PoolPlant({ a }: { a: Assets }) {
  const door = useFittedModel(MODEL.door, 4);
  const object = useMemo(() => door.clone(), [door]);
  const w = C.PLANT_X1 - C.PLANT_X0;
  const d = C.PLANT_Z1 - C.PLANT_Z0;
  const cx = (C.PLANT_X0 + C.PLANT_X1) / 2;
  const cz = (C.PLANT_Z0 + C.PLANT_Z1) / 2;
  const spill = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const ctx = c.getContext("2d")!;
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.3, "rgba(255,255,255,0.3)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 64);
    ctx.globalCompositeOperation = "destination-in";
    const side = ctx.createLinearGradient(0, 0, 128, 0);
    side.addColorStop(0, "rgba(0,0,0,0)");
    side.addColorStop(0.2, "rgba(0,0,0,1)");
    side.addColorStop(0.8, "rgba(0,0,0,1)");
    side.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = side;
    ctx.fillRect(0, 0, 128, 64);
    return new MeshBasicMaterial({
      map: new CanvasTexture(c),
      color: new Color(0.6, 1.5, 1.45),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
  }, []);
  useEffect(
    () => () => {
      spill.map?.dispose();
      spill.dispose();
    },
    [spill],
  );
  return (
    <group name="pool-plant">
      {/* It casts no shadow: with the sun this low, it would draw a hard line
          across the gate, on the far side of the court. */}
      <mesh position={[cx, C.PLANT_H / 2, cz]} material={a.mats.stuccoFlat} receiveShadow>
        <boxGeometry args={[w, C.PLANT_H, d]} />
      </mesh>
      <mesh position={[cx, C.PLANT_H + 0.05, cz]} material={a.mats.cream}>
        <boxGeometry args={[w + 0.24, 0.1, d + 0.24]} />
      </mesh>
      {/* A teal tile band, and the door. */}
      <mesh position={[cx, 4.55, C.PLANT_Z0 - 0.01]} material={a.mats.teal}>
        <boxGeometry args={[w, 0.18, 0.02]} />
      </mesh>
      <group position={[C.PLANT_DOOR_X, 0, C.PLANT_DOOR_Z]} rotation={[0, Math.PI, 0]}>
        <primitive object={object} position={door.offset} scale={door.scale} />
      </group>
      <mesh position={[C.PLANT_DOOR_X, 0.012, C.PLANT_DOOR_Z - 0.29]} rotation={[0, Math.PI, 0]} material={a.mats.porthole}>
        <planeGeometry args={[1.6, 0.024]} />
      </mesh>
      <mesh position={[C.PLANT_DOOR_X, 0.006, C.PLANT_DOOR_Z - 0.95]} rotation={[-Math.PI / 2, 0, Math.PI]} material={spill}>
        <planeGeometry args={[2.2, 1.3]} />
      </mesh>
      {/* The plaque beside the door, and a porthole, glowing. */}
      <mesh position={[C.PLANT_DOOR_X + 1.5, 1.75, C.PLANT_Z0 - 0.012]} rotation={[0, Math.PI, 0]} material={a.mats.plant}>
        <planeGeometry args={[0.8, 0.4]} />
      </mesh>
      <mesh position={[C.PLANT_X0 + 1.1, 2.6, C.PLANT_Z0 - 0.02]} material={a.mats.chrome}>
        <torusGeometry args={[0.42, 0.06, 12, 32]} />
      </mesh>
      <mesh position={[C.PLANT_X0 + 1.1, 2.6, C.PLANT_Z0 - 0.01]} rotation={[0, Math.PI, 0]} material={a.mats.porthole}>
        <circleGeometry args={[0.4, 32]} />
      </mesh>
      {/* A pipe out of the wall and into the ground, toward the pool. */}
      <mesh position={[C.PLANT_X1 - 0.3, 1.1, C.PLANT_Z0 - 0.16]} material={a.mats.teal}>
        <cylinderGeometry args={[0.09, 0.09, 2.2, 14]} />
      </mesh>
      <mesh position={[C.PLANT_X1 - 0.3, 2.2, C.PLANT_Z0 - 0.08]} rotation={[Math.PI / 2, 0, 0]} material={a.mats.teal}>
        <cylinderGeometry args={[0.09, 0.09, 0.16, 14]} />
      </mesh>
      <pointLight position={[C.PLANT_DOOR_X, 0.3, C.PLANT_DOOR_Z - 0.8]} color="#8ff6ee" intensity={1.6} distance={3.5} decay={2} />
    </group>
  );
}
