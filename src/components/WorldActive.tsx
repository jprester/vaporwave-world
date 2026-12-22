import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import type { RenderCallback } from "@react-three/fiber";

// Each world's animations use useWorldFrame instead of R3F's useFrame. A
// hidden world's callbacks are skipped, so worlds that are not current cost
// nothing per frame. Scene.tsx provides the active flag for each world.

const WorldActiveContext = createContext(true);

export function WorldActiveProvider({
  active,
  children,
}: {
  active: boolean;
  children: ReactNode;
}) {
  return (
    <WorldActiveContext.Provider value={active}>
      {children}
    </WorldActiveContext.Provider>
  );
}

export function useWorldFrame(callback: RenderCallback, renderPriority = 0) {
  const active = useContext(WorldActiveContext);
  useFrame((state, delta, frame) => {
    if (active) callback(state, delta, frame);
  }, renderPriority);
}
