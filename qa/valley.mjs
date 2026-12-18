import { ValleyDrive, limit } from "../src/valley-drive.js";
import { Race } from "../src/race.js";
import { track } from "../src/track.js";
import { defaults, stats } from "../src/data.js";
import assert from "node:assert/strict";
const p = defaults();
for (let id = 26; id < 30; id++) {
  p.car = id;
  for (let i = 0; i < 3; i++) {
    p.styles[id].preset = i;
    const r = new ValleyDrive(p);
    assert.equal(r.me.spec.max, stats(id, [], i).max);
    assert.equal(new Race(track(1), 0, 1, 1, 10, p).me.spec.max, r.me.spec.max);
    for (let j = 0; j < 180; j++) r.step(1 / 120, { gas: true, steer: 0.35 });
    assert(r.X < -3 && r.Z > -111);
    for (let j = 0; j < 440; j++) r.step(1 / 120, { brake: true });
    assert(r.me.v < 0);
  }
}
for (let i = 0; i < 4; i++) {
  const race = new Race(track(0), 0, 1, 1, 10, p, {
    Mika: i,
    Jett: i,
    Sora: i,
    Rafa: i,
  });
  for (const c of race.all.slice(1, 5))
    assert.equal(c.spec.a, stats(c.id).a + 3 - i);
}
for (let id = 0; id < 30; id++) {
  p.car = id;
  const r = new ValleyDrive(p);
  for (const type of ["lamp", "tree", "person", "rock", "building"]) {
    r.reset();
    const o =
      type === "person" ? r.people[1] : r.scenery.find((q) => q.type === type);
    r.X = o.x;
    r.Z = o.z - (o.d || o.r) - r.me.spec.length / 2 - 0.05;
    r.me.v = 21;
    r.step(1 / 120, {});
    assert.equal(r.sound, type, type + " car " + id);
    assert(r.hp < 100);
    if (!["rock", "building"].includes(type)) assert(o.fell);
  }
  r.reset();
  for (let j = 0; j < 50 && r.hp > 1; j++) {
    r.cooldown = 0;
    r.Z = limit - 0.02;
    r.me.v = 42;
    r.step(1 / 120, {});
  }
  assert.equal(r.hp, 1);
  assert(r.lost && r.burn > 0);
  for (let j = 0; j < 365; j++) r.step(1 / 120, {});
  assert.equal(r.hp, 0);
  assert.equal(r.sound, "blast");
  r.reset();
  assert(r.hp === 100 && !r.lost && !r.damage.length);
}
console.log(
  "PASS: 30 cars, 5 collision types, boundary, fire, explosion, repair, drive presets and Elite settings",
);
