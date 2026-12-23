import { useLayoutEffect, useRef } from "react";
import type { RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import type { Group, Object3D } from "three";
import { worldDrawn, type WorldId } from "./worldStore";

// A shader compiles when the first object using it is drawn, and holds that
// frame up. So for a world's first frames everything in it is drawn, in view
// or not, while the door's fade still covers the screen; turning round
// later finds it all compiled.
const FRAMES = 3;

export default function WarmUp({
  world,
  group,
}: {
  world: WorldId;
  group: RefObject<Group | null>;
}) {
  const left = useRef(0);
  const uncull = useRef<Object3D[]>([]);

  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      if (!o.frustumCulled) return;
      o.frustumCulled = false;
      uncull.current.push(o);
    });
    left.current = FRAMES;
    const restore = () => {
      uncull.current.forEach((o) => (o.frustumCulled = true));
      uncull.current = [];
    };
    return restore;
  }, [world, group]);

  // Priority 2: after the frame is drawn (Effects, priority 1).
  useFrame(({ gl }) => {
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
