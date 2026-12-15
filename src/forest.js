import * as T from "three";
import { createBirds, createFeaturedBird } from "./forest-birds.js";
import { createMonkeys, createFeaturedMonkey } from "./forest-monkeys.js";

const smooth = T.MathUtils.smoothstep;
// A shared road-corridor check keeps every encounter at the same side of the
// road, including where separate parts of a route fold back near one another.
export function forestStops(track, stems) {
  const axis = Array.from({ length: Math.ceil(track.len / 6) }, (_, i) =>
    track.at(i * 6),
  );
  const safe = (x, z, limit = 12.5) =>
    !axis.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < limit * limit);
  const ready = stems
    .filter((p) => p.offset >= 13.65 && p.offset <= 25.6 && p.height >= 7)
    .sort((a, b) => a.s - b.s);
  const branch = (tree, jump) => {
    const road = track.at(tree.s),
      p = tree.p.clone();
    const dx = road.x - p.x,
      dz = road.z - p.z,
      inv = 1 / Math.max(1, Math.hypot(dx, dz));
    const near = jump ? 0.99 : 0.88;
    const height = jump
      ? ([0.56, 0.66, 0.54, 0.56, 0.49, 0.54, 0.53][tree.kind] ?? 0.55)
      : ([0.7, 0.78, 0.68, 0.74, 0.63, 0.68, 0.69][tree.kind] ?? 0.7);
    p.y += tree.height * height;
    return p.add(new T.Vector3(dx * inv * near, 0, dz * inv * near));
  };
  const collect = (jump) => {
    const span = jump ? 89 : 69,
      result = [];
    for (let cell = 0; cell < track.len; cell += span) {
      const side = (Math.floor(cell / span) + (jump ? 1 : 0)) % 2 ? 1 : -1;
      const rows = ready.filter((t) => t.s >= cell && t.s < cell + span);
      let pick = null,
        score = Infinity;
      for (const x of rows)
        for (const y of rows) {
          const ds = y.s - x.s;
          if (
            x.side !== y.side ||
            ds < (jump ? 3.6 : 7) ||
            ds > (jump ? 12.5 : 26)
          )
            continue;
          const a = branch(x, jump),
            b = branch(y, jump);
          const ground = Math.hypot(a.x - b.x, a.z - b.z);
          if (
            ground < (jump ? 3.2 : 7) ||
            ground > (jump ? 10.7 : 26) ||
            Math.abs(a.y - b.y) > (jump ? 3.6 : 7.4)
          )
            continue;
          const distToRoad = T.MathUtils.lerp(x.offset, y.offset, 0.5);
          if (
            ![0, 0.2, 0.4, 0.6, 0.8, 1].every((t) =>
              safe(
                T.MathUtils.lerp(a.x, b.x, t),
                T.MathUtils.lerp(a.z, b.z, t),
              ),
            )
          )
            continue;
          const weight =
            Math.abs(x.s - (cell + (cell === 0 ? (jump ? 35 : 28) : 18))) *
              0.72 +
            Math.abs(ground - (jump ? 6.2 : 13)) +
            Math.abs(distToRoad - 17) * 0.7 +
            (x.side === side ? 0 : 3.8) +
            (jump && x.kind === 1 && y.kind === 1 ? 7 : 0);
          if (weight < score) {
            score = weight;
            pick = { a, b, s: x.s, side: x.side, id: result.length };
          }
        }
      if (pick) result.push(pick);
    }
    return result;
  };
  const leaves = ready.filter((t) => t.kind === 4 || t.kind === 5);
  return {
    birds: collect(false),
    monkeys: track.id === 6 ? collect(true) : [],
    leaves,
  };
}

function leafGeometry() {
  const g = new T.BufferGeometry();
  // Real bent mesh with center vein and asymmetrical lobes.
  const p = [
    [0, 0.01, -0.56],
    [-0.21, 0.075, -0.3],
    [-0.31, 0.053, 0.04],
    [-0.18, 0.065, 0.33],
    [0.008, 0.01, 0.57],
    [0.207, -0.04, 0.32],
    [0.31, -0.05, 0.04],
    [0.205, -0.034, -0.29],
    [0, 0.043, 0.04],
  ];
  const tris = [];
  for (let i = 0; i < 8; i++) tris.push(8, (i + 1) % 8, i);
  g.setAttribute("position", new T.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      [
        0.76, 0.69, 0.31, 0.8, 0.68, 0.36, 0.62, 0.57, 0.31, 0.83, 0.71, 0.45,
        0.7, 0.65, 0.4, 0.91, 0.83, 0.46, 0.95, 0.89, 0.58, 0.89, 0.77, 0.45, 1,
        0.95, 0.61,
      ],
      3,
    ),
  );
  g.setIndex(tris);
  g.computeVertexNormals();
  return g;
}
const PALETTE = [
  0xa4742a, 0xcf9b28, 0xa5a153, 0xcd8c28, 0x94933d, 0x927747,
].map((x) => new T.Color(x));

export function createFallingLeaves(scene, source, quality, settings) {
  if (!source.length || !settings.Particles) return () => {};
  const cap = [18, 26, 40, 56, 70][quality] ?? 40;
  const inst = new T.InstancedMesh(
    leafGeometry(),
    new T.MeshLambertMaterial({
      color: 0xffffff,
      side: T.DoubleSide,
      vertexColors: true,
    }),
    cap,
  );
  inst.name = "Wind-blown leaves";
  inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  inst.count = 0;
  inst.frustumCulled = false;
  scene.add(inst);
  const pool = Array.from({ length: cap }, () => ({
    age: 0,
    life: 0,
    src: null,
    phase: 0,
    w: 0,
    tilt: 0,
    y: 0,
    fall: 0,
    size: 0,
    tint: 0,
  }));
  const o = new T.Object3D();
  const rand = Math.random;
  let near = [],
    check = 1,
    pulse = 0,
    hadSite = false;
  const visibleTo = (camera, t, radius) => {
    const d =
      (t.p.x - camera.position.x) ** 2 + (t.p.z - camera.position.z) ** 2;
    return d < radius * radius && d > 7 * 7;
  };
  const seed = (p, t, seedPhase = false) => {
    p.src = t;
    p.life = 4.2 + rand() * 3.7;
    p.age = seedPhase ? rand() * p.life * 0.87 : 0;
    p.phase = rand() * Math.PI * 2;
    p.w = 0.58 + rand() * 0.64;
    p.tilt = rand() * 4.4;
    p.y = t.height * (0.49 + rand() * 0.18);
    p.fall = Math.max(0.64, p.y / p.life);
    p.size = 0.14 + rand() * (quality ? 0.16 : 0.1);
    p.tint = (rand() * PALETTE.length) | 0;
  };
  return (camera, dt) => {
    const delta = Math.min(0.1, Math.max(0, Number(dt) || 0));
    check += delta;
    if (check > 0.35 || !near.length) {
      check = 0;
      near = source
        .filter((t) => visibleTo(camera, t, quality === 0 ? 91 : 121))
        .sort(
          (a, b) =>
            a.p.distanceToSquared(camera.position) -
            b.p.distanceToSquared(camera.position),
        )
        .slice(0, 10);
    }
    if (near.length && !hadSite) {
      for (let i = 0; i < Math.ceil(cap * 0.91); i++)
        seed(pool[i], near[i % near.length], true);
      pulse = 0;
    }
    hadSite = !!near.length;
    if (near.length && delta) {
      pulse += delta * (quality > 1 ? 8.8 : 4.9);
      while (pulse >= 1) {
        pulse -= 1;
        const slot = pool.find(
          (p) => !p.src || p.age >= p.life || !visibleTo(camera, p.src, 140),
        );
        if (slot) seed(slot, near[(rand() * near.length) | 0]);
      }
    }
    let visible = 0;
    for (const p of pool) {
      if (!p.src || p.age >= p.life) continue;
      p.age += delta;
      if (p.age >= p.life || !visibleTo(camera, p.src, 145)) continue;
      const t = p.age,
        phase = p.phase;
      o.position.copy(p.src.p);
      o.position.x +=
        Math.sin(phase + t * 1.6) * p.w + (phase > 3.14 ? 0.15 : -0.11) * t;
      o.position.y += Math.max(
        0.12,
        p.y - p.fall * t + Math.sin(2.9 * t + phase) * 0.09,
      );
      o.position.z += Math.cos(t * 1.38 + phase) * p.w + t * 0.11;
      o.rotation.set(
        phase + t * (1.7 + p.w),
        Math.sin(t * 3.1 + phase) * 1.45,
        phase * 0.65 + t * p.tilt,
      );
      const fade = 1 - smooth(t, p.life - 0.7, p.life);
      o.scale.setScalar(p.size * fade);
      o.updateMatrix();
      inst.setMatrixAt(visible, o.matrix);
      inst.setColorAt(visible, PALETTE[p.tint]);
      visible++;
    }
    inst.count = visible;
    if (visible) {
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.needsUpdate = true;
    }
  };
}

// Install real lower branch extensions on tree stems so the early encounters
// can be seen below the dense crowns from the standard chase camera.
function featuredPair(scene, track, trees, target, forMonkey) {
  const shelf = 10.67;
  const axis = Array.from({ length: Math.ceil(track.len / 3) }, (_, i) =>
    track.at(i * 3),
  );
  const safe = (p) =>
    !axis.some((r) => (r.x - p.x) ** 2 + (r.z - p.z) ** 2 < 10.2 ** 2);
  const candidates = trees.filter(
    (t) => t.s > target - 17 && t.s < target + 24 && t.offset < 16.9,
  );
  const contact = (t) => {
    const reach = track.world(t.s, t.side * shelf, forMonkey ? 3.45 : 4.05);
    return reach;
  };
  let best = null,
    rank = Infinity;
  for (const a of candidates)
    for (const b of candidates) {
      const ds = b.s - a.s;
      if (
        a.side !== b.side ||
        ds < (forMonkey ? 4.1 : 8) ||
        ds > (forMonkey ? 8.8 : 16)
      )
        continue;
      const low = contact(a),
        high = contact(b);
      if (
        ![0, 0.2, 0.4, 0.6, 0.8, 1].every((x) =>
          safe(low.clone().lerp(high, x)),
        )
      )
        continue;
      if (
        forMonkey &&
        (low.distanceTo(high) > 10.8 || Math.abs(low.y - high.y) > 2)
      )
        continue;
      const cost =
        Math.abs(a.s - target) +
        Math.abs(ds - (forMonkey ? 6 : 12)) * 0.7 +
        (a.offset + b.offset - 24) * 0.95;
      if (cost < rank) {
        rank = cost;
        best = { a: low, b: high, start: a.s, end: b.s, trees: [a, b] };
      }
    }
  if (!best) return null;
  const bark = new T.MeshLambertMaterial({ color: 0x4a3d31 });
  const fork = new T.MeshLambertMaterial({ color: 0x655343 });
  const v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const branch = (a, b, r0, r1, mat) => {
    v.subVectors(b, a);
    const o = new T.Mesh(new T.CylinderGeometry(r1, r0, v.length(), 7), mat);
    o.position.copy(a).lerp(b, 0.5);
    o.quaternion.setFromUnitVectors(up, v.normalize());
    scene.add(o);
  };
  for (const [tree, tip] of [
    [best.trees[0], best.a],
    [best.trees[1], best.b],
  ]) {
    const start = tree.p.clone();
    start.y = tip.y - 0.53;
    const join = start.clone().lerp(tip, 0.64);
    join.y += 0.03;
    const end = tip.clone();
    end.y -= 0.04;
    branch(start, join, 0.14, 0.082, bark);
    branch(join, end, 0.085, 0.041, bark);
    const side = track.at(tree.s).a;
    branch(
      join,
      join
        .clone()
        .lerp(end, 0.58)
        .add(new T.Vector3(0.42 * Math.sin(side), 0.53, 0.42 * Math.cos(side))),
      0.044,
      0.018,
      fork,
    );
  }
  return best;
}

export function createForest(scene, track, trees, settings) {
  if (!settings.Vegetation || !trees.length) return null;
  const q = settings.Quality;
  const stops = forestStops(track, trees);
  if (import.meta.env.DEV) scene.userData.forestTest = stops;
  const birds = createBirds(scene, stops.birds, q);
  const monkeys = createMonkeys(scene, stops.monkeys, q);
  const leaves = createFallingLeaves(scene, stops.leaves, q, settings);
  const showBird = featuredPair(
    scene,
    track,
    trees,
    track.id === 6 ? 58 : 52,
    false,
  );
  const showMonkey =
    track.id === 6 ? featuredPair(scene, track, trees, 96, true) : null;
  if (showBird || showMonkey) {
    // A branch can be in the frustum yet hidden by a nearer alpha crown.
    // Thin just the foreground edge around these two lookouts, retaining
    // their anchor trees and the layered forest behind them.
    const mat = new T.Matrix4();
    const delta = new T.Vector3();
    for (const inst of scene.children) {
      const trees = inst.userData.openingTrees;
      if (!trees) continue;
      let changed = false;
      trees.forEach((tree, i) => {
        if (!tree || tree.offset > 17.9) return;
        const opening = [showBird, showMonkey].find(
          (p) =>
            p &&
            p.trees[0].side === tree.side &&
            tree.s > p.start - 26 &&
            tree.s < p.end + 5,
        );
        if (
          !opening ||
          [showBird, showMonkey].some((p) =>
            p?.trees.some((stem) => stem.p === tree.p),
          )
        )
          return;
        const offset = 19.2 + Math.abs(Math.sin(tree.s * 0.91)) * 2.9;
        delta
          .copy(track.world(tree.s, tree.side * offset))
          .sub(track.world(tree.s, tree.side * tree.offset));
        delta.y = -(offset - tree.offset) * 0.24;
        inst.getMatrixAt(i, mat);
        mat.elements[12] += delta.x;
        mat.elements[13] += delta.y;
        mat.elements[14] += delta.z;
        inst.setMatrixAt(i, mat);
        changed = true;
      });
      delete inst.userData.openingTrees;
      if (changed) {
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
      }
    }
  }
  const birdCue = showBird && createFeaturedBird(scene, showBird, q);
  const monkeyCue = showMonkey && createFeaturedMonkey(scene, showMonkey, q);
  if (import.meta.env.DEV)
    scene.userData.featuredWildlife = { bird: showBird, monkey: showMonkey };
  // Keep climate, racing rules and physics entirely separate from ambience.
  return (camera, dt, race) => {
    const s = race?.me?.s;
    birdCue?.(s, dt);
    monkeyCue?.(s, dt);
    birds(camera, dt);
    monkeys(camera, dt);
    leaves(camera, dt);
  };
}
