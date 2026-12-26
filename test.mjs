import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { track, nextTrack } from "./src/track.js";
import { Race } from "./src/race.js";
import { cars, defaults, stats, reward, load, key } from "./src/data.js";
import { ValleyDrive } from "./src/valley-drive.js";
import { valleyRoute } from "./src/valley-route.js";

function glb(name) {
  const file = readFileSync(new URL("./public/art/" + name, import.meta.url));
  assert.equal(file.readUInt32LE(0), 0x46546c67);
  assert.equal(file.readUInt32LE(4), 2);
  const jsonLength = file.readUInt32LE(12);
  return JSON.parse(file.toString("utf8", 20, 20 + jsonLength));
}

for (const [file, maxMeshes] of [
  ["vx_bird.glb", 15],
  ["vx_monkey.glb", 22],
  ["vx_tree.glb", 6],
  ["vx_fallen_tree.glb", 4],
  ["vx_log.glb", 3],
]) {
  const model = glb(file);
  assert(
    model.meshes.length <= maxMeshes,
    file + " should stay instancing-friendly",
  );
  assert(
    statSync(new URL("./public/art/" + file, import.meta.url)).size < 1024 ** 2,
  );
}
assert(
  glb("vx_bird.glb").animations.some((clip) => clip.name.includes("Bird_Flap")),
);
assert(
  glb("vx_monkey.glb").animations.some((clip) =>
    clip.name.includes("Macaque_Leap"),
  ),
);
for (const [file, names] of [
  ["vx_bird.glb", ["Wing_L", "Wing_R"]],
  ["vx_monkey.glb", ["Arm_L", "Arm_R"]],
  ["vx_tree.glb", ["PineTreeRoot"]],
  ["vx_fallen_tree.glb", ["FallenTreeRoot"]],
]) {
  const nodes = glb(file).nodes.map((node) => node.name);
  for (const name of names)
    assert(nodes.includes(name), file + " missing " + name);
}
let p = defaults(),
  completed = 0;
for (let i = 0; i < 8; i++) {
  let t = track(i);
  assert.ok(t.world(t.len).distanceTo(t.world(0)) < 0.001);
  for (let m of [0, 1, 2])
    for (let hz of [30, 60, 120]) {
      let r = new Race(t, m, 2, [0, 1, 3][[30, 60, 120].indexOf(hz)], 7, p);
      let step = 1 / hz;
      while (!r.done && r.clock < (i === 7 ? 1200 : 200)) {
        let c = r.me,
          k = t.curveAt(c.s + 6);
        r.step(step, {
          gas: true,
          steer: Math.max(
            -1,
            Math.min(
              1,
              -c.x * 0.25 -
                c.side * 0.11 -
                (k * c.v * c.v) / 115 +
                (m === 2 ? 0.95 * Math.sin(r.clock * 2.3) : 0),
            ),
          ),
          hand: m === 2 && Math.sin(r.clock * 2.3) > 0.15,
          boost: r.clock % 11 < 2,
        });
        for (let b of r.all) {
          assert.ok(Number.isFinite(b.v) && Math.abs(b.x) <= 8.751);
          assert.ok(b.v < 130);
        }
      }
      assert.equal(r.done, true);
      assert.equal(r.me.cp, r.laps * 3);
      assert.ok(r.best > 0);
      if (m === 2) assert.ok(r.score > 0);
      let xp = p.xp,
        cash = p.cash;
      reward(p, r);
      assert.ok(p.xp > xp && p.cash > cash);
      if (m === 1) assert.ok(p.records[i].trace.length > 10);
      if (hz === 60)
        console.log(
          i,
          m,
          "time",
          r.clock.toFixed(2),
          "place",
          r.pos,
          "contacts",
          r.hits,
          "drift",
          r.score,
        );
      completed++;
    }
}
for (let id = 0; id < cars.length; id++) {
  let a = stats(id),
    b = stats(id, [1, 1, 1, 1, 1, 1]);
  for (let k of ["max", "a", "h", "b", "g", "n"]) assert.ok(b[k] > a[k]);
}
let r = new Race(track(0), 1, 1, 1, 0, p);
let drive = (sec, cmd) => {
  for (let i = 0; i < sec * 120; i++) r.step(1 / 120, cmd);
};
drive(6, { gas: true });
assert.ok(r.me.v > 25);
drive(1, { gas: true, boost: true });
assert.ok(r.me.boost && r.me.nitro < r.me.spec.n - 0.9);
drive(4, { gas: true, steer: 1 });
assert.ok(r.hits > 0);
r.reset();
assert.equal(r.me.x, 0);
drive(2, { brake: true });
assert.ok(r.me.v < 0);
global.localStorage = { getItem: () => "{bad" };
assert.deepEqual(load(), defaults());
console.log(
  completed,
  "races passed, upgrades, barrier, reset, reverse, nitro and corrupt JSON checks passed",
);
let legacy = defaults();
legacy.version = 1;
legacy.styles.length = 8;
legacy.car = 3;
legacy.owned = [0, 3];
legacy.cash = 7890;
global.localStorage = { getItem: () => JSON.stringify(legacy) };
const migrated = load();
assert.equal(migrated.styles.length, cars.length);
assert.equal(migrated.cash, 7890);
assert.equal(migrated.car, 3);
assert(migrated.owned.includes(3));
const speeds = new Set();
for (let i = 0; i < cars.length; i++) {
  const simulate = (weather) => {
    const event = new Race(
      track(2),
      3,
      1,
      1,
      0,
      { ...p, car: i },
      { Weather: weather },
    );
    for (let j = 0; j < 420; j++) event.step(1 / 120, { gas: true, steer: 0 });
    return event.me.v;
  };
  let dry = simulate(0);
  speeds.add(dry.toFixed(2));
  assert(simulate(5) < dry);
}
assert.equal(speeds.size, cars.length - 1); // Apex intentionally shares SV spec.
assert.equal(cars.length, 30);
assert.equal(cars[25][10], 0);
assert(defaults().owned.includes(25));
const { name: oldName, ...oldSpec } = stats(8),
  { name: newName, ...newSpec } = stats(25);
assert.notEqual(oldName, newName);
assert.deepEqual(oldSpec, newSpec);
for (const version of [2, 3]) {
  const source = defaults();
  source.version = version;
  source.styles.length = version === 2 ? 25 : 26;
  source.car = version === 2 ? 8 : 25;
  source.owned = version === 2 ? [0, 8, 18] : [0, 8, 18, 25];
  source.cash = 1842;
  source.styles[8].paint = 11;
  source.styles[8].u[0] = 3;
  source.settings.Quality = 0;
  source.records = { 2: { best: 18 } };
  source.history = [{ car: 8, note: "legacy" }];
  if (version === 3) source.styles[25].paint = 9;
  global.localStorage = { getItem: () => JSON.stringify(source) };
  const next = load();
  assert.equal(next.version, 3);
  assert.equal(next.styles.length, 30);
  assert.equal(next.cash, 1842);
  assert.equal(next.car, source.car);
  assert(next.owned.includes(18) && next.owned.includes(25));
  assert.equal(next.styles[8].paint, 11);
  assert.equal(next.styles[8].u[0], 3);
  assert.equal(next.settings.Quality, 0);
  assert.deepEqual(next.records, source.records);
  assert.deepEqual(next.history, source.history);
  if (version === 3) assert.equal(next.styles[25].paint, 9);
}
let profile = defaults();
assert.equal(profile.settings.AutoCircuit, 1);
const optOut = defaults();
optOut.settings.AutoCircuit = 0;
global.localStorage = { getItem: () => JSON.stringify(optOut) };
assert.equal(load().settings.AutoCircuit, 0);
assert.equal(nextTrack(2, 7, false), 2);
assert.equal(nextTrack(2, 7, true), 3);
assert.equal(nextTrack(6, 7, true), 0);
const scenicRoute = valleyRoute();
assert.equal(scenicRoute.length, 15000);
assert.ok(Math.abs(scenicRoute.curve.getLength() - 15000) < 1);
assert.ok(scenicRoute.at(0).distanceTo(scenicRoute.at(15000)) < 0.001);
const openDrive = new ValleyDrive(profile);
assert(openDrive.onRoute(0, openDrive.route.at(0).z));
assert(openDrive.scenery.some((item) => item.type === "heroTree"));
assert(openDrive.scenery.some((item) => item.type === "log"));
assert(openDrive.scenery.some((item) => item.type === "fallen"));
assert(openDrive.monkeyStops.length > 10);
assert(openDrive.ponds.length > 5);
const log = openDrive.scenery.find((item) => item.type === "log");
openDrive.heading = log.angle - Math.PI / 2;
openDrive.X = log.x - Math.sin(openDrive.heading) * 4;
openDrive.Z = log.z - Math.cos(openDrive.heading) * 4;
openDrive.me.v = 12;
openDrive.step(0.25, {});
assert(openDrive.hits > 0 && openDrive.hp < 100);
assert.equal(openDrive.sound, "log");
assert.equal(log.fell, undefined);
let resetLap = new Race(track(2), 1, 1, 1, 0, profile);
resetLap.reset();
while (!resetLap.done && resetLap.clock < 150)
  resetLap.step(1 / 60, { gas: true, steer: 0 });
assert(resetLap.done);
reward(profile, resetLap);
assert(!profile.records[2]);
console.log(
  "8/25/26-slot migration, 30 launches, snow grip and invalid time checks passed",
);

assert.equal(track(7).len, 15000);
for (let id = 0; id < 8; id++) {
  const r = new Race(track(id), 3, 1, 1, 0, defaults());
  assert(r.obstacles.length);
  for (const o of r.obstacles) {
    for (const hit of [true, false]) {
      r.clock = 20;
      r.impact = 0;
      r.hits = 0;
      Object.assign(r.me, {
        s: o.s - 7,
        v: 40,
        x: hit ? o.x : -Math.sign(o.x) * 4,
        side: 0,
        slide: 0,
        steer: 0,
      });
      for (let i = 0; i < 40; i++) r.step(1 / 120, { gas: true, steer: 0 });
      assert.equal(r.hits, Number(hit));
      assert.equal(r.me.s < o.s, hit);
    }
  }
}
console.log(
  "Free Drive obstruction and bypass tests passed on all eight tracks",
);

import { Scene, Group, Vector3 } from "three";
import { createValleyWildlife } from "./src/valley-wildlife.js";
{
  const scene = new Scene(),
    a = new Vector3(10, 6, 70),
    b = new Vector3(-10, 6, 70);
  const tick = createValleyWildlife(
    scene,
    new Group(),
    new Group(),
    [{ id: 0, a, b }],
    1,
  );
  const bird = scene.getObjectByName("Free-drive bird"),
    monkey = scene.getObjectByName("Free-drive macaque");
  let crossed = false,
    prev = -Infinity,
    first = false,
    returned = false;
  for (let i = 0; i < 60; i++) {
    tick({ position: new Vector3() }, 0.1, { X: 0, Z: 0, heading: 0 });
    if (bird.visible) {
      assert(bird.position.x > prev);
      prev = bird.position.x;
      if (prev > 7) crossed = true;
    } else prev = -Infinity;
    assert(Math.abs(monkey.position.x) <= 10);
    if (monkey.position.distanceTo(b) < 0.001) first = true;
    if (first && monkey.position.distanceTo(a) < 0.001) returned = true;
  }
  assert(crossed && returned);
  console.log("Bird direction and both monkey landings passed");
}
