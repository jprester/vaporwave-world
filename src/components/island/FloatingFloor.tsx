import { useEffect, useMemo } from "react";
import { useLoader, useThree } from "@react-three/fiber";
import { BoxGeometry, TextureLoader, Vector2, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MeshPhysicalNodeMaterial, type Renderer } from "three/webgpu";
import { useWorldFrame } from "../WorldActive";
import { tsl } from "../tsl";
import {
  PoolCaustics,
  hideWaterFrom,
  poolCausticsEmissive,
  poolWaterMaterial,
  waterLayers,
  waterSlope,
  type PoolBounds,
} from "../water/poolWater";
import { useDisposable } from "../useDisposable";
import {
  configureRepeatingTexture,
  darkGrout,
  disposeTiledMaterial,
  tileMask,
  TILE_TEXTURE_PATHS,
} from "../materials";
import {
  FLOOR_DEPTH,
  FLOOR_HEIGHT,
  FLOOR_TEXTURE_WORLD_SIZE,
  FLOOR_WIDTH,
  FRAME_THICKNESS,
  POOL_CENTER_X,
  POOL_CENTER_Z,
  POOL_DEPTH,
  POOL_RECESS,
  POOL_WATER_DROP,
  POOL_WIDTH,
} from "./constants";

export default function FloatingFloor({ sunDirection }: { sunDirection: Vector3 }) {
  const [colorMap, normalMap, roughnessMap] = useLoader(
    TextureLoader,
    TILE_TEXTURE_PATHS,
  );
  const waterNormals = useLoader(TextureLoader, "/textures/waternormals.jpg");

  const gl = useThree((st) => st.gl) as unknown as Renderer;

  // The pool, after three.js r188's webgpu_demo_hall: caustics computed from
  // the same waves that move the surface, light the basin; the surface
  // mirrors the sky and shows the tiles through it, bluer with depth.
  const poolBounds: PoolBounds = useMemo(
    () => ({
      waterY: FLOOR_HEIGHT - POOL_WATER_DROP,
      floorY: FLOOR_HEIGHT - POOL_RECESS,
      minX: POOL_CENTER_X - POOL_WIDTH / 2,
      maxX: POOL_CENTER_X + POOL_WIDTH / 2,
      minZ: POOL_CENTER_Z - POOL_DEPTH / 2,
      maxZ: POOL_CENTER_Z + POOL_DEPTH / 2,
    }),
    [],
  );
  const caustics = useMemo(
    () =>
      new PoolCaustics({
        depth: POOL_RECESS - POOL_WATER_DROP,
        // A low sun: let the light come in steeper than it does, or the
        // pool would sit wholly in the deck's shadow (the demo does the same).
        sun: new Vector3(sunDirection.x, Math.max(sunDirection.y, 0.55), sunDirection.z),
        intensity: 1.5,
      }),
    [sunDirection],
  );
  useDisposable(caustics, () => caustics.dispose());
  useWorldFrame(() => caustics.update(gl));

  // One mirror for the wet deck and the pool. It lies at the deck's height,
  // where the columns and the pedestal stand; the water, 45 cm lower and
  // rippled, gets away with it.
  const mirror = useMemo(() => {
    const reflection = tsl.reflector({ resolutionScale: 0.6, bounces: false });
    reflection.target.rotateX(-Math.PI / 2);
    reflection.target.position.set(POOL_CENTER_X, FLOOR_HEIGHT, POOL_CENTER_Z);
    hideWaterFrom(reflection);
    return reflection;
  }, []);
  useDisposable(mirror, () => mirror.dispose());

  const poolWater = useMemo(
    () =>
      poolWaterMaterial({
        normals: waterNormals,
        reflection: mirror.sample(mirror.uvNode),
        scatter: "#8c86b4",
        absorb: [0.2, 0.12, 0.06],
        mirror: 0.38,
        distort: 4.5,
      }).material,
    [waterNormals, mirror],
  );
  useDisposable(poolWater, () => {
    poolWater.dispose();
  });

  const makeTiledMaterial = (
    width: number,
    height: number,
    worldSize = FLOOR_TEXTURE_WORLD_SIZE,
    offsetX = 0,
    offsetY = 0,
    repeatXSign = 1,
    underwater = false,
  ) => {
    const repeatX = (width / worldSize) * repeatXSign;
    const repeatY = height / worldSize;
    const m = new MeshPhysicalNodeMaterial({
      map: configureRepeatingTexture(
        colorMap.clone(),
        repeatX,
        repeatY,
        true,
        offsetX,
        offsetY,
      ),
      normalMap: configureRepeatingTexture(
        normalMap.clone(),
        repeatX,
        repeatY,
        false,
        offsetX,
        offsetY,
      ),
      roughnessMap: configureRepeatingTexture(
        roughnessMap.clone(),
        repeatX,
        repeatY,
        false,
        offsetX,
        offsetY,
      ),
      normalScale: new Vector2(0.18, 0.18),
      color: "#f3e2e8",
      roughness: 0.15,
      metalness: 0,
      // Clearcoat is the wet/glazed varnish layer on top of the ceramic base.
      clearcoat: 0.85,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.2,
    });
    m.colorNode = darkGrout();
    if (underwater) {
      // The sun's glint belongs to the water's surface, not the tiles.
      m.clearcoat = 0;
      m.specularIntensity = 0;
    }
    if (underwater) m.emissiveNode = poolCausticsEmissive(caustics, poolBounds, { color: "#d8b4e0", strength: 0.1 });
    return m;
  };

  const floorOffset = (
    centerX: number,
    centerZ: number,
    w: number,
    d: number,
  ) =>
    [
      (centerX - w / 2) / FLOOR_TEXTURE_WORLD_SIZE,
      -(centerZ + d / 2) / FLOOR_TEXTURE_WORLD_SIZE,
    ] as const;

  const poolMinX = POOL_CENTER_X - POOL_WIDTH / 2;
  const poolMaxX = POOL_CENTER_X + POOL_WIDTH / 2;
  const poolMinZ = POOL_CENTER_Z - POOL_DEPTH / 2;
  const poolMaxZ = POOL_CENTER_Z + POOL_DEPTH / 2;
  const floorMinX = -FLOOR_WIDTH / 2;
  const floorMaxX = FLOOR_WIDTH / 2;
  const floorMinZ = -FLOOR_DEPTH / 2;
  const floorMaxZ = FLOOR_DEPTH / 2;

  const northDepth = poolMinZ - floorMinZ;
  const southDepth = floorMaxZ - poolMaxZ;
  const sideDepth = poolMaxZ - poolMinZ;
  const westWidth = poolMinX - floorMinX;
  const eastWidth = floorMaxX - poolMaxX;

  const frameTopY = FLOOR_HEIGHT - FRAME_THICKNESS / 2;
  const poolFloorTopY = FLOOR_HEIGHT - POOL_RECESS;
  const poolFloorCenterY = poolFloorTopY - FRAME_THICKNESS / 2;
  const poolWaterY = FLOOR_HEIGHT - POOL_WATER_DROP;

  const slabs = useMemo(
    () => [
      {
        key: "north",
        size: [FLOOR_WIDTH, FRAME_THICKNESS, northDepth] as const,
        position: [0, frameTopY, (floorMinZ + poolMinZ) / 2] as const,
      },
      {
        key: "south",
        size: [FLOOR_WIDTH, FRAME_THICKNESS, southDepth] as const,
        position: [0, frameTopY, (poolMaxZ + floorMaxZ) / 2] as const,
      },
      {
        key: "west",
        size: [westWidth, FRAME_THICKNESS, sideDepth] as const,
        position: [
          (floorMinX + poolMinX) / 2,
          frameTopY,
          POOL_CENTER_Z,
        ] as const,
      },
      {
        key: "east",
        size: [eastWidth, FRAME_THICKNESS, sideDepth] as const,
        position: [
          (poolMaxX + floorMaxX) / 2,
          frameTopY,
          POOL_CENTER_Z,
        ] as const,
      },
    ],
    [
      eastWidth,
      floorMaxX,
      floorMinX,
      floorMaxZ,
      floorMinZ,
      frameTopY,
      northDepth,
      poolMaxX,
      poolMaxZ,
      poolMinX,
      poolMinZ,
      sideDepth,
      southDepth,
      westWidth,
    ],
  );

  // The slabs as one mesh with one material: the mirror hides the material it
  // is drawn for, and must not see the rest of the deck sampling it.
  const deckGeometry = useMemo(() => {
    const parts = slabs.map(({ size, position }) => {
      const g = new BoxGeometry(size[0], size[1], size[2]);
      g.translate(position[0], position[1], position[2]);
      // The tiles from world position, so the grout runs on between slabs.
      const { position: p, normal: n, uv } = g.attributes;
      for (let i = 0; i < p.count; i++) {
        const side = Math.abs(n.getX(i)) > 0.5;
        const top = Math.abs(n.getY(i)) > 0.5;
        uv.setXY(
          i,
          (side ? p.getZ(i) : p.getX(i)) / FLOOR_TEXTURE_WORLD_SIZE,
          (top ? -p.getZ(i) : p.getY(i) - FLOOR_HEIGHT) / FLOOR_TEXTURE_WORLD_SIZE,
        );
      }
      return g;
    });
    const merged = mergeGeometries(parts)!;
    parts.forEach((g) => g.dispose());
    return merged;
  }, [slabs]);
  useDisposable(deckGeometry, () => deckGeometry.dispose());

  // Glazed tile under a film of water: the sky and everything on the deck
  // mirrored in it, drawn out by small ripples, broken by the grout.
  const deckMaterial = useMemo(() => {
    const { dot, float, max, normalWorldGeometry, positionViewDirection, positionWorld, normalView, vec2, vec3 } = tsl;
    const m = makeTiledMaterial(1, 1, 1);
    m.clearcoat = 0;
    m.roughness = 0.6;
    m.specularIntensity = 0;
    const ripple = waterSlope(positionWorld.xz.mul(1.6)).mul(vec2(0.003, 0.02));
    const mirrored = mirror.sample(mirror.uvNode.add(ripple)).rgb;
    const grazing = max(dot(normalView, positionViewDirection), 0).oneMinus();
    const k = float(0.45).add(grazing.mul(grazing).mul(0.27));
    const tile = tileMask();
    const top = normalWorldGeometry.y.greaterThan(0.5).select(float(1), float(0));
    const wet = k.mul(tile).mul(top).toVar();
    m.colorNode = darkGrout().mul(wet.mul(0.9).oneMinus());
    // Cooler than the sky: it's the slate overhead that ripples pick up.
    m.emissiveNode = mirrored.mul(vec3(0.86, 1, 0.96)).mul(wet);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorMap, normalMap, roughnessMap, mirror]);

  const poolFloorMaterial = useMemo(() => {
    const [offsetX, offsetY] = floorOffset(
      POOL_CENTER_X,
      POOL_CENTER_Z,
      POOL_WIDTH,
      POOL_DEPTH,
    );
    return makeTiledMaterial(
      POOL_WIDTH,
      POOL_DEPTH,
      FLOOR_TEXTURE_WORLD_SIZE,
      offsetX,
      offsetY,
      1,
      true,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorMap, normalMap, roughnessMap, caustics, poolBounds]);

  const WALL_TILE_WORLD_SIZE = FLOOR_TEXTURE_WORLD_SIZE;
  const poolWallMaterials = useMemo(() => {
    // Walls share the floor's tile size and align horizontally with world X/Z
    // so wall and floor tile grid lines meet at the pool's lip. The top of each
    // wall is set to a tile boundary so the partial tile sits at the bottom.
    const wallVOffset = -POOL_RECESS / WALL_TILE_WORLD_SIZE;
    const nsFront = makeTiledMaterial(
      POOL_WIDTH,
      POOL_RECESS,
      WALL_TILE_WORLD_SIZE,
      (POOL_CENTER_X - POOL_WIDTH / 2) / WALL_TILE_WORLD_SIZE,
      wallVOffset,
      1,
      true,
    );
    const nsBack = makeTiledMaterial(
      POOL_WIDTH,
      POOL_RECESS,
      WALL_TILE_WORLD_SIZE,
      (POOL_CENTER_X + POOL_WIDTH / 2) / WALL_TILE_WORLD_SIZE,
      wallVOffset,
      -1,
      true,
    );
    const ewEast = makeTiledMaterial(
      POOL_DEPTH,
      POOL_RECESS,
      WALL_TILE_WORLD_SIZE,
      (POOL_CENTER_Z - POOL_DEPTH / 2) / WALL_TILE_WORLD_SIZE,
      wallVOffset,
      1,
      true,
    );
    const ewWest = makeTiledMaterial(
      POOL_DEPTH,
      POOL_RECESS,
      WALL_TILE_WORLD_SIZE,
      (POOL_CENTER_Z + POOL_DEPTH / 2) / WALL_TILE_WORLD_SIZE,
      wallVOffset,
      -1,
      true,
    );
    return { nsFront, nsBack, ewEast, ewWest };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colorMap, normalMap, roughnessMap, WALL_TILE_WORLD_SIZE, caustics, poolBounds]);

  useEffect(
    () => () => {
      disposeTiledMaterial(deckMaterial);
      disposeTiledMaterial(poolFloorMaterial);
      disposeTiledMaterial(poolWallMaterials.nsFront);
      disposeTiledMaterial(poolWallMaterials.nsBack);
      disposeTiledMaterial(poolWallMaterials.ewEast);
      disposeTiledMaterial(poolWallMaterials.ewWest);
    },
    [deckMaterial, poolFloorMaterial, poolWallMaterials],
  );

  const wallCenterY = poolFloorTopY + POOL_RECESS / 2;
  const wallEpsilon = 0.012;

  return (
    <group name="floating-floor">
      {/* Always drawn: it is what updates the mirror the pool shares. */}
      <mesh
        name="deck"
        geometry={deckGeometry}
        material={deckMaterial}
        frustumCulled={false}
        receiveShadow
      />
      <mesh
        name="pool-floor"
        position={[POOL_CENTER_X, poolFloorCenterY, POOL_CENTER_Z]}
        material={poolFloorMaterial}
        receiveShadow>
        <boxGeometry args={[POOL_WIDTH, FRAME_THICKNESS, POOL_DEPTH]} />
      </mesh>
      <mesh
        name="pool-wall-north"
        position={[POOL_CENTER_X, wallCenterY, poolMinZ + wallEpsilon]}
        material={poolWallMaterials.nsFront}>
        <planeGeometry args={[POOL_WIDTH, POOL_RECESS]} />
      </mesh>
      <mesh
        name="pool-wall-south"
        position={[POOL_CENTER_X, wallCenterY, poolMaxZ - wallEpsilon]}
        rotation={[0, Math.PI, 0]}
        material={poolWallMaterials.nsBack}>
        <planeGeometry args={[POOL_WIDTH, POOL_RECESS]} />
      </mesh>
      <mesh
        name="pool-wall-east"
        position={[poolMaxX - wallEpsilon, wallCenterY, POOL_CENTER_Z]}
        rotation={[0, -Math.PI / 2, 0]}
        material={poolWallMaterials.ewEast}>
        <planeGeometry args={[POOL_DEPTH, POOL_RECESS]} />
      </mesh>
      <mesh
        name="pool-wall-west"
        position={[poolMinX + wallEpsilon, wallCenterY, POOL_CENTER_Z]}
        rotation={[0, Math.PI / 2, 0]}
        material={poolWallMaterials.ewWest}>
        <planeGeometry args={[POOL_DEPTH, POOL_RECESS]} />
      </mesh>
      <primitive object={mirror.target} />
      <mesh
        name="pool-water"
        position={[POOL_CENTER_X, poolWaterY, POOL_CENTER_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={poolWater}
        layers={waterLayers}>
        <planeGeometry args={[POOL_WIDTH - 0.05, POOL_DEPTH - 0.05]} />
      </mesh>
    </group>
  );
}
