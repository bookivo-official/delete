import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  // Static hosts serve the committed build. Vite replaces the redirect with
  // the source entry during development and when generating dist/index.html.
  plugins: [
    {
      name: "velocity-entry",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html.replace(
            '<meta http-equiv="refresh" content="0;url=./dist/?v=2" />',
            '<script type="module" src="/src/main.js"></script>',
          );
        },
      },
    },
  ],
  optimizeDeps: {
    include: [
      "three",
      "three/addons/utils/BufferGeometryUtils.js",
      "three/addons/loaders/GLTFLoader.js",
      "three/addons/loaders/HDRLoader.js",
      "three/addons/math/ImprovedNoise.js",
      "three/addons/geometries/RoundedBoxGeometry.js",
    ],
  },
  build: { target: "es2022", assetsInlineLimit: 50000 },
});
