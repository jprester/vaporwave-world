import { useMemo } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import {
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
// `filmed`: Plato TV is showing the island on a screen in another world.
export default function IslandWorld({ active, filmed }: { active: boolean; filmed: boolean }) {
  const camera = useThree((s) => s.camera);

  const lights = useControls("Lights", {
    ambientColor: "#e8cad8",
    ambientIntensity: { value: 1.15, min: 0, max: 5, step: 0.1 },
    hemiSkyColor: "#b7b6d6",
    hemiGroundColor: "#e8bccf",
    hemiIntensity: { value: 1.4, min: 0, max: 5, step: 0.1 },
    dirColor: "#ff87b3",
    dirIntensity: { value: 6.2, min: 0, max: 10, step: 0.1 },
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
      sunColor: 0xff33aa,
      waterColor: 0x35c3cf,
      distortionScale: 2.0,
      fog: true,
    });
    waterObject.rotation.x = -Math.PI / 2;
    // The ocean's mirror must not draw the pool (see poolWater.ts).
    hideWaterFrom((waterObject as unknown as { _reflector: unknown })._reflector, camera);
    return waterObject;
  }, [waterNormals, sunDirection, camera]);
  useDisposable(water, () => {
    water.geometry.dispose();
    water.material.dispose();
    (water as unknown as { _reflector: { dispose(): void } })._reflector.dispose();
  });
  useDisposable(sky, () => sky.material.dispose());

  useFrame((state) => {
    sky.uTime.value = state.clock.getElapsedTime();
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
      <directionalLight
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
      />
      <FloatingFloor sunDirection={sunDirection} active={active || filmed} />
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
