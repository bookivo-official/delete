import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
export const art = {};
const loaders = {
  glb: new GLTFLoader(),
  hdr: new HDRLoader(),
  webp: new T.TextureLoader(),
};
export const source = (name) =>
  window.VXpack?.[name] ||
  "./art/" +
    name +
    (["solstice_blender.glb", "solstice_tire.glb"].includes(name)
      ? "?v=reference2"
      : "");
const cache = new Map();
async function load(name) {
  const [key, ext] = name.split(".");
  let file = await loaders[ext].loadAsync(source(name));
  if (ext === "glb") {
    file = file.scene;
    file.updateMatrixWorld();
  } else {
    file.userData.shared = true;
    if (ext === "hdr") file.mapping = T.EquirectangularReflectionMapping;
    else {
      file.colorSpace = key.includes("nor") ? T.NoColorSpace : T.SRGBColorSpace;
      file.wrapS = file.wrapT = T.RepeatWrapping;
      file.anisotropy = 4;
    }
  }
  art[
    ext === "webp" && ["rock_07", "fern_02"].includes(key) ? key + "Map" : key
  ] = file;
}
const blenderSolstice = ["solstice_blender.glb", "solstice_tire.glb"];
const garage = ["studio.hdr", "concept.glb", ...blenderSolstice];
export async function prepare(id, progress) {
  let list =
    id === undefined
      ? garage
      : [
          "sky.webp",
          "asphalt_02Diffuse.webp",
          "asphalt_02nor_gl.webp",
          ...blenderSolstice,
        ];
  if ([1, 2, 3, 5, 6].includes(id))
    list.push(
      "rock_07.glb",
      "rock_07.webp",
      "rock_face_03Diffuse.webp",
      "sparse_grassDiffuse.webp",
    );
  if ([2, 6].includes(id))
    list.push(
      "alps.webp",
      "conifers.webp",
      "mixedforest.webp",
      "fern_02.glb",
      "fern_02.webp",
      "fir_tree_01.webp",
      "bark.webp",
      "gravel_roadDiffuse.webp",
    );
  if (id === 6) list.push("himalaya.webp");
  let n = 0;
  progress(0, "Preparing graphics");
  await Promise.all(
    list.map(async (name) => {
      if (!cache.has(name))
        cache.set(
          name,
          Promise.race([
            load(name),
            new Promise((_, reject) =>
              setTimeout(() => reject(Error("Timeout")), 18000),
            ),
          ]),
        );
      try {
        await cache.get(name);
      } catch (e) {
        cache.delete(name);
        console.warn("Using fallback for " + name, e.message);
      }
      progress(
        ++n / (list.length + 1),
        name.split(".")[0].replaceAll("_", " "),
      );
    }),
  );
}
