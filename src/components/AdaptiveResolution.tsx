import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { FRAME_INTERVAL } from "./FrameLimiter";
import { ResolutionGovernor } from "./resolutionGovernor";

// Lowers the render resolution while frames come late, and raises it again
// when they no longer do (see resolutionGovernor.ts). Off under ?qa=1, whose
// screenshots must all be the same size; ?qa=1&adapt turns it on.
const query = new URLSearchParams(window.location.search);
const ENABLED = query.get("qa") !== "1" || query.has("adapt");

export default function AdaptiveResolution() {
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  const governor = useMemo(() => new ResolutionGovernor(FRAME_INTERVAL), []);

  // The Canvas puts its own dpr back when it re-renders (a window resize).
  useEffect(() => {
    if (ENABLED) setDpr(Math.min(window.devicePixelRatio, governor.dpr));
  }, [dpr, setDpr, governor]);

  useFrame(() => {
    if (ENABLED && governor.frame(performance.now())) {
      setDpr(Math.min(window.devicePixelRatio, governor.dpr));
    }
  });
  return null;
}
