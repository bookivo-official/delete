import { Replay } from "./replay.js";
import { btn } from "./ui.js";
let replay;
import "@fontsource/orbitron/latin-900.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-800.css";
import "./style.css";
import { prepare, prepareVehicles } from "./assets.js";
import { names } from "./track.js";
import { lens, capture } from "./render.js";
import { classes, photoPanel } from "./ui.js";
import { defaults, load, save, cars, reward, time } from "./data.js";
import { menu, hud, display, controls } from "./ui.js";
import {
  draw,
  resize,
  showroom,
  grid,
  clearRace,
  camera,
  memory,
  perspective,
  resetOrbit,
} from "./render.js";
import { track, clamp, nextTrack } from "./track.js";
import { ValleyDrive } from "./valley-drive.js";
import { Race, MAX_RIVALS } from "./race.js";
import * as audio from "./audio.js";
let binding;
let p = load(),
  o = {
    Mode: 0,
    Track: 2,
    Class: 0,
    Time: 0,
    Weather: 0,
    Category: 0,
    Difficulty: 1,
    Laps: 1,
    Rivals: MAX_RIVALS - 1,
    Mika: 0,
    Jett: 0,
    Sora: 0,
    Rafa: 0,
  },
  id = p.car,
  r,
  page = "Home",
  tab = 0,
  lights = null,
  keys = {},
  ui = document.querySelector("#ui"),
  intro = document.querySelector("#intro"),
  delay;
let busy = false;
async function loading(
  trackId,
  build,
  vehicles = [id],
  open = false,
  free = false,
) {
  busy = true;
  document.body.append(intro);
  intro.innerHTML =
    '<strong>VELOCITY <i>X</i></strong><h3></h3><progress max="1"></progress><small></small><p>Release nitro to recharge. Press C to change camera.</p>';
  intro.querySelector("h3").textContent =
    cars[id][0] + " / " + (open ? "Pine Valley" : names[trackId] || "Studio");
  function progress(n, label) {
    intro.querySelector("progress").value = n;
    intro.querySelector("small").textContent =
      Math.round(n * 100) + "% • " + label;
  }
  try {
    await prepare(trackId, progress, vehicles, p.settings.Quality, open, free);
    build();
    progress(1, "Ready");
    intro.remove();
  } catch (err) {
    console.error(err);
    intro.innerHTML = "<h3>Could not load scene</h3><button>Reload</button>";
    intro.querySelector("button").onclick = () => location.reload();
  } finally {
    busy = false;
  }
}
function toast(msg) {
  let el = document.querySelector("#toast");
  if (el) {
    el.textContent = msg;
    clearTimeout(delay);
    delay = setTimeout(() => (el.textContent = ""), 2200);
  }
}
function render() {
  ui.innerHTML =
    page === "Replay"
      ? '<div class="playback"><small>REPLAY</small>' +
        btn("Angle", ["Chase", "Trackside", "Orbit"][replay.camera]) +
        btn("Slow", replay.slow ? "0.35×" : "1×") +
        btn("Results", "End replay") +
        "</div>"
      : page === "Photo"
        ? photoPanel(lens)
        : page === "Race"
          ? hud(r, p)
          : menu(page, p, o, id, r, tab);
  ui.dataset.page = page;
  if (page === "Race") display(r, p, perspective());
}
function showGarage() {
  const selected = id;
  showroom(selected, p);
  prepareVehicles([selected], p.settings.Quality).then(() => {
    if (
      selected === id &&
      !r &&
      !["Race", "Paused", "Photo", "Replay", "Results"].includes(page)
    )
      showroom(selected, p);
  });
}
let advanceTimer;
function cancelAdvance() {
  clearInterval(advanceTimer);
  ui.querySelector("#stop-advance")?.remove();
}
function scheduleAdvance() {
  if (!p.settings.AutoCircuit || r.open || r.mode >= 3) return;
  const stop = document.createElement("button");
  stop.id = "stop-advance";
  stop.onclick = cancelAdvance;
  ui.querySelector('[data-a="Play"]').after(stop);
  let left = 5;
  const label = () =>
    (stop.textContent = "Auto-start in " + left + "s · Cancel");
  label();
  advanceTimer = setInterval(() => {
    if (document.hidden || busy || page !== "Results") return;
    if (--left > 0) return label();
    cancelAdvance();
    action("Play");
  }, 1000);
}
function go(next) {
  cancelAdvance();
  if (next !== "Photo") document.querySelector("canvas").style.filter = "none";
  keys = {};
  binding = null;
  if (next !== "Race") lens.back = false;
  if (next === "Home") resetOrbit();
  page = next;
  if (!["Race", "Paused", "Results", "Photo", "Replay"].includes(next)) {
    replay = null;
    clearRace();
    r = null;
    if (!["Garage", "Home"].includes(next)) id = p.car;
    showGarage();
  }
  render();
  audio.update(p.settings, page === "Race" ? r : null, perspective());
}
function action(a) {
  if (busy) return;
  if (a === "Replay") {
    replay.start(r);
    go("Replay");
    return;
  }
  if (a === "Angle") {
    replay.camera = (replay.camera + 1) % 3;
    render();
    return;
  }
  if (a === "Slow") {
    replay.slow = !replay.slow;
    render();
    return;
  }
  if (a === "Capture") {
    draw(0, page, p, r, lights);
    capture();
    return;
  }
  if (a === "Hide") {
    ui.classList.toggle("minimal");
    return;
  }
  ui.classList.remove("minimal");
  if (a === "Photo") {
    lens.angle = -0.82;
    lens.filter = "none";
    go("Photo");
    return;
  }
  audio.init(p.settings);
  audio.tone();
  let style = p.styles[id];
  if (a === "Preset" && id >= 26) {
    style.preset = ((style.preset || 0) + 1) % 3;
    save(p);
    render();
    return;
  }
  if (a.startsWith("bind")) {
    binding = a.slice(4);
    document.querySelector('[data-a="' + a + '"]').textContent = "Press a key";
    return;
  }
  if (a === "DefaultKeys") {
    p.settings.Bindings = {};
    save(p);
    render();
    return;
  }
  if (["Play", "Test", "Next Race"].includes(a)) {
    let test = a === "Test" || (a === "Play" && r?.test);
    if (a === "Next Race" && !p.settings.AutoCircuit)
      o.Track = nextTrack(o.Track, names.length);
    if (!test && !p.owned.includes(id)) return go("Garage");
    cancelAdvance();
    if (!test) {
      p.car = id;
      save(p);
    }
    let event =
      !test && o.Mode === 4
        ? new ValleyDrive({ ...p, car: id }, o)
        : new Race(
            track(o.Track),
            test ? 3 : o.Mode,
            o.Laps + 1,
            o.Difficulty,
            o.Rivals + 1,
            { ...p, car: id },
            { ...o },
          );
    event.test = test;
    return loading(
      event.track,
      () => {
        r = event;
        replay = new Replay();
        lights = null;
        grid(r, p);
        go("Race");
      },
      event.all.map((entry) => entry.id),
      event.open,
      event.mode === 3,
    );
  }
  if (a === "Resume") return go("Race");
  if (a === "Repair" && r?.open) {
    r.reset();
    display(r, p, perspective());
    return;
  }
  if (a === "Cam") {
    r.say(camera());
    return;
  }
  if (a === "Mute") {
    p.settings.Sound ^= 1;
    save(p);
    if (page !== "Race") render();
    return;
  }
  if (a === "Full") {
    (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen?.()
    )?.catch(() => toast("Fullscreen unavailable"));
    return;
  }
  if (a === "Reset") {
    if (confirm("Erase all saved progress and settings?")) {
      p = defaults();
      id = 0;
      o.Track = 0;
      save(p);
      resize(p.settings);
      go("Home");
    }
    return;
  }
  if (a === "Limit") p.settings.Limit = p.settings.Limit === 60 ? 30 : 60;
  else if (a === "next" || a === "prev") {
    do {
      id = (id + (a === "next" ? 1 : cars.length - 1)) % cars.length;
    } while (
      page === "Garage" &&
      o.Category &&
      cars[id][1] !== classes[o.Category]
    );
    if (page === "Home" && !p.owned.includes(id)) {
      tab = 0;
      go("Garage");
      return;
    }
  } else if (a.startsWith("tab")) tab = +a.slice(3);
  else if (a.startsWith("paint")) style.paint = +a.slice(5);
  else if (a.startsWith("mode")) {
    o.Mode = +a.slice(4);
    if (o.Mode === 3) o.Track = 7;
  } else if (a.startsWith("track")) {
    if (!p.xp && a === "track4") return toast("Finish one event to unlock");
    o.Track = +a.slice(5);
  } else if (a.startsWith("tune")) {
    let i = +a.slice(4),
      cost = 450 * (style.u[i] + 1);
    if (!p.owned.includes(id)) return toast("Purchase this vehicle first");
    if (p.cash < cost) return toast("More credits needed");
    if (style.u[i] < 3) {
      style.u[i]++;
      p.cash -= cost;
    }
  } else if (a === "Select") {
    if (!p.owned.includes(id)) {
      let cost = cars[id][10];
      if (p.cash < cost) return toast("More credits needed");
      p.cash -= cost;
      p.owned.push(id);
    }
    p.car = id;
    save(p);
    return go("Home");
  } else {
    if (a === "Home" || a === "Garage") {
      if (a !== "Garage" || !r?.test) {
        id = p.car;
        o.Category = 0;
      }
      tab = 0;
    }
    return go(a);
  }
  save(p);
  showGarage();
  render();
}
ui.onclick = (e) => {
  let a = e.target.closest("[data-a]")?.dataset.a;
  if (a) action(a);
};
ui.onpointerover = (e) => {
  if (
    e.target.closest("button") &&
    !e.target.closest("button").contains(e.relatedTarget)
  )
    audio.tone(640, 0.04);
};
ui.oninput = (e) => {
  let { range } = e.target.dataset;
  if (page === "Photo" && range) {
    lens[range] = +e.target.value;
    return;
  }
  if (range) {
    p.settings[range] = +e.target.value;
    save(p);
    if (range === "Scale") resize(p.settings);
  }
};
ui.onchange = (e) => {
  let k = e.target.dataset.k,
    v = +e.target.value;
  if (k === "Filter") {
    lens.filter = [
      "none",
      "grayscale(1)",
      "sepia(.65)",
      "contrast(1.25) saturate(1.25)",
    ][v];
    document.querySelector("canvas").style.filter = lens.filter;
    return;
  }
  if (k === "Vehicle") {
    id = v;
    o.Category = 0;
    showGarage();
    render();
    return;
  }
  if (k === "Category") {
    o.Category = v;
    id = v ? cars.findIndex((c) => c[1] === classes[v]) : p.car;
    showGarage();
    render();
    return;
  }
  if (e.target.id === "username")
    p.name = e.target.value.replace(/[^a-zA-Z0-9 _-]/g, "") || "Racer";
  else if (k in p.settings) {
    p.settings[k] = v;
    resize(p.settings);
  } else if (k in o) o[k] = v;
  else {
    p.styles[id][
      {
        Rims: "rim",
        "Wheel color": "wheel",
        Stripes: "stripe",
        Underglow: "glow",
        Spoiler: "wing",
      }[k]
    ] = v;
    showGarage();
  }
  save(p);
  if (e.target.id === "username") {
    e.target.value = p.name;
    let link = ui.querySelector(".profile>span:last-child");
    if (link?.firstChild) link.firstChild.nodeValue = p.name;
  }
};
ui.onpointerdown = (e) => {
  const control = e.target.closest("[data-key]");
  const k = control?.dataset.key;
  if (k) {
    e.preventDefault();
    control.classList.add("held");
    keys[k] = true;
    control.setPointerCapture(e.pointerId);
  }
};
ui.onpointerup =
  ui.onpointercancel =
  ui.onlostpointercapture =
    (e) => {
      let k = e.target.dataset.key;
      if (k) {
        keys[k] = false;
        e.target.classList.remove("held");
      }
    };
window.onkeydown = (e) => {
  if (["INPUT", "SELECT"].includes(e.target.tagName)) return;
  if (binding) {
    e.preventDefault();
    if (
      e.code !== "Escape" &&
      e.code !== "Tab" &&
      !e.code.startsWith("Arrow")
    ) {
      let b = p.settings.Bindings,
        conflict = Object.keys(controls).find((k) => (b[k] || k) === e.code);
      if (conflict) b[conflict] = b[binding] || binding;
      b[binding] = e.code;
      save(p);
    }
    binding = null;
    render();
    return;
  }
  let k = logical(e.code);
  if (e.repeat) {
    if (page === "Race") e.preventDefault();
    return;
  }
  if (busy) return;
  audio.init(p.settings);
  if (
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k) &&
    page !== "Race"
  ) {
    let list = [
      ...ui.querySelectorAll(".veil button,.veil select,.veil input"),
    ];
    if (!list.length) list = [...ui.querySelectorAll("button,select,input")];
    e.preventDefault();
    list[
      (list.indexOf(document.activeElement) +
        (k === "ArrowUp" || k === "ArrowLeft" ? -1 : 1) +
        list.length) %
        list.length
    ]?.focus();
    return;
  }
  if (page === "Replay" && k === "Escape") return go("Results");
  if (page === "Photo" && k === "Escape") return action("Paused");
  if (page === "Race" && k === "KeyP") return action("Photo");
  if (k === "Escape")
    return action(
      page === "Race" ? "Paused" : page === "Paused" ? "Resume" : "Home",
    );
  if (k === "KeyM") return action("Mute");
  if (page !== "Race") {
    if (k === "Enter" && page === "Home" && e.target === document.body)
      action("Play");
    return;
  }
  e.preventDefault();
  keys[k] = true;
  if (k === "KeyC") action("Cam");
  if (k === "KeyR") r.reset();
  if (k === "KeyL")
    lights = lights === null ? ![0, 4].includes(r.track) : !lights;
  if (k === "KeyB") lens.back = true;
};
function logical(code) {
  let b = p.settings.Bindings;
  return (
    Object.keys(controls).find((k) => (b[k] || k) === code) ||
    (controls[code] ? "unused" : code)
  );
}
window.onkeyup = (e) => {
  keys[logical(e.code)] = false;
  if (e.code === "KeyB") lens.back = false;
};
window.onblur = () => {
  keys = {};
  if (page === "Race") go("Paused");
};
window.onresize = () => resize(p.settings);
function input() {
  let g = navigator.getGamepads?.()[0],
    pressed = (i) => g?.buttons[i]?.pressed,
    axis = g?.axes[0] || 0;
  return {
    gas: keys.Rocket || keys.KeyW || keys.ArrowUp || pressed(7),
    brake: keys.KeyS || keys.ArrowDown || pressed(6),
    hand: keys.Space || pressed(0),
    boost: keys.Rocket || keys.ShiftLeft || keys.ShiftRight || pressed(1),
    steer: clamp(
      (((keys.KeyD || keys.ArrowRight ? 1 : 0) -
        (keys.KeyA || keys.ArrowLeft ? 1 : 0) +
        (Math.abs(axis) > 0.13 ? axis : 0)) *
        p.settings.Steering) /
        100,
      -1,
      1,
    ),
  };
}
function update(dt, cmd) {
  let wasBoost = r.me.boost,
    count = Math.ceil(-r.clock),
    hit = r.hits,
    cp = r.me.cp;
  while (dt > 1e-8 && !r.done) {
    let h = Math.min(dt, 1 / 120);
    r.step(h, cmd);
    if (!r.open) replay.record(r);
    dt -= h;
  }
  if (!wasBoost && r.me.boost) {
    audio.tone(110, 0.31, 580);
    navigator
      .getGamepads?.()[0]
      ?.vibrationActuator?.playEffect?.("dual-rumble", {
        duration: 180,
        strongMagnitude: 0.5,
        weakMagnitude: 0.3,
      })
      ?.catch(() => {});
  }
  if (r.open && r.sound) {
    audio.collision(r.sound, r.impact);
    r.sound = null;
  }
  if (!r.open && r.hits > hit) audio.tone(130, 0.22, 26, undefined, "sawtooth");
  if (count > Math.ceil(-r.clock) && count > 0)
    audio.tone(count === 1 ? 940 : 510, 0.28);
  if (cp !== r.me.cp && r.mode === 1 && p.records[r.track]) {
    let delta = r.clock - p.records[r.track].splits[cp];
    r.say((delta > 0 ? "+" : "") + delta.toFixed(2) + " s");
  }
  if (r.done) {
    if (!r.open && r.mode < 3)
      o.Track = nextTrack(r.track, names.length, p.settings.AutoCircuit);
    r.reward = reward(p, r);
    save(p);
    audio.tone(240, 0.7, r.pos === 1 ? 960 : 90);
    go("Results");
    scheduleAdvance();
  } else display(r, p, perspective());
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys = {};
    if (page === "Race") go("Paused");
  }
});
let prev = 0,
  frames = 0,
  since = 0,
  drawnPage,
  lastDraw = 0;
const fps = document.createElement("span");
fps.id = "fps";
document.body.append(fps);
function loop(now) {
  requestAnimationFrame(loop);
  if (now - prev < 1000 / p.settings.Limit - 0.8) return;
  let dt = Math.min(0.5, (now - prev) / 1000);
  prev = now;
  if (page === "Replay") {
    let state = replay.step(dt);
    if (!state) go("Results");
    else {
      draw(dt, page, p, state, lights);
      audio.update(p.settings, state, 0);
      drawnPage = page;
      return;
    }
  }
  if (!busy && page === "Race") update(dt, input());
  audio.update(p.settings, page === "Race" ? r : null, perspective());
  if (
    page === "Race" ||
    page === "Photo" ||
    page === "Garage" ||
    page === "Home" ||
    drawnPage !== page ||
    lastDraw + 1500 < now
  ) {
    draw(
      ["Photo", "Paused", "Results"].includes(page) ? 0 : dt,
      page,
      p,
      r,
      lights,
    );
    lastDraw = now;
    drawnPage = page;
  }
  frames++;
  if (now - since >= 1000) {
    fps.textContent = p.settings.FPS
      ? Math.round((frames * 1000) / (now - since)) + " FPS"
      : "";
    frames = 0;
    since = now;
  }
}
resize(p.settings);
loading(undefined, () => {
  go("Home");
  draw(0, page, p);
  requestAnimationFrame(loop);
});
if (import.meta.env.DEV)
  window.qa = {
    get r() {
      return r;
    },
    get p() {
      return p;
    },
    get view() {
      return perspective();
    },
    get page() {
      return page;
    },
    update,
    memory,
  };
