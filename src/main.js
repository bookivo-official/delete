import "@fontsource/orbitron/latin-900.css";
import "@fontsource/barlow-condensed/latin-800-italic.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-800.css";
import "./style.css";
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
import { track, clamp } from "./track.js";
import { Race } from "./race.js";
import * as audio from "./audio.js";
let binding;
let p = load(),
  o = { Mode: 0, Track: 0, Difficulty: 1, Laps: 1, Rivals: 6 },
  id = p.car,
  r,
  page = "Home",
  tab = 0,
  lights = true,
  keys = {},
  ui = document.querySelector("#ui"),
  intro = document.querySelector("#intro"),
  delay;
intro.querySelector("progress").value = 1;
intro.onclick = () => {
  audio.init(p.settings);
  intro.remove();
};
function toast(msg) {
  let el = document.querySelector("#toast");
  if (el) {
    el.textContent = msg;
    clearTimeout(delay);
    delay = setTimeout(() => (el.textContent = ""), 2200);
  }
}
function render() {
  ui.innerHTML = page === "Race" ? hud(r, p) : menu(page, p, o, id, r, tab);
  ui.dataset.page = page;
  if (page === "Race") display(r, p, perspective());
}
function go(next) {
  keys = {};
  binding = null;
  if (next === "Home") resetOrbit();
  page = next;
  if (!["Race", "Paused", "Results"].includes(next)) {
    clearRace();
    r = null;
    if (!["Garage", "Home"].includes(next)) id = p.car;
    showroom(id, p);
  }
  render();
  audio.update(p.settings, page === "Race" ? r : null);
}
function action(a) {
  audio.init(p.settings);
  audio.tone();
  let style = p.styles[id];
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
  if (a === "Play" || a === "Next Race") {
    if (a === "Next Race") o.Track = (o.Track + 1) % 5;
    if (!p.owned.includes(id)) {
      go("Garage");
      return;
    }
    p.car = id;
    save(p);
    r = new Race(
      track(o.Track),
      o.Mode,
      o.Laps + 1,
      o.Difficulty,
      o.Rivals + 1,
      p,
    );
    grid(r, p);
    go("Race");
    return;
  }
  if (a === "Resume") return go("Race");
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
    id = (id + (a === "next" ? 1 : 7)) % 8;
    if (page === "Home" && !p.owned.includes(id)) {
      tab = 0;
      go("Garage");
      return;
    }
  } else if (a.startsWith("tab")) tab = +a.slice(3);
  else if (a.startsWith("paint")) style.paint = +a.slice(5);
  else if (a.startsWith("mode")) o.Mode = +a.slice(4);
  else if (a.startsWith("track")) {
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
      id = p.car;
      tab = 0;
    }
    return go(a);
  }
  save(p);
  showroom(id, p);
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
  if (range) {
    p.settings[range] = +e.target.value;
    save(p);
    if (range === "Scale") resize(p.settings);
  }
};
ui.onchange = (e) => {
  let k = e.target.dataset.k,
    v = +e.target.value;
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
    showroom(id, p);
  }
  save(p);
  if (e.target.id === "username") {
    e.target.value = p.name;
    let link = ui.querySelector(".profile>span:last-child");
    if (link?.firstChild) link.firstChild.nodeValue = p.name;
  }
};
ui.onpointerdown = (e) => {
  let k = e.target.dataset.key;
  if (k) {
    keys[k] = true;
    e.target.setPointerCapture(e.pointerId);
  }
};
ui.onlostpointercapture = (e) => {
  let k = e.target.dataset.key;
  if (k) keys[k] = false;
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
  intro.remove();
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
  if (k === "KeyL") lights = !lights;
};
function logical(code) {
  let b = p.settings.Bindings;
  return (
    Object.keys(controls).find((k) => (b[k] || k) === code) ||
    (controls[code] ? "unused" : code)
  );
}
window.onkeyup = (e) => (keys[logical(e.code)] = false);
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
    gas: keys.KeyW || keys.ArrowUp || pressed(7),
    brake: keys.KeyS || keys.ArrowDown || pressed(6),
    hand: keys.Space || pressed(0),
    boost: keys.ShiftLeft || keys.ShiftRight || pressed(1),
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
    gear = Math.floor(r.me.v / 14),
    cp = r.me.cp;
  while (dt > 1e-8 && !r.done) {
    let h = Math.min(dt, 1 / 120);
    r.step(h, cmd);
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
  if (r.hits > hit) audio.tone(130, 0.22, 26, undefined, "sawtooth");
  if (gear !== Math.floor(r.me.v / 14)) audio.tone(110, 0.07, 42);
  if (count > Math.ceil(-r.clock) && count > 0)
    audio.tone(count === 1 ? 940 : 510, 0.28);
  if (cp !== r.me.cp && r.mode === 1 && p.records[r.track]) {
    let delta = r.clock - p.records[r.track].splits[cp];
    r.say((delta > 0 ? "+" : "") + delta.toFixed(2) + " s");
  }
  if (r.done) {
    r.reward = reward(p, r);
    save(p);
    audio.tone(240, 0.7, r.pos === 1 ? 960 : 90);
    go("Results");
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
  if (page === "Race") update(dt, input());
  audio.update(p.settings, page === "Race" ? r : null);
  if (
    page === "Race" ||
    page === "Garage" ||
    page === "Home" ||
    drawnPage !== page ||
    lastDraw + 1500 < now
  ) {
    draw(page === "Paused" ? 0 : dt, page, p, r, lights);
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
go("Home");
intro.querySelector("progress").value = 2;
draw(0, page, p);
intro.querySelector("progress").value = 3;
setTimeout(() => intro.remove(), 1050);
requestAnimationFrame(loop);
if (import.meta.env.DEV)
  window.qa = {
    get r() {
      return r;
    },
    get p() {
      return p;
    },
    get page() {
      return page;
    },
    update,
    memory,
  };
