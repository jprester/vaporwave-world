import { useLayoutEffect, useMemo, useRef } from "react";
import { useLoader } from "@react-three/fiber";
import { useWorldFrame } from "../WorldActive";
import {
  type DirectionalLight,
  MathUtils,
  Mesh,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  TextureLoader,
  Vector3,
} from "three";
import { WaterMesh } from "three/examples/jsm/objects/WaterMesh.js";
import { useControls } from "leva";
import { makeSkyMaterial } from "./skyMaterial";
import { hideWaterFrom } from "../water/poolWater";
import { useDisposable } from "../useDisposable";
import DoorTrigger from "../DoorTrigger";
import MallDoor from "../mall/MallDoor";
import MusicPlayer from "../MusicPlayer";
import FloatingFloor from "./FloatingFloor";
import PlatoSign from "./PlatoSign";
import {
  DoricColumns,
  FloorDoor,
  VaporwaveBust,
  WomanStatue,
} from "./Props";
import {
  DOOR_X,
  DOOR_Z,
  FLOOR_HEIGHT,
  MALL_DOOR_X,
  MALL_DOOR_Z,
  OCEAN_SIZE,
  SUN_AZIMUTH,
  SUN_ELEVATION,
} from "./constants";

// The island: procedural sky, endless ocean, the tiled platform with its pool,
// set dressing and the boombox, lit by a low pink sun.
export default function IslandWorld({ active }: { active: boolean }) {
  const lights = useControls("Lights", {
    ambientColor: "#b792c4",
    ambientIntensity: { value: 0.6, min: 0, max: 5, step: 0.1 },
    hemiSkyColor: "#a9a6cc",
    hemiGroundColor: "#c08fb4",
    hemiIntensity: { value: 0.6, min: 0, max: 5, step: 0.1 },
    fillColor: "#c9a4cc",
    fillIntensity: { value: 1.5, min: 0, max: 10, step: 0.1 },
    dirColor: "#ff87b3",
    dirIntensity: { value: 1.6, min: 0, max: 10, step: 0.1 },
  });

  const sunDirection = useMemo(() => {
    const phi = MathUtils.degToRad(90 - SUN_ELEVATION);
    const theta = MathUtils.degToRad(SUN_AZIMUTH);
    return new Vector3().setFromSphericalCoords(1, phi, theta).normalize();
  }, []);
  const waterNormals = useLoader(TextureLoader, "/textures/waternormals.jpg");

  const sky = useMemo(() => makeSkyMaterial(sunDirection), [sunDirection]);

  const skyMesh = useMemo(
    () => new Mesh(new SphereGeometry(OCEAN_SIZE, 32, 32), sky.material),
    [sky],
  );

  const water = useMemo(() => {
    waterNormals.wrapS = RepeatWrapping;
    waterNormals.wrapT = RepeatWrapping;
    waterNormals.needsUpdate = true;

    // The node-based Water (three r188's WaterMesh), same look as before.
    const waterObject = new WaterMesh(new PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE), {
      resolutionScale: 0.5,
      waterNormals,
      sunDirection: sunDirection.clone(),
      sunColor: 0x59e6e6,
      waterColor: 0x7596b4,
      distortionScale: 6,
      fog: true,
    });
    waterObject.rotation.x = -Math.PI / 2;
    // The ocean's mirror must not draw the pool (see poolWater.ts).
    hideWaterFrom((waterObject as unknown as { _reflector: unknown })._reflector);
    return waterObject;
  }, [waterNormals, sunDirection]);
  useDisposable(water, () => {
    water.geometry.dispose();
    water.material.dispose();
    (water as unknown as { _reflector: { dispose(): void } })._reflector.dispose();
  });
  useDisposable(sky, () => sky.material.dispose());

  useWorldFrame((state) => {
    sky.uTime.value = state.clock.getElapsedTime();
  });

  // Nothing that casts a shadow here moves, so the shadow map is drawn once
  // and kept, not redrawn for the view and each mirror every frame. Something
  // that moves and casts would need `needsUpdate` set as it goes.
  const sun = useRef<DirectionalLight>(null);
  useLayoutEffect(() => {
    const shadow = sun.current?.shadow;
    if (!shadow) return;
    shadow.autoUpdate = false;
    shadow.needsUpdate = true;
  });

  return (
    <group name="island-world">
      <primitive object={skyMesh} />
      <primitive object={water} />
      <ambientLight
        name="ambient-light"
        color={lights.ambientColor}
        intensity={lights.ambientIntensity}
      />
      <hemisphereLight
        name="hemisphere-light"
        color={lights.hemiSkyColor}
        groundColor={lights.hemiGroundColor}
        intensity={lights.hemiIntensity}
      />
      {/* The sky behind you: shapes what faces away from the sun. */}
      <directionalLight
        name="fill-light"
        color={lights.fillColor}
        intensity={lights.fillIntensity}
        position={[-260, 300, 330]}
      />
      <directionalLight
        ref={sun}
        name="directional-light"
        color={lights.dirColor}
        intensity={lights.dirIntensity}
        position={[
          sunDirection.x * 500,
          sunDirection.y * 500,
          sunDirection.z * 500,
        ]}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={10}
        shadow-camera-far={600}
        shadow-camera-left={-40}
        shadow-camera-right={40}
        shadow-camera-top={40}
        shadow-camera-bottom={-40}
        shadow-bias={-0.0005}
        shadow-normalBias={0.12}
      />
      <FloatingFloor sunDirection={sunDirection} />
      <PlatoSign />
      <DoricColumns />
      <VaporwaveBust />
      <WomanStatue />
      <FloorDoor />
      <DoorTrigger to="cave" x={DOOR_X} z={DOOR_Z} normal={[0, 1]} active={active} />
      <MallDoor
        x={MALL_DOOR_X}
        y={FLOOR_HEIGHT}
        z={MALL_DOOR_Z}
        normal={[-1, 0]}
      />
      <DoorTrigger
        to="mall"
        x={MALL_DOOR_X}
        z={MALL_DOOR_Z}
        normal={[-1, 0]}
        active={active}
      />
      <MusicPlayer active={active} />
    </group>
  );
}
