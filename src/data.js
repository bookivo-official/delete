export const cars = [
  ["Vortex S1", "Sport", 268, 11, 1, 1320, 19, 1, 4, 1, 0],
  ["Phantom GT", "Muscle", 284, 13, 0.87, 1640, 18, 0.94, 4.5, 1.2, 1800],
  ["Apex RS", "Track", 278, 12, 1.15, 1150, 22, 1.08, 4.2, 0.95, 3000],
  ["Titan X", "SUV", 252, 10, 0.91, 1960, 20, 1.12, 5, 0.8, 4200],
  ["Spectre V8", "Supercar", 306, 14, 0.99, 1450, 21, 1.03, 4.8, 1.09, 5300],
  ["Inferno R", "Exotic", 318, 16, 1.05, 1250, 23, 0.99, 5.1, 1.12, 6400],
  ["Nemesis Z", "Hypercar", 351, 15, 0.98, 1410, 24, 1.06, 6, 1.03, 7800],
  ["Velocity One", "Elite", 345, 17, 1.13, 1190, 25, 1.1, 5.6, 0.97, 9600],
];
export const modes = ["Circuit", "Time Attack", "Drift Challenge"],
  upgrades = [
    "Engine",
    "Transmission",
    "Brakes",
    "Tires",
    "Suspension",
    "Nitro",
  ],
  paint = [
    "#008cff",
    "#fa321a",
    "#ff7200",
    "#fdd02a",
    "#bd8a37",
    "#93ff00",
    "#00ad69",
    "#00fbe9",
    "#1644ba",
    "#681cd8",
    "#fe2780",
    "#f1f5ff",
    "#a3b2c4",
    "#454952",
    "#151921",
  ];
export function stats(id, u = []) {
  let [name, type, max, a, h, m, b, g, n, d] = cars[id],
    [e = 0, t = 0, r = 0, w = 0, s = 0, f = 0] = u;
  return {
    name,
    type,
    max: max / 3.6 + e * 2,
    a: a + t,
    h: h + 0.04 * s,
    m,
    b: b + r * 2,
    g: g + w * 0.04,
    n: n + f * 0.6,
    d,
  };
}
export function defaults() {
  return {
    version: 1,
    name: "Racer",
    car: 0,
    owned: [0],
    cash: 1500,
    xp: 0,
    styles: cars.map((_, i) => ({
      paint: [0, 1, 11, 13, 9, 2, 3, 7][i],
      rim: 0,
      wheel: 0,
      wing: i > 3 ? 1 : 0,
      stripe: 0,
      glow: 0,
      u: upgrades.map(() => 0),
    })),
    history: [],
    records: {},
    awards: [],
    wins: 0,
    settings: {
      Quality:
        typeof navigator != "undefined" && navigator.hardwareConcurrency < 6
          ? 1
          : 2,
      Scale: 100,
      FPS: 0,
      Limit: 60,
      Steering: 100,
      Camera: 100,
      Shake: 1,
      Engine: 55,
      Music: 20,
      Effects: 60,
      Sound: 1,
      Touch: 0,
      Ghost: 1,
      Bindings: {},
    },
  };
}
export const key = "velocityX.v1";
export function load() {
  let d = defaults();
  try {
    let s = JSON.parse(localStorage.getItem(key));
    if (
      s?.version === 1 &&
      typeof s.name === "string" &&
      Number.isFinite(s.cash) &&
      Number.isFinite(s.xp) &&
      Array.isArray(s.styles) &&
      s.styles.length === 8 &&
      s.styles.every(
        (v) =>
          paint[v?.paint] &&
          v.u?.length === 6 &&
          v.u.every((n) => Number.isInteger(n) && n >= 0 && n <= 3),
      ) &&
      cars[s.car] &&
      Array.isArray(s.owned) &&
      s.owned.includes(s.car) &&
      Array.isArray(s.history) &&
      s.records &&
      s.settings &&
      s.settings.Quality >= 0 &&
      s.settings.Quality <= 3 &&
      Number.isFinite(s.settings.Scale) &&
      Array.isArray(s.awards)
    )
      return { ...d, ...s, settings: { ...d.settings, ...s.settings } };
  } catch {}
  return d;
}
export function save(p) {
  try {
    localStorage.setItem(key, JSON.stringify(p));
  } catch {
    document.title = "Storage unavailable • Velocity X";
  }
}
export const time = (t) =>
  t == null
    ? "––:––.–––"
    : Math.floor(Math.round(t * 1000) / 60000) +
      ":" +
      ((Math.round(t * 1000) % 60000) / 1000).toFixed(3).padStart(6, "0");
export function reward(p, r) {
  let win = !r.mode && r.pos === 1,
    record = r.mode === 1 && r.best < (p.records[r.track]?.time ?? Infinity),
    improved = record && p.records[r.track];
  if (record)
    p.records[r.track] = {
      time: r.best,
      splits: r.splits,
      trace: r.trace,
      car: p.car,
    };
  if (win) p.wins++;
  let bonus = [
    (9 - r.pos) * 85 + r.diff * 115,
    Math.max(0, 3 - r.medal) * 170,
    Math.min(900, Math.floor(r.score / 12)),
  ][r.mode];
  let credits = 500 + bonus + (r.hits ? 0 : 200) + 100 * r.laps,
    xp = 100 + Math.floor(credits / 8);
  p.xp += xp;
  let fresh = [];
  for (let [name, ok] of Object.entries({
    "Finish line": true,
    "First victory": win,
    "Speed demon": r.peak >= 250,
    "Drift king": r.score >= 5000,
    "Perfect racer": !r.hits,
    Unstoppable: p.wins >= 5,
    Collector: p.owned.length >= 5,
    "Night rider": win && r.track === 0,
    "Desert champion": win && r.track === 1,
    "Record breaker": improved,
    "Hypercar legend": p.owned.includes(7),
    Podium: !r.mode && r.pos <= 3,
    "Hot lap": record,
    "Gold standard": r.mode === 1 && !r.medal,
    "On the edge": r.mode === 2 && r.score > 0,
    "Passing lane": r.passes >= 3,
    Veteran: p.history.length >= 9,
    Expert: !r.mode && r.diff === 3 && win,
    "Mountain pass": r.track === 2,
    "Sea breeze": r.track === 3,
    "Night shift": r.track === 4,
    "Triple threat": p.wins >= 3,
  })) {
    if (ok && !p.awards.includes(name)) {
      p.awards.push(name);
      fresh.push(name);
      credits += 100;
    }
  }
  p.cash += credits;
  p.history.unshift({
    track: r.track,
    mode: r.mode,
    car: p.car,
    time: r.clock,
    pos: r.pos,
    score: r.score,
  });
  p.history.length = Math.min(100, p.history.length);
  return { credits, xp, fresh };
}
