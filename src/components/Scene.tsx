import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useThree } from "@react-three/fiber";
import { Fog, Group, PerspectiveCamera } from "three";
import type { WebGPURenderer } from "three/webgpu";
import Effects from "./Effects";
import { WaterClock } from "./water/WaterClock";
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
// in reach (see the *Wanted flags below). The cave and the stockroom are the
// island's first doors; the rest hang off them or the mall.
const CaveWorld = lazy(() => import("./cave/CaveWorld"));
const StockroomWorld = lazy(() => import("./stockroom/StockroomWorld"));
// The mall loads lazily, the first time a door to it is in reach (see
// mallWanted below).
const MallWorld = lazy(() => import("./mall/MallWorld"));
// The motel is lazily loaded the same way.
const MotelWorld = lazy(() => import("./motel/MotelWorld"));
// And the powerhouse, behind door #11 in the stockroom.
const PowerhouseWorld = lazy(() => import("./powerhouse/PowerhouseWorld"));
// And the Lido, behind the motel's pool plant.
const LidoWorld = lazy(() => import("./lido/LidoWorld"));
// And the planetarium, behind unit U09 on the mall's upper gallery.
const PlanetariumWorld = lazy(() => import("./planetarium/PlanetariumWorld"));

// A flag that turns on the first time a world is wanted and stays on: mount a
// lazy world when a door to it is in reach, and keep it mounted after that.
function useLazyMount(wanted: boolean) {
  const [mounted, setMounted] = useState(wanted);
  useEffect(() => {
    if (wanted) setMounted(true);
  }, [wanted]);
  return mounted;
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

  const islandGroup = useRef<Group>(null);
  const caveGroup = useRef<Group>(null);
  const stockroomGroup = useRef<Group>(null);
  const mallGroup = useRef<Group>(null);
  const motelGroup = useRef<Group>(null);
  const powerhouseGroup = useRef<Group>(null);
  const lidoGroup = useRef<Group>(null);
  const planetariumGroup = useRef<Group>(null);
  const caveWanted = useLazyMount(
    world === "cave" || destination === "cave" || nearDoor === "cave",
  );
  const stockroomWanted = useLazyMount(
    world === "stockroom" ||
      destination === "stockroom" ||
      nearDoor === "stockroom",
  );
  const mallWanted = useLazyMount(
    world === "mall" || destination === "mall" || nearDoor === "mall",
  );
  const motelWanted = useLazyMount(
    world === "motel" || destination === "motel" || nearDoor === "motel",
  );
  const powerhouseWanted = useLazyMount(
    world === "powerhouse" ||
      destination === "powerhouse" ||
      nearDoor === "powerhouse",
  );
  const lidoWanted = useLazyMount(
    world === "lido" || destination === "lido" || nearDoor === "lido",
  );
  const planetariumWanted = useLazyMount(
    world === "planetarium" ||
      destination === "planetarium" ||
      nearDoor === "planetarium",
  );
  const [feed, setFeed] = useState<FeedTextures | null>(null);
  const feedOn = WATCHES_TV.has(world) || WATCHES_TV.has(destination);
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
    // Draw calls and triangles over one whole frame (every pass),
    // plus the GPU memory counts.
    window.qa_renderInfo = async () => {
      const frame = () =>
        new Promise<void>((r) => window.requestAnimationFrame(() => r()));
      await frame();
      // R3F types `gl` as a WebGLRenderer; WebGPURenderer's counters differ
      // (its render.calls counts render passes since startup).
      const { info: stats } = gl as unknown as WebGPURenderer;
      stats.autoReset = false;
      stats.reset();
      await frame();
      const info = {
        calls: stats.render.drawCalls,
        passes: stats.render.frameCalls,
        triangles: stats.render.triangles,
        lines: stats.render.lines,
        geometries: stats.memory.geometries,
        textures: stats.memory.textures,
        renderTargets: stats.memory.renderTargets,
        programs: stats.memory.programs,
      };
      stats.autoReset = true;
      return JSON.stringify(info);
    };
  }, [gl, playerSnapshot]);

  return (
    <>
      <group ref={islandGroup} visible={world === "island"}>
        {/* On Plato TV the island is on air, so it keeps moving. */}
        <WorldActiveProvider active={activeWorld === "island" || feedOn}>
          <IslandWorld active={activeWorld === "island"} />
        </WorldActiveProvider>
      </group>
      <group ref={caveGroup} visible={world === "cave"}>
        <WorldActiveProvider active={activeWorld === "cave"}>
          <WorldBoundary world="cave">
            {caveWanted && (
              <Suspense fallback={null}>
                <CaveWorld active={activeWorld === "cave"} feed={feed} />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={stockroomGroup} visible={world === "stockroom"}>
        <WorldActiveProvider active={activeWorld === "stockroom"}>
          <WorldBoundary world="stockroom">
            {stockroomWanted && (
              <Suspense fallback={null}>
                <StockroomWorld
                  active={activeWorld === "stockroom"}
                  feed={feed}
                />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={mallGroup} visible={world === "mall"}>
        <WorldActiveProvider active={activeWorld === "mall"}>
          <WorldBoundary world="mall">
            {mallWanted && (
              <Suspense fallback={null}>
                <MallWorld active={activeWorld === "mall"} feed={feed} />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={motelGroup} visible={world === "motel"}>
        <WorldActiveProvider active={activeWorld === "motel"}>
          <WorldBoundary world="motel">
            {motelWanted && (
              <Suspense fallback={null}>
                <MotelWorld active={activeWorld === "motel"} />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={powerhouseGroup} visible={world === "powerhouse"}>
        <WorldActiveProvider active={activeWorld === "powerhouse"}>
          <WorldBoundary world="powerhouse">
            {powerhouseWanted && (
              <Suspense fallback={null}>
                <PowerhouseWorld
                  active={activeWorld === "powerhouse"}
                  feed={feed}
                />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={lidoGroup} visible={world === "lido"}>
        <WorldActiveProvider active={activeWorld === "lido"}>
          <WorldBoundary world="lido">
            {lidoWanted && (
              <Suspense fallback={null}>
                <LidoWorld active={activeWorld === "lido"} />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <group ref={planetariumGroup} visible={world === "planetarium"}>
        <WorldActiveProvider active={activeWorld === "planetarium"}>
          <WorldBoundary world="planetarium">
            {planetariumWanted && (
              <Suspense fallback={null}>
                <PlanetariumWorld active={activeWorld === "planetarium"} />
              </Suspense>
            )}
          </WorldBoundary>
        </WorldActiveProvider>
      </group>
      <IslandFeed
        enabled={feedOn}
        island={islandGroup}
        others={[
          caveGroup,
          stockroomGroup,
          mallGroup,
          motelGroup,
          powerhouseGroup,
          lidoGroup,
          planetariumGroup,
        ]}
        islandFog={FOG.island}
        onTextures={onFeedTextures}
      />
      <WaterClock />
      <Effects world={world} />
    </>
  );
}
