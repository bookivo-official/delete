import { BLENDER_APEX_ID, formula, tall } from "./fleet.js";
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
      : /^vx_car_(17|18|19)\.glb$/.test(name)
        ? "?v=atelier3"
        : /^vx_car_(0[0-9]|10)\.glb$|^vx_wheel_.*_detail\.glb$/.test(name)
          ? "?v=elite5"
          : name === "vx_forest_detail.glb"
            ? "?v=close-forest1"
            : [
                  "vx_bird.glb",
                  "vx_monkey.glb",
                  "vx_log.glb",
                  "vx_tree.glb",
                  "vx_fallen_tree.glb",
                ].includes(name)
              ? "?v=wildlife1"
              : name.startsWith("vx_")
                ? "?v=blender-fleet1"
                : "");
const cache = new Map();
async function load(name) {
  const [key, ext] = name.split(".");
  let file = await loaders[ext].loadAsync(source(name));
  if (ext === "glb") {
    file.scene.userData.animations = file.animations;
    file = file.scene;
    file.updateMatrixWorld();
  } else {
    file.userData.shared = true;
    if (ext === "hdr") file.mapping = T.EquirectangularReflectionMapping;
    else {
      if (key === "sprays") file.flipY = false;
      file.colorSpace = key.includes("nor") ? T.NoColorSpace : T.SRGBColorSpace;
      file.wrapS = file.wrapT = T.RepeatWrapping;
      file.anisotropy = 4;
    }
  }
  art[
    ext === "webp" && ["rock_07", "fern_02"].includes(key) ? key + "Map" : key
  ] = file;
}
export function fleetModels(id) {
  if (id === BLENDER_APEX_ID) return ["solstice_blender", "solstice_tire"];
  return [
    "vx_car_" + String(id).padStart(2, "0"),
    "vx_wheel_" +
      (formula(id)
        ? "formula"
        : tall(id)
          ? "utility"
          : id >= 21
            ? "luxury"
            : "sport"),
  ];
}
export function detailWheelModel(id) {
  return id === BLENDER_APEX_ID || id == null
    ? null
    : fleetModels(id)[1] + "_detail";
}
const vehicleFiles = (ids, quality) => {
  const list = ids.flatMap((id) => fleetModels(id).map((key) => key + ".glb"));
  const detail = quality >= 2 && detailWheelModel(ids[0]);
  if (detail) list.push(detail + ".glb");
  return [...new Set(list)];
};
const garage = ["studio.hdr", "concept.glb"];
function request(name) {
  if (!cache.has(name)) {
    cache.set(
      name,
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("Timeout")), 18000);
        load(name)
          .then(resolve, reject)
          .finally(() => clearTimeout(timer));
      }).catch((e) => {
        // Don't hammer a missing optional asset during this Play session.
        console.warn("Using fallback for " + name, e.message);
      }),
    );
  }
  return cache.get(name);
}
export function prepareVehicles(ids, quality = 3) {
  return Promise.all(vehicleFiles(ids, quality).map(request));
}
export async function prepare(
  id,
  progress,
  cars = [],
  quality = 3,
  open = false,
  free = false,
) {
  const list =
    id === undefined
      ? [...garage, ...vehicleFiles(cars, quality)]
      : [
          "sky.webp",
          "asphalt_02Diffuse.webp",
          "asphalt_02nor_gl.webp",
          ...vehicleFiles(cars, quality),
        ];
  if (open) list.push("walkers.glb");
  if (open || free || id === 7)
    list.push(
      "vx_bird.glb",
      "vx_monkey.glb",
      "vx_log.glb",
      "vx_tree.glb",
      "vx_fallen_tree.glb",
    );
  if ([1, 2, 3, 5, 6, 7].includes(id))
    list.push(
      "rock_07.glb",
      "rock_07.webp",
      "rock_face_03Diffuse.webp",
      "sparse_grassDiffuse.webp",
    );
  if ([2, 6, 7].includes(id))
    list.push(
      "alps.webp",
      "conifers.webp",
      "sprays.webp",
      "woodland.glb",
      "mixedforest.webp",
      "fern_02.glb",
      "fern_02.webp",
      "fir_tree_01.webp",
      "bark.webp",
      "gravel_roadDiffuse.webp",
    );
  if ([2, 3, 6, 7].includes(id)) list.push("vx_forest.glb");
  if ([2, 6, 7].includes(id)) list.push("vx_granite.webp");
  if ([2, 6, 7].includes(id) && quality >= 2) list.push("vx_forest_detail.glb");
  if (id === 6) list.push("himalaya.webp");
  if (!open && (id === 2 || id === 6))
    list.push(
      "vx_mountain_" +
        (id === 2 ? "alpine" : "himalaya") +
        (quality < 2 ? "_low" : "") +
        ".glb",
    );
  let n = 0;
  progress(0, "Preparing graphics");
  await Promise.all(
    list.map(async (name) => {
      await request(name);
      progress(
        ++n / (list.length + 1),
        name.split(".")[0].replaceAll("_", " "),
      );
    }),
  );
}
