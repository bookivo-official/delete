import { BLENDER_APEX_ID, fleet, mechanics } from "./fleet.js";
export const cars = [
  ["Vortex S1", "Supercar", 268, 11, 1, 1320, 19, 1, 4, 1, 0],
  ["Phantom GT", "Muscle", 284, 13, 0.87, 1640, 18, 0.94, 4.5, 1.2, 1800],
  ["Apex RS", "Sports", 278, 12, 1.15, 1150, 22, 1.08, 4.2, 0.95, 3000],
  ["Titan X", "SUV", 252, 10, 0.91, 1960, 20, 1.12, 5, 0.8, 4200],
  ["Spectre V8", "Supercar", 306, 14, 0.99, 1450, 21, 1.03, 4.8, 1.09, 5300],
  ["Inferno R", "Supercar", 318, 16, 1.05, 1250, 23, 0.99, 5.1, 1.12, 6400],
  ["Nemesis Z", "Hypercar", 351, 15, 0.98, 1410, 24, 1.06, 6, 1.03, 7800],
  ["Velocity One", "Hypercar", 345, 17, 1.13, 1190, 25, 1.1, 5.6, 0.97, 9600],
  ["Solstice SV", "Supercar", 346, 15.4, 1.05, 1525, 23, 1.07, 4.9, 0.92, 0],
  ["Viridian ST", "Supercar", 319, 14.9, 1.11, 1384, 24, 1.1, 4.7, 1, 3800],
  ["Argent BC", "Hypercar", 367, 16.1, 1.02, 1290, 24, 1.04, 5.5, 0.95, 6900],
  ["Scoria 24", "Formula", 354, 21, 1.32, 798, 34, 1.24, 3.8, 0.64, 0],
  ["Tempest 20", "Formula", 361, 22, 1.28, 802, 35, 1.22, 4, 0.68, 5700],
  ["Ion W15", "Formula", 351, 20.6, 1.36, 805, 36, 1.26, 4.2, 0.61, 6400],
  ["Cobalt GT", "Supercar", 332, 15.3, 1.12, 1430, 24, 1.09, 4.6, 0.94, 4400],
  ["Hornet Z", "Sports", 311, 14.2, 1.08, 1554, 22, 1.03, 4.8, 1.08, 3600],
  ["Sovereign", "Luxury", 255, 8.1, 0.81, 2600, 17, 0.98, 5.4, 0.76, 2900],
  ["Atlas 110", "Off-road", 209, 8.8, 0.89, 2240, 18, 0.97, 5.3, 0.88, 0],
  ["Ridge 4X", "Off-road", 188, 8.3, 0.95, 1810, 16, 0.92, 5.7, 1.18, 1300],
  ["Granite 63", "SUV", 248, 11.6, 0.9, 2480, 19, 0.99, 4.7, 0.91, 3200],
  ["Altitude", "SUV", 215, 8.4, 0.93, 1930, 17, 0.96, 5.25, 0.96, 1900],
  ["Ronin R", "Sports", 316, 14.6, 1.06, 1740, 22, 1.09, 4.4, 0.93, 3800],
  ["Sora IV", "Sports", 289, 12.7, 1.02, 1490, 19, 0.93, 4.25, 1.42, 1500],
  ["Emerald M", "Sports", 301, 13.7, 1.07, 1710, 21, 1.02, 4.55, 1.17, 3100],
  ["Havoc RT", "Muscle", 319, 14.8, 0.9, 2010, 20, 0.92, 5.2, 1.3, 3600],
];
cars[BLENDER_APEX_ID] = ["Solstice Apex", ...cars[8].slice(1)];
cars.push(
  ["Bastion V8", "Heavy", 259, 12.6, 0.95, 2620, 22, 1.12, 5.4, 0.92, 0],
  ["Hammerline R", "Heavy", 278, 13.3, 0.87, 2850, 20, 1.06, 6, 0.96, 0],
  ["Caldera RS", "Heavy", 313, 16.4, 1.08, 2330, 25, 1.1, 5.1, 1.04, 0],
  ["Voltage HX", "Heavy", 286, 17.55, 0.91, 3240, 24, 1.13, 4.9, 0.87, 0],
);
export const presets = ["Road", "Sport", "Trail"];
export const modes = [
    "Circuit",
    "Time Attack",
    "Drift Challenge",
    "Free Drive",
    "Open World",
  ],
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
    "#101117",
    "#164634",
  ];
export function stats(id, u = [], preset = 0) {
  let [name, type, max, a, h, m, b, g, n, d] = cars[id],
    [e = 0, t = 0, r = 0, w = 0, s = 0, f = 0] = u;
  if (id >= 26 && preset === 1) {
    max += 20;
    a += 2.5;
    h += 0.07;
    b += 2;
  }
  if (id >= 26 && preset === 2) {
    max -= 16;
    g += 0.14;
    b += 3;
    h += 0.04;
  }
  return {
    ...mechanics(id),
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
    version: 3,
    name: "Racer",
    car: 8,
    owned: [0, 8, 11, 17, BLENDER_APEX_ID, 26, 27, 28, 29],
    cash: 1500,
    xp: 0,
    styles: cars.map((_, i) => ({
      paint: fleet[i][12],
      rim: 0,
      wheel: 0,
      wing: [2, 7, 8, 9, 10, 21, 22, BLENDER_APEX_ID].includes(i) ? 1 : 0,
      stripe: +(i === 14),
      glow: 0,
      u: upgrades.map(() => 0),
    })),
    history: [],
    records: {},
    awards: [],
    wins: 0,
    settings: {
      Quality:
        typeof navigator != "undefined" &&
        (navigator.hardwareConcurrency < 6 || navigator.maxTouchPoints > 0)
          ? 2
          : 3,
      Scale: 100,
      FPS: 0,
      Limit: 60,
      Steering: 100,
      Camera: 100,
      Shake: 1,
      Engine: 55,
      Master: 80,
      Opponents: 40,
      Ambience: 35,
      Interface: 55,
      WeatherFX: 1,
      Shadows: 1,
      Vegetation: 1,
      Terrain: 1,
      Distance: 1,
      Particles: 1,
      Reflections: 1,
      Music: 20,
      Effects: 60,
      Sound: 1,
      AutoCircuit: 1,
      AutoStartVersion: 1,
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
      [1, 2, 3].includes(s?.version) &&
      typeof s.name === "string" &&
      Number.isFinite(s.cash) &&
      Number.isFinite(s.xp) &&
      Array.isArray(s.styles) &&
      (s.styles.length === [0, 8, 25, cars.length][s.version] ||
        (s.version === 3 && s.styles.length === 26)) &&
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
      s.settings.Quality <= 4 &&
      Number.isFinite(s.settings.Scale) &&
      Array.isArray(s.awards)
    )
      return {
        ...d,
        ...s,
        version: 3,
        owned: [...new Set([...s.owned, ...d.owned])],
        styles: [...s.styles, ...d.styles.slice(s.styles.length)],
        settings: {
          ...d.settings,
          ...s.settings,
          AutoCircuit: s.settings.AutoStartVersion ? s.settings.AutoCircuit : 1,
          Quality: Math.min(4, s.settings.Quality + (s.version === 1 ? 1 : 0)),
        },
      };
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
    record =
      !r.invalid &&
      r.mode === 1 &&
      r.best < (p.records[r.track]?.time ?? Infinity),
    improved = record && p.records[r.track];
  if (record)
    p.records[r.track] = {
      time: r.best,
      splits: r.splits,
      trace: r.trace,
      car: p.car,
    };
  if (win) p.wins++;
  if (r.invalid) r.medal = 3;
  let bonus = [
    (Math.max(8, r.all.length) + 1 - r.pos) * 85 + r.diff * 115,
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
