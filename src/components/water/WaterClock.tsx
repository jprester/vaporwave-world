import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { WATER_LAYER, tickWater } from "./poolWater";

// QA hook: ?freeze=1 holds every pool still, as the worlds' own animation.
const FREEZE = new URLSearchParams(window.location.search).has("freeze");

// The one clock all water runs on: mounted once, in the Scene, so worlds
// mounted side by side (at a door) don't each advance it.
// It also lets the player's camera see the water layer.
export function WaterClock() {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.layers.enable(WATER_LAYER);
  }, [camera]);
  useFrame((_, delta) => {
    if (!FREEZE) tickWater(Math.min(delta, 0.1));
  });
  return null;
}
