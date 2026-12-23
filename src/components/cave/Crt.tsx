import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Color, MeshBasicMaterial, MeshStandardMaterial, type Mesh } from "three";
import { createCrtMaterial, type SharedCrtUniforms } from "./crtMaterial";

// The two sets, built by scripts/models/build.py: a seventies one with
// channel dials beside the tube, and an eighties one with push buttons
// under it. Both are CRT_W × CRT_H, so they stack.
const MODELS = {
  dial: "/models/furniture/tv-dial.glb",
  button: "/models/furniture/tv-button.glb",
};

const LAMP = new MeshBasicMaterial({ color: new Color(3, 0.3, 0.2), toneMapped: false });

interface Props {
  shared: SharedCrtUniforms;
  seed: number;
  mode: number;
  bodyColor: string;
  design?: keyof typeof MODELS;
  // Rabbit ears, for a set with nothing on top of it.
  antenna?: boolean;
}

// One CRT television, standing on y = 0. The screen faces +z in local space.
export default function Crt({
  shared,
  seed,
  mode,
  bodyColor,
  design = "dial",
  antenna = false,
}: Props) {
  const { nodes, materials } = useGLTF(MODELS[design]);
  const screenMaterial = useMemo(
    () => createCrtMaterial(shared, seed, mode),
    [shared, seed, mode],
  );
  const bodyMaterial = useMemo(() => {
    const m = (materials.Set as MeshStandardMaterial).clone();
    m.color.set(bodyColor);
    return m;
  }, [materials, bodyColor]);
  useEffect(() => () => screenMaterial.dispose(), [screenMaterial]);
  useEffect(() => () => bodyMaterial.dispose(), [bodyMaterial]);

  const part = (name: string, material: Mesh["material"]) => {
    const mesh = nodes[name] as Mesh;
    return (
      <mesh
        geometry={mesh.geometry}
        position={mesh.position}
        quaternion={mesh.quaternion}
        scale={mesh.scale}
        material={material}
      />
    );
  };
  return (
    <group>
      {part("Body", bodyMaterial)}
      {part("Trim", materials.Set)}
      {part("Screen", screenMaterial)}
      {part("Lamp", LAMP)}
      {antenna && <primitive object={nodes.Antenna.clone()} />}
    </group>
  );
}

Object.values(MODELS).forEach((url) => useGLTF.preload(url));
