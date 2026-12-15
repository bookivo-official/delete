import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const UP = new T.Vector3(0, 1, 0),
  TAU = 2 * Math.PI;
const smooth = (a, b, x) => {
  const t = T.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const palettes = [
  [0x303844, 0x465564, 0x9ca9ac, 0x538397, 0x252b31, 0xc7a276], // mountain jay
  [0x3f3a30, 0x534535, 0xb0a17e, 0x807052, 0x2d2925, 0xbd8b53], // rock thrush
  [0x354544, 0x54655e, 0x9da492, 0x7b9385, 0x232b28, 0xb89d7a], // grey woodland bird
];
const sizes = [1, 2, 3, 4, 5],
  pick = (q) => sizes[T.MathUtils.clamp(q | 0, 0, 4)];
const materials = new Map();
function paintMaterial(eco) {
  if (!materials.has(eco))
    materials.set(
      eco,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
  return materials.get(eco);
}
function paint(geometry, color) {
  const rgb = new T.Color(color),
    a = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) rgb.toArray(a, i);
  geometry.setAttribute("color", new T.BufferAttribute(a, 3));
  return geometry;
}
function join(parts) {
  const result = mergeGeometries(parts);
  parts.forEach((geo) => geo.dispose());
  return result;
}
function ball(x, y, z, rx, ry, rz, color, eco) {
  return paint(
    new T.SphereGeometry(1, eco ? 8 : 14, eco ? 5 : 8)
      .scale(rx, ry, rz)
      .translate(x, y, z),
    color,
  );
}
function cone(x, y, z, s, len, color, eco) {
  return paint(
    new T.ConeGeometry(s, len, eco ? 5 : 8)
      .rotateX(Math.PI / 2)
      .translate(x, y, z),
    color,
  );
}
function segment(a, b, r, color) {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    d = w.clone().sub(v);
  const q = new T.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const g = new T.CylinderGeometry(r * 0.81, r, d.length(), 5).applyQuaternion(
    q,
  );
  v.lerp(w, 0.5);
  return paint(g.translate(v.x, v.y, v.z), color);
}
function shape(points, triangles, colors) {
  const positions = [],
    rgb = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const c = new T.Color(colors[i / 3]);
    for (let j = 0; j < 3; j++) {
      positions.push(...points[triangles[i + j]]);
      rgb.push(c.r, c.g, c.b);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.computeVertexNormals();
  return geo;
}
function wing(colors, side, outer, eco) {
  const [, cover, bottom, accent, primary] = colors;
  const points = (
    outer
      ? [
          [0, 0, 0.056],
          [0.105, 0.009, 0.036],
          [0.222, -0.011, -0.056],
          [0.194, -0.014, -0.09],
          [0.15, -0.018, -0.103],
          [0.106, -0.018, -0.123],
          [0.061, -0.015, -0.144],
          [0, 0, -0.165],
          [0.077, 0.031, -0.039],
          [0.073, -0.027, -0.043],
        ]
      : [
          [0, 0, 0.077],
          [0.1, 0.016, 0.081],
          [0.214, 0.004, 0.056],
          [0.214, 0, -0.165],
          [0.107, -0.006, -0.153],
          [0, 0, -0.124],
          [0.109, 0.038, -0.023],
          [0.108, -0.031, -0.032],
        ]
  ).map(([x, y, z]) => [x * side, y, z]);
  const rim = outer ? 8 : 6,
    ridge = outer ? 8 : 6,
    belly = ridge + 1;
  const triangles = [],
    shades = [];
  for (let i = 0; i < rim; i++) {
    const j = (i + 1) % rim;
    triangles.push(i, j, ridge, i, belly, j);
    shades.push(
      outer
        ? i === 1 || i === 2
          ? accent
          : primary
        : i === 1 || i === 2
          ? accent
          : cover,
      bottom,
    );
  }
  const shell = shape(points, triangles, shades);
  if (!outer || eco) return shell;
  // Thin tapered feather grooves split the outer tip silhouette without decals.
  const p = [],
    idx = [],
    col = [];
  for (let i = 3; i <= 6; i++) {
    const [x, y, z] = points[i],
      n = p.length;
    p.push(
      [x, y + 0.001, z + 0.004],
      [x * 0.964, y + 0.001, z + 0.009],
      [x * 0.44, 0.02, -0.041],
    );
    idx.push(n, n + 1, n + 2);
    col.push(cover);
  }
  const detail = shape(p, idx, col);
  // Both panels have identical non-indexed shading attributes.
  return join([shell, detail]);
}
function bird(scene, quality, index) {
  const eco = quality < 2,
    palette = palettes[index % palettes.length];
  const [back, cover, belly, accent, dark, beak] = palette;
  const top = new T.Group(),
    dress = new T.Group(),
    feet = new T.Group();
  top.name = "forest-bird";
  top.visible = false;
  dress.name = "forest-bird-pitch";
  top.add(dress);
  dress.add(feet);
  const mat = paintMaterial(eco),
    add = (root, geo) => {
      // All part vertices already have colors and normals, no textures needed.
      const mesh = new T.Mesh(geo, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      root.add(mesh);
      return mesh;
    };
  const body = [
    ball(0, 0, 0, 0.081, 0.075, 0.148, back, eco),
    ball(0, -0.03, 0.034, 0.067, 0.052, 0.1, belly, eco),
    ball(0, 0.026, 0.12, 0.054, 0.052, 0.066, cover, eco),
    ball(0, 0.034, 0.155, 0.045, 0.032, 0.036, back, eco),
    cone(0, 0.028, 0.195, 0.015, 0.061, beak, eco),
  ];
  for (const side of [-1, 1]) {
    body.push(ball(side * 0.043, 0.051, 0.138, 0.012, 0.013, 0.014, dark, eco));
    if (!eco)
      body.push(
        ball(side * 0.051, 0.055, 0.142, 0.0045, 0.0045, 0.005, 0xe9ede6, eco),
      );
  }
  add(dress, join(body));
  const tail = new T.Group();
  tail.position.set(0, 0.01, -0.109);
  dress.add(tail);
  add(
    tail,
    shape(
      [
        [-0.026, 0, 0],
        [0.026, 0, 0],
        [0.065, -0.014, -0.171],
        [0.023, -0.021, -0.202],
        [-0.023, -0.021, -0.202],
        [-0.065, -0.014, -0.171],
        [0, 0.012, -0.138],
      ],
      [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6],
      [accent, cover, dark, cover, dark, cover],
    ),
  );
  const legs = [];
  for (const side of [-1, 1]) {
    const x = side * 0.031;
    legs.push(segment([x, -0.025, 0.023], [x, -0.104, 0.017], 0.01, dark));
    legs.push(segment([x, -0.104, 0.017], [x, -0.118, 0.049], 0.006, beak));
    if (!eco) {
      legs.push(
        segment(
          [x, -0.109, 0.022],
          [x + side * 0.013, -0.119, 0.041],
          0.004,
          beak,
        ),
      );
    }
  }
  add(feet, join(legs));
  const wings = [];
  for (const side of [-1, 1]) {
    const pivot = new T.Group(),
      wrist = new T.Group();
    pivot.name = "forest-bird-wing";
    wrist.name = "forest-bird-wingtip";
    pivot.position.set(side * 0.052, 0.011, 0.034);
    dress.add(pivot);
    add(pivot, wing(palette, side, false, eco));
    wrist.position.x = side * 0.214;
    pivot.add(wrist);
    add(wrist, wing(palette, side, true, eco));
    wings.push({ pivot, wrist, side });
  }
  scene.add(top);
  return {
    top,
    dress,
    tail,
    feet,
    wings,
    stop: null,
    phase: 0,
    tick: 0,
    seed: index * 1.638,
    a: new T.Vector3(),
    b: new T.Vector3(),
    p1: new T.Vector3(),
    p2: new T.Vector3(),
    point: new T.Vector3(),
    dir: new T.Vector3(),
    duration: 3,
    landing: 1.7,
    rest: 0,
    turns: 0,
  };
}
function finite(p) {
  return (
    p?.isVector3 &&
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    Number.isFinite(p.z)
  );
}
function path(b, t, dir = false) {
  const s = 1 - t,
    result = dir ? b.dir : b.point;
  if (dir)
    result
      .copy(b.p1)
      .sub(b.a)
      .multiplyScalar(3 * s * s)
      .addScaledVector(b.p2, 6 * s * t)
      .addScaledVector(b.p1, -6 * s * t)
      .addScaledVector(b.b, 3 * t * t)
      .addScaledVector(b.p2, -3 * t * t);
  else
    result
      .copy(b.a)
      .multiplyScalar(s * s * s)
      .addScaledVector(b.p1, 3 * s * s * t)
      .addScaledVector(b.p2, 3 * s * t * t)
      .addScaledVector(b.b, t * t * t);
  return result;
}
function turnTo(b, yaw, dt) {
  const prev = b.top.rotation.y;
  b.top.rotation.y +=
    Math.atan2(Math.sin(yaw - prev), Math.cos(yaw - prev)) *
    Math.min(1, dt * 8);
}
function flap(b, t, now, perched) {
  const landing = smooth(0.79, 0.995, t),
    launch = 1 - smooth(0.08, 0.28, t);
  const glide = (0.5 + 0.5 * Math.sin(b.seed + now * 1.7)) * 0.54;
  const speed = launch + landing > 0.38 ? 7.1 : 5.7;
  const oscillation = Math.sin((now * speed + b.seed) * TAU);
  const amp = Math.max(launch * 0.88, landing * 0.89, 0.27 + glide * 0.33);
  const folded = perched ? 1 : smooth(0.978, 1, t);
  for (const { pivot, wrist, side } of b.wings) {
    pivot.rotation.z =
      side * ((oscillation * amp + 0.04) * (1 - folded) - 0.44 * folded);
    pivot.rotation.y =
      side * (-(0.1 + landing * 0.28) * (1 - folded) + 1.36 * folded);
    wrist.rotation.z =
      side *
      (Math.sin((now * speed + b.seed - 0.147) * TAU) *
        amp *
        0.66 *
        (1 - folded) -
        0.27 * folded);
    wrist.rotation.y =
      side * ((0.11 - landing * 0.2) * (1 - folded) + 0.79 * folded);
  }
  b.feet.rotation.x = perched
    ? 0
    : T.MathUtils.lerp(
        -1.43,
        -0.1,
        Math.max(1 - smooth(0.0, 0.16, t), landing),
      );
  b.tail.rotation.x = perched
    ? 0.21 + Math.sin(now * 1.7 + b.seed) * 0.03
    : 0.06 + landing * 0.3 - oscillation * 0.038;
}
function launch(b) {
  const distance = b.a.distanceTo(b.b);
  b.duration = T.MathUtils.clamp(distance / 7.0 + 0.46, 1.52, 4.96);
  const lift = T.MathUtils.clamp(distance * 0.078, 1.14, 3.2);
  b.p1.copy(b.a).lerp(b.b, 0.245);
  b.p1.y += lift;
  b.p2.copy(b.a).lerp(b.b, 0.752);
  b.p2.y += lift * 0.82;
  b.phase = 1;
  b.tick = 0;
}
function place(b, stop, camera, now) {
  b.stop = stop;
  b.phase = 0;
  b.tick = 0;
  b.turns = 0;
  const aa = stop.a.distanceToSquared(camera.position),
    bb = stop.b.distanceToSquared(camera.position);
  b.a.copy(aa < bb ? stop.a : stop.b);
  b.b.copy(aa < bb ? stop.b : stop.a);
  // Anchor position supplied by the forest; raise only the bird's belly above its feet.
  b.a.y += 0.108;
  b.b.y += 0.108;
  b.rest = 0.24 + indexNoise(stop.id, b.seed, now) * 0.41;
  b.top.visible = true;
  b.top.position.copy(b.a);
  b.top.rotation.y = Math.atan2(b.b.x - b.a.x, b.b.z - b.a.z);
  b.dress.rotation.x = 0;
  b.top.scale.setScalar(0.92 + Math.cos(b.seed) * 0.12);
  flap(b, 0, now, true);
}
function indexNoise(i, seed, now) {
  const v = Math.sin(1.71 * i + seed * 5.23 + now * 2.847) * 45347.13;
  return v - Math.floor(v);
}

export function createBirds(scene, stops = [], quality = 2) {
  const stations = (Array.isArray(stops) ? stops : []).filter((s) => {
    if (!finite(s?.a) || !finite(s?.b)) return false;
    const d = s.a.distanceToSquared(s.b);
    return d >= 9 && d <= 3600;
  });
  if (!stations.length) return () => {};
  const group = Array.from(
    { length: Math.min(stations.length, pick(quality)) },
    (_, i) => bird(scene, quality, i),
  );
  const aim = new T.Vector3(),
    delta = new T.Vector3();
  const recent = new Map();
  let now = 0,
    spawnClock = 0;
  const choose = (cam) => {
    let winner = null,
      high = -Infinity;
    cam.getWorldDirection(aim);
    for (const s of stations) {
      if (group.some((b) => b.stop === s) || now - (recent.get(s) ?? -20) < 3.1)
        continue;
      const midpoint = delta.copy(s.a).lerp(s.b, 0.5).sub(cam.position);
      const distance = midpoint.length();
      if (distance < 9 || distance > 95) continue;
      const cos = midpoint.dot(aim) / distance;
      if (cos < 0.31) continue;
      const rank =
        cos * 56 -
        Math.abs(distance - 39) * 0.6 +
        indexNoise(s.id, quality, now) * 5;
      if (rank > high) {
        high = rank;
        winner = s;
      }
    }
    return winner;
  };
  return (camera, dt) => {
    if (!camera || !Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 0.09);
    now += step;
    spawnClock -= step;
    const empty = group.find((b) => !b.stop);
    if (empty && spawnClock <= 0) {
      const next = choose(camera);
      if (next) {
        place(empty, next, camera, now);
        spawnClock = quality > 1 ? 0.48 : 0.85;
      } else spawnClock = 0.28;
    }
    for (const b of group) {
      if (!b.stop) continue;
      const d = Math.min(
        b.a.distanceToSquared(camera.position),
        b.b.distanceToSquared(camera.position),
      );
      if (
        d > 111 * 111 ||
        (b.phase === 2 && b.tick > b.landing && b.turns >= 1)
      ) {
        recent.set(b.stop, now);
        b.stop = null;
        b.top.visible = false;
        continue;
      }
      b.tick += step;
      if (b.phase === 1) {
        const t = Math.min(1, b.tick / b.duration);
        // Moderate ease-out on approach, leaving enough ground speed to glide.
        const u = t + Math.sin(Math.PI * t) * 0.045;
        b.top.position.copy(path(b, u));
        const vec = path(b, u, true);
        turnTo(b, Math.atan2(vec.x, vec.z), step);
        const angle = -Math.atan2(vec.y, Math.hypot(vec.x, vec.z));
        const pitch =
          T.MathUtils.clamp(angle, -0.38, 0.34) -
          smooth(0.82, 0.96, t) * 0.29 +
          smooth(0.96, 1, t) * 0.23;
        b.dress.rotation.x +=
          (pitch - b.dress.rotation.x) * Math.min(1, step * 12);
        const sway = Math.sin((now + b.seed) * 5) * 0.045;
        b.dress.rotation.z = sway * (1 - smooth(0.91, 0.997, t));
        flap(b, t, now, false);
        if (t >= 1) {
          b.phase = 2;
          b.tick = 0;
          b.turns++;
          b.landing = 1.2 + indexNoise(b.stop.id, b.seed, now) * 1.4;
          b.dress.rotation.set(0, 0, 0);
        }
      } else {
        b.top.position.copy(b.phase === 0 ? b.a : b.b);
        b.dress.rotation.x = Math.sin(now * 1.85 + b.seed) * 0.028;
        b.dress.rotation.z = 0;
        flap(b, 0, now, true);
        if (b.phase === 0 && b.tick >= b.rest) launch(b);
      }
    }
  };
}

export function createFeaturedBird(scene, stop, q) {
  const b = bird(scene, q, 1);
  b.top.name = "Roadside bird";
  b.top.scale.setScalar(1.75);
  const d = new T.Vector3().subVectors(stop.b, stop.a);
  let now = 0,
    elapsed = 0;
  return (s, dt) => {
    const step = Math.max(0, Math.min(0.15, dt || 0));
    now += step;
    b.top.visible =
      Number.isFinite(s) && s > stop.start - 48 && s < stop.end + 2;
    if (!b.top.visible) {
      elapsed = 0;
      return;
    }
    if (s > stop.start - 33 || elapsed > 0) elapsed += step;
    if (elapsed > 5.8 && s < stop.start - 13) elapsed = 0;
    const u = smooth(0.12, 1.4, elapsed),
      leap = Math.sin(u * Math.PI);
    b.top.position.copy(stop.a).lerp(stop.b, u);
    b.top.position.y += 0.172 + leap * 0.92;
    b.top.rotation.y = Math.atan2(d.x, d.z) + 0.24 * leap;
    b.dress.rotation.x = -Math.cos(u * Math.PI) * leap * 0.15;
    flap(b, u, now, u < 0.005 || u > 0.995);
  };
}
