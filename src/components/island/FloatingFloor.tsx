import { useEffect, useMemo } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { TextureLoader, Vector2, Vector3 } from "three";
import { MeshPhysicalNodeMaterial, type Renderer } from "three/webgpu";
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
import {
  configureRepeatingTexture,
  disposeTiledMaterial,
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

export default function FloatingFloor({
  sunDirection,
  active,
}: {
  sunDirection: Vector3;
  active: boolean;
}) {
  const [colorMap, normalMap, roughnessMap] = useLoader(
    TextureLoader,
    TILE_TEXTURE_PATHS,
  );
  const waterNormals = useLoader(TextureLoader, "/textures/waternormals.jpg");

  const camera = useThree((st) => st.camera);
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
  useFrame(() => {
    if (active) caustics.update(gl);
  });

  const poolWater = useMemo(() => {
    const reflection = tsl.reflector({ resolutionScale: 0.6 });
    reflection.target.rotateX(-Math.PI / 2);
    reflection.target.position.set(POOL_CENTER_X, poolBounds.waterY, POOL_CENTER_Z);
    hideWaterFrom(reflection, camera);
    const { material } = poolWaterMaterial({
      normals: waterNormals,
      reflection,
      scatter: "#5ccfd6",
      absorb: [0.3, 0.06, 0.05],
    });
    return { reflection, material };
  }, [waterNormals, poolBounds, camera]);
  useDisposable(poolWater, () => {
    poolWater.material.dispose();
    poolWater.reflection.dispose();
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
    if (underwater) m.emissiveNode = poolCausticsEmissive(caustics, poolBounds, { strength: 1.0 });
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

  const slabMaterials = useMemo(
    () =>
      slabs.map((s) => {
        const [w, , d] = s.size;
        const [cx, , cz] = s.position;
        const [offsetX, offsetY] = floorOffset(cx, cz, w, d);
        return makeTiledMaterial(
          w,
          d,
          FLOOR_TEXTURE_WORLD_SIZE,
          offsetX,
          offsetY,
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slabs, colorMap, normalMap, roughnessMap],
  );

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
      slabMaterials.forEach(disposeTiledMaterial);
      disposeTiledMaterial(poolFloorMaterial);
      disposeTiledMaterial(poolWallMaterials.nsFront);
      disposeTiledMaterial(poolWallMaterials.nsBack);
      disposeTiledMaterial(poolWallMaterials.ewEast);
      disposeTiledMaterial(poolWallMaterials.ewWest);
    },
    [slabMaterials, poolFloorMaterial, poolWallMaterials],
  );

  const wallCenterY = poolFloorTopY + POOL_RECESS / 2;
  const wallEpsilon = 0.012;

  return (
    <group name="floating-floor">
      {slabs.map((slab, i) => (
        <mesh
          key={slab.key}
          name={`floor-slab-${slab.key}`}
          position={slab.position as unknown as [number, number, number]}
          material={slabMaterials[i]}
          receiveShadow>
          <boxGeometry
            args={slab.size as unknown as [number, number, number]}
          />
        </mesh>
      ))}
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
      <primitive object={poolWater.reflection.target} />
      <mesh
        name="pool-water"
        position={[POOL_CENTER_X, poolWaterY, POOL_CENTER_Z]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={poolWater.material}
        layers={waterLayers}>
        <planeGeometry args={[POOL_WIDTH - 0.05, POOL_DEPTH - 0.05]} />
      </mesh>
    </group>
  );
}
