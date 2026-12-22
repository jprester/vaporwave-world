import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { Texture } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { tsl, type N } from "../tsl";
import { hideWaterFrom } from "../water/poolWater";
import { useDisposable } from "../useDisposable";

// Real reflections in the concourse floor: a TSL `reflector()` (three r188),
// the scene rendered from the camera mirrored in the floor plane, with
// mipmaps. The floor material adds that picture back in: weakly and blurred
// where the terrazzo is dry, strongly and sharp where it's wet, and more at
// grazing angles. The blur is the mip chain. The reflector only renders
// while its floor is drawn, so it costs nothing while the mall is away.

export function useFloorReflection(floorY: number): N {
  const { scene, camera } = useThree();
  const reflection = useMemo(() => {
    const r = tsl.reflector({ resolutionScale: 0.5, generateMipmaps: true });
    r.target.rotateX(-Math.PI / 2);
    r.target.position.y = floorY;
    hideWaterFrom(r, camera);
    return r;
  }, [floorY, camera]);
  useEffect(() => {
    scene.add(reflection.target);
    return () => {
      scene.remove(reflection.target);
    };
  }, [scene, reflection]);
  useDisposable(reflection, () => reflection.dispose());
  return reflection;
}

// A standard material whose roughness map doubles as the wetness map, with
// the reflection added on top.
export function makeWetFloorMaterial(map: Texture, roughnessMap: Texture, reflection: N) {
  const { clamp, dot, float, materialRoughness, max, mix, normalView, positionViewDirection, pow, materialColor } = tsl;
  const material = new MeshStandardNodeMaterial({
    map,
    roughnessMap,
    roughness: 1,
    metalness: 0,
    color: "#ffffff",
  });
  // 0 = dry polished terrazzo, 1 = standing water.
  const wet = clamp(float(1).sub(materialRoughness.mul(1.6)), 0, 1);
  const reflected = reflection.level(mix(4.2, 0.4, wet)).rgb;
  const ndv = clamp(dot(positionViewDirection, normalView), 0, 1);
  const fresnel = pow(max(ndv.oneMinus(), 0), 5).mul(0.96).add(0.04);
  const k = mix(0.3, 1, wet).mul(mix(0.5, 1, fresnel));
  // Water darkens what's under it and mirrors what's above it.
  material.colorNode = materialColor.mul(wet.mul(-0.55).add(1));
  material.emissiveNode = reflected.mul(k);
  return material;
}
