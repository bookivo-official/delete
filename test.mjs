import assert from "node:assert/strict";
import { track } from "./src/track.js";
import { Race } from "./src/race.js";
import { defaults, stats, reward, load, key } from "./src/data.js";
let p = defaults(),
  completed = 0;
for (let i = 0; i < 5; i++) {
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
for (let id = 0; id < 8; id++) {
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
assert.ok(r.me.boost && r.me.nitro < 3.1);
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
