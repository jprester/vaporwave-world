import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production builds replace leva with a tiny stub: the tweak panel is a
// development tool, so the real library shouldn't ship to players.
const levaStub = fileURLToPath(new URL("./src/dev/leva-stub.ts", import.meta.url));

export default defineConfig(({ command }) => ({
  plugins: [react()],
  resolve: command === "build" ? { alias: { leva: levaStub } } : undefined,
  server: {
    port: 3000,
  },
  build: {
    // WebGPURenderer and TSL use top-level await.
    target: "es2022",
  },
}));
