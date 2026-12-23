import { useEffect } from "react";
import { useThree } from "@react-three/fiber";

// Caps the frame rate, so a 120 Hz display doesn't keep the GPU busy (and the
// fans on) all the time. The Canvas runs with frameloop="demand"; this asks
// for the frames. ?fps=120 raises the cap.
const requested = Number(new URLSearchParams(window.location.search).get("fps"));
export const FRAME_INTERVAL = 1000 / (requested > 0 ? requested : 60);
const JITTER = 2; // ms a display frame may come early and still count

export default function FrameLimiter() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let due = 0;
    let id = requestAnimationFrame(function tick(t) {
      if (t + JITTER >= due) {
        due = Math.max(due + FRAME_INTERVAL, t);
        invalidate();
      }
      // After invalidate(), so that R3F's loop runs before the next tick: a
      // request made while its frame is still pending is swallowed.
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [invalidate]);
  return null;
}
