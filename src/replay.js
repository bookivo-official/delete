// Store the final 40 seconds at 10 Hz. Never rewind the live race or its rewards.
const fields = [
  "s",
  "x",
  "v",
  "side",
  "slide",
  "steer",
  "wheel",
  "pitch",
  "tilt",
  "heave",
  "rpm",
];
const flags = ["brake", "boost", "gear", "finish", "dirt"];
export class Replay {
  constructor() {
    this.frames = [];
    this.next = 0;
  }
  record(r) {
    if (r.mode === 3 || r.clock < 0 || (r.clock < this.next && !r.done)) return;
    this.next = r.clock + 0.099;
    this.frames.push({
      clock: r.clock,
      impact: r.impact,
      drifting: r.drifting,
      cars: r.all.map((c) => [...fields, ...flags].map((k) => c[k])),
    });
    if (this.frames.length > 400) this.frames.shift();
  }
  start(r) {
    this.elapsed = this.frames[0].clock;
    this.index = 0;
    this.slow = false;
    this.camera = 0;
    const all = r.all.map((c) => ({ ...c, ignited: true }));
    this.state = { ...r, all, me: all[0] };
  }
  step(dt) {
    this.elapsed += dt * (this.slow ? 0.35 : 1);
    while (this.frames[this.index + 1]?.clock <= this.elapsed) this.index++;
    let a = this.frames[this.index],
      b = this.frames[this.index + 1];
    if (!b) return null;
    let r = this.state,
      t = (this.elapsed - a.clock) / (b.clock - a.clock);
    r.clock = this.elapsed;
    r.impact = a.impact;
    r.drifting = a.drifting;
    r.angle = this.camera;
    r.all.forEach((c, i) => {
      let x = a.cars[i],
        y = b.cars[i];
      fields.forEach((k, j) => (c[k] = x[j] + (y[j] - x[j]) * t));
      flags.forEach((k, j) => (c[k] = x[j + fields.length]));
    });
    return r;
  }
}
