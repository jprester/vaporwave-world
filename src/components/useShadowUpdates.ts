import { useLayoutEffect } from "react";
import type { RefObject } from "react";
import type { DirectionalLight } from "three";
import { useWorldFrame } from "./WorldActive";

// three redraws a light's shadow map for every view of the scene: the
// player's, and again for each mirror. These draw it less often.

// Once, for a world where nothing that casts a shadow moves. (Again whenever
// the component renders, so that edits show up in dev.)
export function useStaticShadow(light: RefObject<DirectionalLight | null>) {
  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    shadow.autoUpdate = false;
    shadow.needsUpdate = true;
  });
}

// Once a frame, where something does.
export function useShadowPerFrame(light: RefObject<DirectionalLight | null>) {
  useStaticShadow(light);
  useWorldFrame(() => {
    if (light.current?.shadow) light.current.shadow.needsUpdate = true;
  });
}
