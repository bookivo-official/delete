import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  optimizeDeps: {
    include: ["three", "three/addons/utils/BufferGeometryUtils.js"],
  },
  build: { target: "es2022", assetsInlineLimit: 50000 },
});
