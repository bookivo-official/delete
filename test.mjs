import assert from "node:assert/strict";
import { track } from "./src/track.js";
import { Race } from "./src/race.js";
import { cars, defaults, stats, reward, load, key } from "./src/data.js";
let p = defaults(),
  completed = 0;
for (let i = 0; i < 7; i++) {
  let t = track(i);
  assert.ok(t.world(t.len).distanceTo(t.world(0)) < 0.001);
  for (let m of [0, 1, 2])
    for (let hz of [30, 60, 120]) {
      let r = new Race(t, m, 2, [0, 1, 3][[30, 60, 120].indexOf(hz)], 7, p);
      let step = 1 / hz;
      while (!r.done && r.clock < 200) {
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
assert.equal(cars.length, 26);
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
  assert.equal(next.styles.length, 26);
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
let resetLap = new Race(track(2), 1, 1, 1, 0, profile);
resetLap.reset();
while (!resetLap.done && resetLap.clock < 150)
  resetLap.step(1 / 60, { gas: true, steer: 0 });
assert(resetLap.done);
reward(profile, resetLap);
assert(!profile.records[2]);
console.log(
  "8/25/26-slot migration, 26 launches, snow grip and invalid time checks passed",
);
