import * as T from "three";
import { valleyRoute } from "./valley-route.js";
export const SCENIC = 7;
export const names = [
  "Midnight Neon City",
  "Desert Canyon",
  "Alpine Highway",
  "Vice Coast City",
  "Midnight Industrial",
  "Formula International",
  "Himalayan Expedition",
  "Wildwood 15",
];
const shapes = [
  [
    [0, 0],
    [0, 260],
    [85, 350],
    [320, 350],
    [430, 245],
    [400, 155],
    [240, 130],
    [185, -45],
    [75, -100],
  ],
  [
    [0, 0],
    [0, 480],
    [160, 620],
    [480, 470],
    [600, 200],
    [560, -60],
    [400, -120],
    [240, 30],
    [90, -90],
  ],
  [
    [0, 0],
    [40, 230],
    [140, 265],
    [170, 100],
    [285, 85],
    [275, 285],
    [360, 395],
    [490, 265],
    [395, 80],
    [470, -88],
    [320, -165],
    [130, -55],
    [35, -110],
  ],
  [
    [0, 0],
    [-70, 340],
    [50, 540],
    [240, 530],
    [285, 375],
    [465, 305],
    [525, 105],
    [315, -105],
    [200, -25],
    [80, -125],
  ],
  [
    [0, 0],
    [0, 175],
    [100, 250],
    [165, 165],
    [270, 245],
    [370, 180],
    [300, 25],
    [425, -55],
    [340, -165],
    [160, -170],
    [155, -60],
    [55, -100],
  ],
  [
    [0, 0],
    [0, 450],
    [82, 535],
    [181, 454],
    [123, 242],
    [189, 182],
    [302, 250],
    [397, 197],
    [352, 34],
    [477, -101],
    [416, -205],
    [214, -184],
    [87, -279],
    [0, -208],
  ],
  [
    [0, 0],
    [-33, 197],
    [32, 280],
    [162, 230],
    [173, 403],
    [267, 500],
    [490, 335],
    [435, 155],
    [328, 90],
    [511, -90],
    [408, -197],
    [175, -103],
    [69, -139],
  ],
];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  nextTrack = (id, count, enabled = true) => (enabled ? (id + 1) % count : id);
let scenic;
export function track(id) {
  if (id === SCENIC && scenic) return scenic;

  let shape = shapes[id],
    curve =
      id === SCENIC
        ? valleyRoute().curve
        : new T.CatmullRomCurve3(
            shape.map(
              ([x, z], i) =>
                new T.Vector3(
                  x,
                  [0, 7, 27, 12, 0, 2, 43][id] *
                    Math.sin((i * 4 * Math.PI) / shape.length),
                  z,
                ),
            ),
            true,
          );
  if (id !== SCENIC) curve.arcLengthDivisions = 3000;
  let len = id === SCENIC ? 15000 : curve.getLength(),
    N = Math.ceil(len),
    pts = curve.getSpacedPoints(N);
  function at(s) {
    let t = ((((s % len) + len) % len) / len) * N,
      i = Math.floor(t) % N,
      p = pts[i],
      q = pts[i + 1],
      a = Math.atan2(q.x - p.x, q.z - p.z);
    let near = pts[(i + N - 1) % N],
      far = pts[(i + 2) % N];
    let angle0 = Math.atan2(q.x - near.x, q.z - near.z),
      angle1 = Math.atan2(far.x - p.x, far.z - p.z);
    a =
      angle0 +
      (t - i) *
        Math.atan2(Math.sin(angle1 - angle0), Math.cos(angle1 - angle0));
    return {
      x: mix(p.x, q.x, t - i),
      y: mix(p.y, q.y, t - i),
      z: mix(p.z, q.z, t - i),
      a,
      slope: Math.atan(mix((q.y - near.y) * 0.5, (far.y - p.y) * 0.5, t - i)),
    };
  }
  function curveAt(s, l = 12) {
    let da = at(s + l).a - at(s).a;
    return Math.atan2(Math.sin(da), Math.cos(da)) / l;
  }
  function bank(s) {
    if (id === SCENIC) return 0;
    return clamp(curveAt(s - 8, 16) * 2.1, -0.068, 0.068);
  }
  function world(s, x = 0, h = 0) {
    let p = at(s);
    return new T.Vector3(
      p.x - x * Math.cos(p.a),
      p.y +
        (id === SCENIC ? 0.045 : 0) +
        h +
        (Math.abs(x) < 11 ? x * bank(s) : 0),
      p.z + x * Math.sin(p.a),
    );
  }
  let xs = pts.map((p) => p.x),
    zs = pts.map((p) => p.z),
    cx = (Math.max(...xs) + Math.min(...xs)) / 2,
    cz = (Math.max(...zs) + Math.min(...zs)) / 2,
    scale =
      145 /
      Math.max(
        Math.max(...xs) - Math.min(...xs),
        Math.max(...zs) - Math.min(...zs),
      );
  function map(s) {
    let p = at(s);
    return [80 - (p.x - cx) * scale, 80 - (p.z - cz) * scale];
  }
  const course = {
    id,
    len,
    at,
    world,
    curveAt,
    bank,
    map,
    path: Array.from({ length: 160 }, (_, i) =>
      map((i * len) / 160).join(","),
    ).join(" "),
    targets: [1, 1.19, 1.48].map((k) =>
      Math.round((len / [51, 57, 43, 52, 45, 57, 35, 72][id]) * k),
    ),
  };
  if (id === SCENIC) scenic = course;
  return course;
}
