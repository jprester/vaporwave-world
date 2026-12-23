import { useMemo, useState } from "react";
import { WebGPURenderer } from "three/webgpu";
import { Canvas } from "@react-three/fiber";
import { Leva } from "leva";

import AdaptiveResolution from "./components/AdaptiveResolution";
import FrameLimiter from "./components/FrameLimiter";
import Scene from "./components/Scene";
import UI from "./components/UI";
import LoadingScreen from "./components/LoadingScreen";
import CompatibilityNotice from "./components/CompatibilityNotice";
import { detectCompatibilityIssue } from "./components/compatibility";
import { DPR_STEPS } from "./components/resolutionGovernor";

export default function App() {
  // ?qa=1 hides dev overlays (Leva panel) for clean headless screenshots.
  const isQaMode =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("qa") === "1";

  // Never show the Leva debug panel in a production build — only in `npm run dev`.
  const hideLeva = isQaMode || import.meta.env.PROD;

  // Detect mobile / missing-WebGL / underpowered environments. Run once on
  // mount; the result can't change without a reload. QA mode skips the gate so
  // headless screenshots always render the scene.
  const issue = useMemo(
    () => (isQaMode ? null : detectCompatibilityIssue()),
    [isQaMode],
  );
  const [dismissed, setDismissed] = useState(false);

  // Hard block (mobile / no WebGL): never mount the Canvas or load assets.
  if (issue && issue.severity === "block") {
    return <CompatibilityNotice issue={issue} />;
  }

  // Soft warning (slow device): let the user choose to continue.
  if (issue && issue.severity === "warn" && !dismissed) {
    return (
      <CompatibilityNotice issue={issue} onContinue={() => setDismissed(true)} />
    );
  }

  return (
    <>
      <Leva hidden={hideLeva} />
      <Canvas
        // R3F's default (PCFSoft) is gone from three; this is plain PCF.
        shadows="percentage"
        // No tone mapping, with or without post (see Effects.tsx).
        flat
        camera={{ fov: 55, near: 1, far: 20000, position: [30, 30, 100] }}
        // WebGPU, with three's automatic WebGL2 fallback. Materials are TSL
        // node materials; post runs in a three RenderPipeline (Effects.tsx).
        gl={async (props) => {
          const renderer = new WebGPURenderer({
            ...(props as ConstructorParameters<typeof WebGPURenderer>[0]),
            antialias: false,
            forceWebGL: new URLSearchParams(window.location.search).has("webgl"),
          });
          await renderer.init();
          return renderer;
        }}
        // Pixels are the main GPU cost: 1.5 on Retina is about half the work
        // of 2, and the MSAA and SMAA keep the edges clean. It goes lower
        // while frames come late (AdaptiveResolution).
        dpr={[1, DPR_STEPS[0]]}
        frameloop="demand"
        style={{ background: "#000", width: "100vw", height: "100vh" }}>
        <FrameLimiter />
        <AdaptiveResolution />
        <Scene />
      </Canvas>
      <UI />
      {!isQaMode && <LoadingScreen />}
    </>
  );
}
