import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
  },
  build: {
    // WebGPURenderer and TSL use top-level await.
    target: "es2022",
  },
});
