/// <reference types="vite/client" />

import type { WorldId } from "./components/worldStore";

declare global {
  interface Window {
    // Debug hooks used by scripts/shot.mjs for headless screenshots.
    render_game_to_text?: () => string;
    advanceTime?: () => void | Promise<void>;
    setCameraOrientation?: (yaw: number, pitch: number) => void;
    // y is the height of the floor to stand on (the mall has two levels);
    // without it the player keeps their current height.
    setPlayerPosition?: (x: number, z: number, y?: number) => void;
    travel?: (to?: WorldId) => void;
    // QA: the current world's doors (see Level.doors in levels.ts).
    qa_doors?: () => string;
    // Tools: set the camera's vertical field of view and hide objects by name.
    qa_view?: (fov: number, hide: string[]) => void;
    // QA: draw calls, triangles and GPU memory counts over one frame.
    qa_renderInfo?: () => Promise<string>;
    setFeedSegment?: (index: number | null) => void;
  }
}

export {};
