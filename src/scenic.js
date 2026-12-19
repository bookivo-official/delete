import * as T from "three";
import { art } from "./assets.js";
import { ValleyDrive } from "./valley-drive.js";
import { valleyScene } from "./valley-scene.js";
import { createValleyWildlife } from "./valley-wildlife.js";

// Use the same road, rocks and forest as the open world, but keep the timed course clear.
export function scenicCourse(r, p) {
  const land = new ValleyDrive(p);
  land.scenery = land.scenery.filter(
    (o) => !["log", "fallen", "building", "lamp"].includes(o.type),
  );
  land.people = [];
  land.monkeyStops = [];
  land.course = r;
  const w = valleyScene(land, p.settings),
    update = w.update;
  w.update = (cam, state, dt, model) => {
    const pos = state.t.world(state.me.s, state.me.x);
    land.X = pos.x;
    land.Z = pos.z;
    land.heading = state.t.at(state.me.s).a;
    land.clock = state.clock;
    return update(cam, land, dt, model);
  };
  return w;
}

export function installCrossings(world, r, settings) {
  const { scene } = world,
    t = r.t,
    stops = [],
    trees = [];
  for (let s = 98; s < t.len - 38; s += 304) {
    const a = t.world(s, -10.6),
      b = t.world(s + 3, 10.6);
    trees.push(a, b);
    stops.push({
      id: stops.length,
      a: a.clone().add(new T.Vector3(0, 5.8, 0)),
      b: b.clone().add(new T.Vector3(0, 6.4, 0)),
    });
  }
  // Upload only crossings inside the sight distance, including the next lap.
  const batches = [];
  const place = (source, rows) => {
    source?.updateMatrixWorld(true);
    source?.traverse((child) => {
      if (!child.isMesh) return;
      const geo = child.geometry.clone().applyMatrix4(child.matrixWorld);
      const mesh = new T.InstancedMesh(
        geo,
        child.material.clone(),
        rows.length,
      );
      const matrices = rows.map((item) => {
        const dummy = new T.Object3D();
        if (item.isVector3) dummy.position.copy(item);
        else {
          dummy.position.copy(t.world(item.s, item.x, 0.04));
          dummy.rotation.set(
            0,
            t.at(item.s).a + Math.PI / 2,
            t.bank(item.s),
            "YXZ",
          );
        }
        dummy.updateMatrix();
        return dummy.matrix;
      });
      batches.push({ mesh, matrices });
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      scene.add(mesh);
    });
  };
  place(art.vx_tree, trees);
  for (const type of ["log", "fallen"])
    place(
      type === "log" ? art.vx_log : art.vx_fallen_tree,
      r.obstacles.filter((o) => o.type === type),
    );
  const animate = createValleyWildlife(
    scene,
    art.vx_bird,
    art.vx_monkey,
    stops,
    settings.Quality,
  );
  const update = world.update;
  world.update = (cam, state, dt, model) => {
    const p = t.world(state.me.s, state.me.x);
    const radius = settings.Quality < 2 ? 138 : 225;
    for (const { mesh, matrices } of batches) {
      mesh.count = 0;
      for (const m of matrices) {
        const d = Math.hypot(m.elements[12] - p.x, m.elements[14] - p.z);
        if (d < radius) mesh.setMatrixAt(mesh.count++, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
    animate(cam, dt, { X: p.x, Z: p.z, heading: t.at(state.me.s).a });
    return update.call(world, cam, state, dt, model);
  };
}
