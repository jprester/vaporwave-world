import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import {
  COLUMN_POSITIONS,
  DOOR_X,
  DOOR_Z,
  FLOOR_HEIGHT,
  PEDESTAL_CENTER_X,
  PEDESTAL_CENTER_Z,
  PEDESTAL_HEIGHT,
} from "./constants";

// useGLTF caches one scene per URL and every world shares it, so the island
// places clones rather than the cached originals. Moving an original would
// carry its transform into any clone made later (the lazily loaded worlds
// clone the same door, bust and statue).
function useClone(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => scene.clone(true), [scene]);
}

export function DoricColumns() {
  const { scene } = useGLTF("/models/misc/doric_pillar.glb");
  const columns = useMemo(
    () => COLUMN_POSITIONS.map(() => scene.clone(true)),
    [scene],
  );
  return (
    <group name="doric-columns">
      {COLUMN_POSITIONS.map((pos, i) => (
        <primitive
          key={i}
          name={`doric-column-${i}`}
          object={columns[i]}
          position={pos}
        />
      ))}
    </group>
  );
}

export function VaporwaveBust() {
  const scene = useClone("/models/statue/helios_vaporwave_bust.glb");
  return (
    <primitive
      name="vaporwave-bust"
      object={scene}
      position={[86, -19, -182]}
      scale={[2.9, 2.9, 2.9]}
    />
  );
}

export function WomanStatue() {
  const scene = useClone("/models/statue/woman1_aiSkin1_0.001.glb");
  return (
    <primitive
      name="woman-statue"
      object={scene}
      position={[
        PEDESTAL_CENTER_X,
        FLOOR_HEIGHT + PEDESTAL_HEIGHT,
        PEDESTAL_CENTER_Z,
      ]}
      rotation={[0, 2 * Math.PI, 0]}
      scale={[3, 3, 3]}
    />
  );
}

export function FloorDoor() {
  const scene = useClone("/models/furniture/door.glb");
  return (
    <primitive
      name="floor-door"
      object={scene}
      position={[DOOR_X, FLOOR_HEIGHT, DOOR_Z]}
      rotation={[0, 0, 0]}
      scale={[1, 1, 1]}
    />
  );
}
