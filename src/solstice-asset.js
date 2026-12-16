import { finishCoat, surfaceFinish } from "./vehicle-materials.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

function name(m) {
  return (m?.name || "").toLowerCase();
}
function transfer(root, asset, materialFor, hideWing = false, cabin = true) {
  const parts = [],
    batches = new Map();
  const put = (geom, mat, label) => {
    const copy = new T.Mesh(geom, mat);
    copy.name = label;
    copy.castShadow = ![].concat(mat).some((v) => v.transparent);
    root.add(copy);
    parts.push(copy);
  };
  asset.updateMatrixWorld(true);
  asset.traverse((node) => {
    if (!node.isMesh || !node.geometry?.attributes.position) return;
    if (
      hideWing &&
      /vx_stock_wing|stock_wing|factory_spoiler|rear_active_spoiler|^spoiler_/.test(
        node.name.toLowerCase(),
      )
    )
      return;
    if (!cabin && name(node.material).startsWith("cabin_")) return;
    const orig = node.geometry;
    const mat = Array.isArray(node.material)
      ? node.material.map(materialFor)
      : materialFor(node.material);
    if (Array.isArray(mat) || mat.map || mat.normalMap || mat.alphaMap) {
      put(orig.clone().applyMatrix4(node.matrixWorld), mat, node.name);
      return;
    }
    const g = (orig.index ? orig.toNonIndexed() : orig.clone()).applyMatrix4(
      node.matrixWorld,
    );
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const attr of Object.keys(g.attributes))
      if (attr !== "position" && attr !== "normal") g.deleteAttribute(attr);
    g.clearGroups();
    const set = batches.get(mat) ?? [];
    set.push(g);
    batches.set(mat, set);
  });
  for (const [mat, arr] of batches) {
    const merged = arr.length === 1 ? arr[0] : mergeGeometries(arr);
    if (merged) {
      if (arr.length > 1) arr.forEach((g) => g.dispose());
      put(merged, mat, mat.name || "Blender geometry");
    } else arr.forEach((g) => put(g, mat, mat.name || "Blender geometry"));
  }
  return parts;
}
function stripes(root, panels, material, length) {
  if (!panels.length) return;
  const ray = new T.Raycaster(),
    origin = new T.Vector3(),
    down = new T.Vector3(0, -1, 0);
  const xyz = [],
    idx = [];
  root.updateMatrixWorld(true);
  for (const side of [-1, 1]) {
    let previous = -1,
      lastY = 0;
    for (let i = 0; i <= 70; i++) {
      const z = -length * 0.5 + (length * i) / 70;
      const hits = [0.028, 0.138].map((u) => {
        origin.set(side * u, 2.75, z);
        ray.set(origin, down);
        return ray.intersectObjects(panels, false)[0]?.point;
      });
      if (hits.some((v) => !v)) {
        previous = -1;
        continue;
      }
      const y = (hits[0].y + hits[1].y) * 0.5,
        a = xyz.length / 3;
      for (const p of hits) xyz.push(p.x, p.y + 0.0048, p.z);
      if (previous >= 0 && Math.abs(lastY - y) < 0.087)
        idx.push(previous, a, previous + 1, a, a + 1, previous + 1);
      previous = a;
      lastY = y;
    }
  }
  if (!idx.length) return;
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  material.side = T.DoubleSide;
  root.add(new T.Mesh(geo, material));
}
export function mountBlenderSolstice(
  body,
  asset,
  palette,
  style,
  { apex = false, length = 4.52, detail = false } = {},
) {
  const model = new T.Group(),
    copies = new Map();
  model.name = apex ? "Blender Solstice body" : "Blender fleet body";
  // The authored painted skin contains mirrored single-sided panels. Their
  // backfaces must render from either garage camera side rather than expose
  // the graphite undertray through the body.
  palette.paint.side = T.DoubleSide;
  // The Blender material carries intentional soft specular and clearcoat.
  // Retain its authored finish, not the legacy procedural body's glossy coat.
  let original = null;
  asset.traverse((node) => {
    for (const m of [].concat(node.material || [])) {
      if (!original && /^body_?paint|^vx_paint|^paintwork/.test(name(m)))
        original = m;
    }
  });
  if (original) {
    if (apex && (style.paint == null || style.paint === 2) && original.color)
      palette.paint.color.copy(original.color);
  }
  finishCoat(palette.paint, original, style, detail, apex);
  const map = (m) => {
    const n = name(m);
    if (/^vx_paint|^body_?paint|^paintwork/.test(n)) return palette.paint;
    if (/^vx_(head|drl).*emit|^vx_headlamp_led|^headlamp_led_white/.test(n))
      return palette.led;
    if (/^vx_tail.*emit|^vx_taillamp_led|^taillamp_led_red/.test(n))
      return palette.tail;
    if (!copies.has(m)) {
      const next = surfaceFinish(m?.clone?.() ?? palette.dark.clone(), n);
      if (detail && n.startsWith("glass_window_")) {
        next.transparent = true;
        next.opacity = 0.62;
        next.depthWrite = false;
        next.forceSinglePass = true;
      }
      if (/^orangeshade|^vx_paintshade|^paintfold/.test(n)) {
        next.color.copy(palette.paint.color).multiplyScalar(0.78);
        next.metalness = palette.paint.metalness;
        next.roughness = palette.paint.roughness + 0.065;
        next.envMapIntensity = palette.paint.envMapIntensity;
      }
      for (const value of Object.values(next))
        if (value?.isTexture) value.userData.shared = true;
      copies.set(m, next);
    }
    return copies.get(m);
  };
  const parts = transfer(
    model,
    asset,
    map,
    style.wing === 2 || style.wing === 0,
    detail,
  );
  if (!parts.length) return false;
  body.add(model);
  if (style.stripe)
    stripes(
      model,
      parts.filter((p) => [].concat(p.material).includes(palette.paint)),
      palette.accent,
      length,
    );
  return true;
}
export function mountBlenderWheel(
  wheel,
  asset,
  side,
  palette,
  style,
  { apex = false, radius = 0.37 } = {},
) {
  const model = new T.Group(),
    copies = new Map();
  model.name = apex ? "Blender Solstice wheel" : "Blender fleet wheel";
  const map = (m) => {
    if (
      /^(vx_(rim|wheel_metal)|rim|wheelrim|wheel_(spoke|alloy)|alloy)/.test(
        name(m),
      ) &&
      (style.wheel || style.rim)
    )
      return style.wheel
        ? palette.rim
        : style.rim === 1
          ? palette.silver
          : palette.graphite;
    if (!copies.has(m))
      copies.set(
        m,
        surfaceFinish(m?.clone?.() ?? palette.dark.clone(), name(m)),
      );
    return copies.get(m);
  };
  if (!transfer(model, asset, map).length) return false;
  if (!apex) model.scale.setScalar(radius / 0.37);
  if (side < 0) model.rotation.y = Math.PI;
  wheel.add(model);
  return true;
}
