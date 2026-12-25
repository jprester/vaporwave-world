import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Object3D } from "three";
import { isWorldReady, worldDrawn, type WorldId } from "./worldStore";

// A shader compiles when the first object using it is drawn, and holds that
// frame up. So for a world's first frames everything in it is drawn, in view
// or not, while the door's fade (or, at the start, the loading screen) still
// covers it; turning round later finds it all compiled.
const FRAMES = 3;

export default function WarmUp({
  world,
  group,
}: {
  world: WorldId;
  group: RefObject<Group | null>;
}) {
  const left = useRef(0);
  const waiting = useRef(false);
  const uncull = useRef<Object3D[]>([]);

  useLayoutEffect(() => {
    waiting.current = true;
    const restore = () => {
      uncull.current.forEach((o) => (o.frustumCulled = true));
      uncull.current = [];
    };
    return restore;
  }, [world, group]);

  // Priority 2: after the frame is drawn (Effects, priority 1).
  useFrame(({ gl }) => {
    // The first world may still be loading when this mounts, with nothing in
    // its group yet: start counting once it's there.
    if (waiting.current) {
      if (!isWorldReady(world)) return;
      waiting.current = false;
      left.current = FRAMES;
      group.current?.traverse((o) => {
        if (!o.frustumCulled) return;
        o.frustumCulled = false;
        uncull.current.push(o);
      });
      return;
    }
    if (left.current === 0 || --left.current > 0) return;
    uncull.current.forEach((o) => (o.frustumCulled = true));
    uncull.current = [];
    // The GPU can be a few hundred ms behind, still building the pipelines.
    // (The store gives up waiting after a while. WebGL2 has no such queue.)
    const { device } = (gl as unknown as {
      backend: { device?: { queue: { onSubmittedWorkDone(): Promise<unknown> } } };
    }).backend;
    const drawn = () => worldDrawn(world);
    if (device) device.queue.onSubmittedWorkDone().then(drawn, drawn);
    else drawn();
  }, 2);
  return null;
}
