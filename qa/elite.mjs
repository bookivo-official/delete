import { Race } from "../src/race.js";
import { track } from "../src/track.js";
import { defaults, cars, stats } from "../src/data.js";
import assert from "node:assert/strict";
const t = track(0);
for (let id = 0; id < cars.length; id++) {
  const p = defaults();
  p.car = id;
  for (const Class of [0, 1]) {
    const grid = new Race(t, 0, 2, 1, 10, p, { Class }).all;
    assert.equal(grid.length, 11);
    assert.equal(new Set(grid.map((c) => [c.s, c.x].join())).size, 11);
    for (const [i, c] of grid.slice(1).entries()) {
      assert.equal(c.elite, i < 4);
      assert.deepEqual(c.spec, stats(c.id, i < 4 ? Array(6).fill(3) : []));
      if (Class) assert.equal(c.spec.type, cars[id][1]);
    }
    assert.deepEqual(grid[0].spec, stats(id));
  }
}
for (const mode of [1, 2, 3])
  assert.equal(new Race(t, mode, 2, 1, 10, defaults()).all.length, 1);
for (let n = 1; n <= 10; n++)
  assert.equal(new Race(t, 0, 2, 1, n, defaults()).all.length, n + 1);
for (let d of [0, 1, 2, 3]) {
  for (let id = 0; id < 7; id++) {
    const p = defaults();
    p.car = 8;
    if (process.env.UP) p.styles[8].u.fill(3);
    let r = new Race(track(id), 0, 2, d, 10, p);

    for (let f = 0; f < 120 * 160; f++) {
      const c = r.me;
      r.step(1 / 120, {
        gas: true,
        steer: Math.max(
          -1,
          Math.min(
            1,
            -c.x * 0.25 -
              c.side * 0.11 -
              (r.t.curveAt(c.s + 6) * c.v * c.v) / 115,
          ),
        ),
        boost: r.clock % 11 < 2,
      });
      if (r.done) break;
    }
    assert.ok(r.done);
    assert.ok(r.all.every((c) => Number.isFinite(c.s)));
    console.log(
      d,
      id,
      r.pos,
      ...r.all.slice(1).map((c) => Math.round((100 * c.s) / (2 * r.t.len))),
    );
  }
}
