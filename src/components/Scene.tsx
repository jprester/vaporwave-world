import {
  createRef,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ComponentType, RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Fog, Group, PerspectiveCamera } from "three";
import Effects from "./Effects";
import IslandFeed, { type FeedTextures } from "./IslandFeed";
import IslandWorld from "./island/IslandWorld";
import {
  CAVE_LEVEL,
  ISLAND_LEVEL,
  LIDO_LEVEL,
  MALL_LEVEL,
  MOTEL_LEVEL,
  PLANETARIUM_LEVEL,
  POWERHOUSE_LEVEL,
  STOCKROOM_LEVEL,
  type Level,
} from "./levels";
import {
  setAcoustics,
  setDistanceVolume,
  setNearBoombox,
  type Acoustics,
} from "./musicStore";
import { WorldActiveProvider } from "./WorldActive";
import WorldBoundary from "./WorldBoundary";
import { usePlayerController } from "./player/usePlayerController";
import {
  getSnapshot,
  isWorldReady,
  subscribe,
  travel,
  type WorldId,
} from "./worldStore";

// Worlds other than the island load lazily, the first time a door to them is
// in reach. The cave and the stockroom are the island's first doors; the rest
// hang off them or the mall.
const CaveWorld = lazy(() => import("./cave/CaveWorld"));
const StockroomWorld = lazy(() => import("./stockroom/StockroomWorld"));
const MallWorld = lazy(() => import("./mall/MallWorld"));
const MotelWorld = lazy(() => import("./motel/MotelWorld"));
const PowerhouseWorld = lazy(() => import("./powerhouse/PowerhouseWorld"));
const LidoWorld = lazy(() => import("./lido/LidoWorld"));
const PlanetariumWorld = lazy(() => import("./planetarium/PlanetariumWorld"));

// ---------------------------------------------------------------------------
// World slot configuration
//
// Every world mounts the same way: a <group> toggled by visibility, a
// WorldActiveProvider so hidden worlds skip per-frame work, and (for lazy
// worlds) a WorldBoundary + Suspense around the lazy component. The only
// variations are:
//   - lazy:      load on first need behind Suspense (all except the island)
//   - boundary:  wrap in WorldBoundary for chunk/asset failure handling
//   - feed:      pass the Plato TV feed textures as a prop
// ---------------------------------------------------------------------------

interface WorldSlotConfig {
  id: WorldId;
  // Lazy-loaded worlds have different prop shapes (some take feed, some
  // don't), so the config array is heterogeneous. WorldSlot handles passing
  // the right props for each.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  Component: ComponentType<any>;
  lazy: boolean;
  boundary: boolean;
  feed: boolean;
}

const WORLD_SLOTS: WorldSlotConfig[] = [
  { id: "island",      Component: IslandWorld,      lazy: false, boundary: false, feed: false },
  { id: "cave",        Component: CaveWorld,         lazy: true,  boundary: true,  feed: true  },
  { id: "stockroom",   Component: StockroomWorld,    lazy: true,  boundary: true,  feed: true  },
  { id: "mall",        Component: MallWorld,         lazy: true,  boundary: true,  feed: true  },
  { id: "motel",       Component: MotelWorld,        lazy: true,  boundary: true,  feed: false },
  { id: "powerhouse",  Component: PowerhouseWorld,   lazy: true,  boundary: true,  feed: true  },
  { id: "lido",        Component: LidoWorld,         lazy: true,  boundary: true,  feed: false },
  { id: "planetarium", Component: PlanetariumWorld,  lazy: true,  boundary: true,  feed: false },
];

// A flag that turns on the first time a world is wanted and stays on: mount a
// lazy world when a door to it is in reach, and keep it mounted after that.
function useLazyMount(wanted: boolean) {
  const [mounted, setMounted] = useState(wanted);
  useEffect(() => {
    if (wanted) setMounted(true);
  }, [wanted]);
  return mounted;
}

interface WorldSlotProps {
  config: WorldSlotConfig;
  groupRef: RefObject<Group | null>;
  visible: boolean;
  active: boolean;
  wanted: boolean;
  feed: FeedTextures | null;
}

function WorldSlot({ config, groupRef, visible, active, wanted, feed }: WorldSlotProps) {
  const mounted = useLazyMount(wanted);
  const { id, Component, lazy: isLazy, boundary, feed: hasFeed } = config;

  const inner = hasFeed
    ? <Component active={active} feed={feed} />
    : <Component active={active} />;

  const content = isLazy ? (
    boundary ? (
      <WorldBoundary world={id}>
        {mounted && <Suspense fallback={null}>{inner}</Suspense>}
      </WorldBoundary>
    ) : (
      mounted && <Suspense fallback={null}>{inner}</Suspense>
    )
  ) : (
    inner
  );

  return (
    <group ref={groupRef} visible={visible}>
      <WorldActiveProvider active={active}>{content}</WorldActiveProvider>
    </group>
  );
}

// All worlds stay mounted; only the current one is visible (and so drawn and
// lit). Fog, the camera's near plane and the acoustics are per world: the
// island needs a far horizon haze, the indoor worlds a close, dim one and a
// near plane that doesn't clip the furniture.

// Fog color chosen so that, once mixed in the Water/sky shaders' display
// space (the renderer passes the linear value), fully-fogged pixels render
// as the sky shader's pink horizon band. This makes the distant
// ocean melt into the horizon instead of ending in a hard teal edge.
const FOG: Record<WorldId, Fog> = {
  island: new Fog(0xefb9d4, 80, 900),
  cave: new Fog(0x160e1c, 9, 46),
  stockroom: new Fog(0x0d0c14, 18, 66),
  // Night air, blue-black, deepening down the length of the atrium.
  mall: new Fog(0x0a0c1a, 28, 120),
  // A warm haze over the courtyard, thick enough to soften the mountains.
  motel: new Fog(0xc9748a, 35, 230),
  // Cold air under a high roof: the far end goes blue-grey, except the fire.
  powerhouse: new Fog(0x0c1316, 26, 105),
  // A pale, steamy haze: the far end of the pool goes pink-white.
  lido: new Fog(0xf1dcec, 30, 150),
  // Violet dark, just enough to soften the far side of the dome's seats.
  planetarium: new Fog(0x120a24, 18, 70),
};
const CAMERA_NEAR: Record<WorldId, number> = {
  island: 1,
  cave: 0.05,
  stockroom: 0.05,
  mall: 0.05,
  motel: 0.05,
  powerhouse: 0.05,
  lido: 0.05,
  planetarium: 0.05,
};
const LEVELS: Record<WorldId, Level> = {
  island: ISLAND_LEVEL,
  cave: CAVE_LEVEL,
  stockroom: STOCKROOM_LEVEL,
  mall: MALL_LEVEL,
  motel: MOTEL_LEVEL,
  powerhouse: POWERHOUSE_LEVEL,
  lido: LIDO_LEVEL,
  planetarium: PLANETARIUM_LEVEL,
};
// Island: straight from the boombox. Cave: out of the TVs. Stockroom: over
// the warehouse PA, into a big reverberant hall. Mall: muzak from the
// ceiling speakers, into a bigger, brighter one.
const ACOUSTICS: Record<WorldId, Acoustics> = {
  island: "open",
  cave: "tv",
  stockroom: "hall",
  mall: "mall",
  motel: "court",
  powerhouse: "plant",
  lido: "pool",
  planetarium: "dome",
};
// Indoors the music's placement and falloff are handled by the Web Audio
// graph (see musicStore), so the base level is simply full. (On the island,
// MusicPlayer sets the level from distance every frame.)
const INDOOR_MUSIC_LEVEL = 1;
// Worlds that show Plato TV somewhere, so the island feed must be rendering.
const WATCHES_TV = new Set<WorldId>([
  "cave",
  "stockroom",
  "mall",
  "powerhouse",
]);

export default function Scene() {
  const { camera, gl, scene } = useThree();
  const { world, destination, phase, cameFrom, nearDoor } =
    useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const level = LEVELS[world];
  const spawn = (cameFrom && level.arrivals[cameFrom]) || level.spawn;
  const playerSnapshot = usePlayerController(level, spawn, phase === "out");
  const activeWorld = phase === "out" ? null : world;

  // One ref per world group, created once. IslandFeed needs the island's ref
  // and the list of all other worlds' refs to hide them while filming.
  const groupRefs = useMemo(() => {
    const refs = {} as Record<WorldId, RefObject<Group | null>>;
    for (const { id } of WORLD_SLOTS) {
      refs[id] = createRef<Group>();
    }
    return refs;
  }, []);

  const [feed, setFeed] = useState<FeedTextures | null>(null);
  const onFeedTextures = useCallback((t: FeedTextures) => setFeed(t), []);

  useEffect(() => {
    scene.fog = FOG[world];
    const cam = camera as PerspectiveCamera;
    cam.near = CAMERA_NEAR[world];
    cam.updateProjectionMatrix();
    setAcoustics(ACOUSTICS[world]);
    setNearBoombox(false);
    // The island sets the level from the boombox distance.
    if (world !== "island") {
      setDistanceVolume(INDOOR_MUSIC_LEVEL);
    }
    return () => {
      scene.fog = null;
    };
  }, [camera, scene, world]);

  useEffect(() => {
    window.render_game_to_text = () =>
      JSON.stringify({
        coordinateSystem:
          "x right, y up, z forward/back in Three.js world units",
        world: getSnapshot().world,
        // False until a lazily loaded world has mounted.
        ready: isWorldReady(getSnapshot().world),
        transition: getSnapshot().phase,
        nearDoor: getSnapshot().nearDoor,
        loadError: getSnapshot().loadError,
        player: playerSnapshot.current,
        controls: "grounded-walk",
        pointerLocked: document.pointerLockElement === gl.domElement,
      });

    window.advanceTime = () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      });

    window.travel = travel;
    window.qa_doors = () => JSON.stringify(LEVELS[getSnapshot().world].doors);
    // Draw calls and triangles over one whole frame (every composer pass),
    // plus the GPU memory counts.
    window.qa_renderInfo = async () => {
      const frame = () =>
        new Promise<void>((r) => window.requestAnimationFrame(() => r()));
      await frame();
      gl.info.autoReset = false;
      gl.info.reset();
      await frame();
      const info = {
        calls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        lines: gl.info.render.lines,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
        programs: gl.info.programs?.length ?? 0,
      };
      gl.info.autoReset = true;
      return JSON.stringify(info);
    };
  }, [gl, playerSnapshot]);

  const otherRefs = useMemo(
    () => WORLD_SLOTS.filter((s) => s.id !== "island").map((s) => groupRefs[s.id]),
    [groupRefs],
  );

  return (
    <>
      {WORLD_SLOTS.map((config) => (
        <WorldSlot
          key={config.id}
          config={config}
          groupRef={groupRefs[config.id]}
          visible={world === config.id}
          active={activeWorld === config.id}
          wanted={
            world === config.id ||
            destination === config.id ||
            nearDoor === config.id
          }
          feed={feed}
        />
      ))}
      <IslandFeed
        enabled={WATCHES_TV.has(world) || WATCHES_TV.has(destination)}
        island={groupRefs.island}
        others={otherRefs}
        islandFog={FOG.island}
        onTextures={onFeedTextures}
      />
      <Effects world={world} />
    </>
  );
}
