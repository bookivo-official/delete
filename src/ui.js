import { region } from "./valley-route.js";
import { roads } from "./valley-drive.js";
import { BLENDER_APEX_ID } from "./fleet.js";
import { periods, forecasts } from "./climate.js";
import { cars, presets, modes, time, stats, paint, upgrades } from "./data.js";
import { names, track } from "./track.js";
import { MAX_RIVALS, drivers } from "./race.js";
export const controls = {
  KeyW: "Accelerate",
  KeyS: "Brake",
  KeyA: "Left",
  KeyD: "Right",
  Space: "Handbrake",
  ShiftLeft: "Nitro",
  KeyC: "Camera",
  KeyR: "Reset vehicle",
  KeyM: "Mute",
  KeyL: "Lights",
};
const paths = {
  flag: "M4 21V4q4-3 8 0t9 0v10q-4 3-9 0t-8 0M8 3v10m4-9v10m4-9v10M4 8q4-3 8 0t9 0",
  car: "M3 17v-6l3-6h12l3 6v6H3Zm0-6h18M6 14h2m8 0h2M5 17v2m14-2v2",
  track: "M8 18a4 4 0 1 1-6-5L15 3a4 4 0 0 1 6 5l-3 10a3 3 0 0 1-6 0l-1-4Z",
  settings:
    "M9 4l1-2h4l1 2 3 2 2-.1 2 4-2 2v2l1 2-3 4-3-1-2 3H9l-1-3-3 1-3-4 2-3v-2L2 9l3-4 2 1ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  sound: "M3 10h4l5-5v14l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 10h4l5-5v14l-5-5H3ZM16 9l6 6m0-6-6 6",
  right: "M9 5l7 7-7 7",
  left: "M15 5l-7 7 7 7",
  play: "M5 3v18l15-9Z",
  pause: "M8 4v16m8-16v16",
  camera: "M2 7h6l1-3h6l1 3h6v13H2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 1 1 16 0",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1",
  cup: "M6 3h12v6q0 6-6 7-6-1-6-7ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 4v5m-5 0h10",
};
export const icon = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
export const btn = (act, txt, cls = "", title = "") =>
  `<button class="${cls}" data-a="${act}" ${title ? 'aria-label="' + title + '" title="' + title + '"' : ""}>${txt}</button>`;
const arrow = (a, k) =>
  btn(a, icon(k), "square", k === "right" ? "Next" : "Previous");
const number = (n) => n.toLocaleString("en-US");
const opt = (k, arr, v, label = k) =>
  `<label>${label}<select data-k="${k}">${arr.map((x, i) => `<option value="${i}" ${v === i ? "selected" : ""}>${x}</option>`).join("")}</select></label>`;
const row = (k, v) => `<label>${k}<b>${v}</b></label>`;
export function map(t) {
  return `<svg class="map" viewBox="0 0 160 160"><polygon points="${t.path}"/><circle cx="${t.map(0)[0]}" cy="${t.map(0)[1]}" r="5"/></svg>`;
}
const nav = ["Home", "Garage", "Career", "Records"];
const mark =
  '<svg class="mark" viewBox="0 0 90 40"><path fill="white" d="M0 4H15L22 26 42 4H55L26 36H13Z"/><path fill="#00daff" d="M48 4H62L67 13 76 4H90L73 20 83 36H68L62 27 52 36H37L56 19Z"/></svg>';
export const classes = ["All", ...new Set(cars.map((c) => c[1]))];
export const quality = ["Very low", "Low", "Medium", "High", "Ultra"];
export function menu(page, p, o, id, r, tab) {
  let s = p.settings,
    v = p.styles[id],
    car = cars[id],
    a = stats(id, v.u, v.preset),
    own = p.owned.includes(id),
    t = track(o.Track),
    c = "",
    level = 1 + Math.floor(p.xp / 500);
  let header = `<header>${btn("Home", mark, "logo", "Main menu")}<nav>${nav.map((k) => btn(k, k, page === k ? "active" : "")).join("")}</nav><div class="spacer"></div><span class="wallet"><i>CR</i> ${number(p.cash)}</span>${btn("Career", `<span class="avatar">${icon("user")}</span><span>${escapeName(p.name)}<small>LVL ${level} <em>${p.xp % 500} / 500 XP</em></small></span>`, "profile")}${btn("Settings", icon("settings"), "square", "Settings")}</header>`;
  let footer = `<footer>${btn("How to play", icon("help") + " How to play")}${btn("Credits", "Credits")}<div class="spacer"></div>${p.awards.length ? '<small class="latest">Latest • ' + p.awards.at(-1) + "</small>" : ""}${btn("Mute", icon(s.Sound ? "sound" : "mute"), "square", "Toggle sound")}</footer>`;
  let back = btn(
    page === "Controls" ? "Settings" : "Home",
    icon("left") + " Back",
    "back",
  );
  if (page === "Home")
    c = `<section class="home"><small class="season">MOTORSPORT &nbsp; / &nbsp; SERIES 02</small><h1>VELOCITY<span>X</span></h1><div class="choices">${btn("Play", icon("play") + "Play" + "<i>❯❯</i>", "primary race")}${btn("Mode", icon("flag") + "<span><small>Game mode</small>" + modes[o.Mode] + "</span>" + icon("right"), "choice")}${btn(o.Mode === 4 ? "Mode" : "Tracks", icon("track") + "<span><small>Track</small>" + (o.Mode === 4 ? "Pine Valley" : names[o.Track]) + "</span>" + icon("right"), "choice")}</div></section><aside>${arrow("prev", "left")}<div><small>${car[1]} &nbsp; / &nbsp; ${String(id + 1).padStart(2, "0")}</small><h3>${car[0]}</h3></div>${arrow("next", "right")}</aside>`;
  else if (page === "Garage") {
    let options = ["Rims", "Wheel color", "Stripes", "Underglow", "Spoiler"];
    c = `<section class="garage panel">${opt("Category", classes, o.Category)}<label>Cars (${cars.length})<select data-k="Vehicle" aria-label="All cars">${cars.map(([name], i) => `<option value="${i}" ${id === i ? "selected" : ""}>${String(i + 1).padStart(2, "0")} · ${name}</option>`).join("")}</select></label><small>${id === BLENDER_APEX_ID ? "AVENTADOR-INSPIRED · FREE" : car[1] + " / " + String(id + 1).padStart(2, "0") + " OF " + cars.length}</small><div class="switch">${arrow("prev", "left")}<h2>${car[0]}</h2>${arrow("next", "right")}</div><div class="tabs">${["Specs", "Style", "Tune"].map((x, i) => btn("tab" + i, x, i === tab ? "active" : "")).join("")}</div>${id >= 26 ? btn("Preset", "Performance • " + presets[v.preset || 0] + "   ↻", "tuneHeavy") : ""}<article>${
      tab === 0
        ? [
            ["Top speed", Math.round(a.max * 3.6) + " km/h"],
            ["Acceleration", a.a + " m/s²"],
            ["Handling", Math.round(80 * a.h)],
            ["Mass", a.m + " kg"],
            ["Drivetrain", a.engine + " • " + a.drive],
            ["Output", a.torque + " Nm • " + a.gears + " speed"],
            ["Braking", a.b + " m/s²"],
            ["Nitro", a.n.toFixed(1) + " s"],
          ]
            .map((x) => row(...x))
            .join("")
        : tab === 1
          ? `<div class="palette">${paint.map((x, i) => btn("paint" + i, '<i style="background:' + x + '"></i>', v.paint === i ? "picked" : "", "Paint " + (i + 1))).join("")}</div>` +
            options
              .map((k, i) =>
                opt(
                  k,
                  [
                    ["Split", "Radial"],
                    ["Silver", "Onyx", "Gold"],
                    ["Off", "White"],
                    ["Off", "Ice", "Fire"],
                    ["None", "Carbon", "Body"],
                  ][i],
                  v[["rim", "wheel", "stripe", "glow", "wing"][i]],
                ),
              )
              .join("")
          : upgrades
              .map((x, i) =>
                row(
                  x + " • " + v.u[i] + "/3",
                  v.u[i] < 3
                    ? btn(
                        "tune" + i,
                        own ? "CR " + (v.u[i] + 1) * 450 : "Locked",
                        "mini",
                      )
                    : "MAX",
                ),
              )
              .join("")
    }</article>${btn("Test", "Test drive", "trial")}${btn("Select", own ? (p.car === id ? "Drive" : "Select car") : "Buy • CR " + number(car[10]), "primary")}${back}</section>`;
  } else if (page === "Paused" || page === "Results") {
    let end = page === "Results",
      m = r.mode;
    return `<div class="veil"><section class="panel ${end ? "wide" : ""}"><small>${r.open ? "Pine Valley" : names[r.track]} / ${modes[m]}</small><h2>${!end ? "Paused" : m === 0 ? "Position " + r.pos + " / " + r.all.length : m === 1 ? (r.invalid ? "Invalid lap" : ["Gold", "Silver", "Bronze", "Finished"][r.medal]) : number(r.score) + " PTS"}</h2>${
      end
        ? `<div class="columns"><div>${row("Finish", time(r.clock)) + row("Best lap", time(r.best)) + row("Avg / peak km/h", Math.round(((r.laps * r.t.len) / r.clock) * 3.6) + " / " + r.peak) + row("Passes / hits", r.passes + " / " + r.hits) + row("Drift points", r.score)}</div><div>${
            m === 0
              ? [...r.all]
                  .sort(
                    (a, b) =>
                      (a.finish ?? 1e8) - (b.finish ?? 1e8) || b.s - a.s,
                  )
                  .map((c, i) =>
                    row(
                      i +
                        1 +
                        " " +
                        (c === r.me
                          ? "You"
                          : c.driver +
                            (c.elite ? ' <b class="elite">ELITE</b>' : "")),
                      c.finish
                        ? time(c.finish)
                        : Math.round((c.s / r.t.len / r.laps) * 100) + "%",
                    ),
                  )
                  .join("")
              : m === 1
                ? r.splits
                    .map((tm, i) =>
                      row(
                        "Sector " + (i + 1),
                        time(tm - (r.splits[i - 1] || 0)),
                      ),
                    )
                    .join("")
                : row("Goal", "5,000 pts")
          }</div></div><h3>+ ${r.reward.credits} CR &nbsp; + ${r.reward.xp} XP</h3><p>${r.reward.fresh.join(" • ")}</p>`
        : btn("Resume", "Resume", "primary") + btn("Photo", "Photo mode")
    }${btn("Play", end ? (p.settings.AutoCircuit && m < 3 ? "Next circuit: " + names[o.Track] : "Race again") : "Restart", end ? "primary" : "")}${end ? btn("Replay", "Watch replay") + (p.settings.AutoCircuit && m < 3 ? "" : btn("Next Race", "Next race")) : ""}${btn("Garage", "Garage") + btn("Home", "Main menu")}</section></div>`;
  } else {
    let title = page;
    if (page === "Mode" || page === "Tracks") {
      title = page === "Mode" ? "Game mode" : "Track selection";
      c =
        page === "Mode"
          ? modes
              .map((m, i) =>
                btn(
                  "mode" + i,
                  icon(["flag", "track", "car", "track", "track"][i]) +
                    "<span>" +
                    m +
                    "<small>" +
                    [
                      "Race the grid",
                      "Beat the clock",
                      "Chain slides • 5,000 pts",
                      "Wildwood 15 • watch for fallen trees",
                      "Explore Pine Valley • damage on",
                    ][i] +
                    "</small></span>",
                  o.Mode === i ? "choice selected" : "choice",
                ),
              )
              .join("") +
            (o.Mode === 0
              ? opt(
                  "Difficulty",
                  ["Easy", "Normal", "Hard", "Expert"],
                  o.Difficulty,
                ) +
                opt("Laps", ["1", "2", "3", "4", "5"], o.Laps) +
                opt(
                  "Rivals",
                  Array.from({ length: MAX_RIVALS }, (_, i) => i + 1),
                  o.Rivals,
                ) +
                opt("Class", ["Mixed grid", "Same class"], o.Class) +
                btn("Elite tuning", "Elite performance   ›", "tuneHeavy") +
                '<p class="grid-note"><b class="elite">ELITE</b> Gold markers show Elite rivals. Choose their upgrades individually. Up to four start at the front.</p>'
              : o.Mode === 1
                ? t.targets
                    .map((v, i) =>
                      row(["Gold", "Silver", "Bronze"][i], time(v)),
                    )
                    .join("")
                : "")
          : names
              .map((x, i) =>
                btn(
                  "track" + i,
                  map(track(i)) +
                    "<span>" +
                    x +
                    "<small>" +
                    (i === 4 && p.xp === 0
                      ? "Complete one event"
                      : (track(i).len / 1000).toFixed(2) +
                        " km • " +
                        [
                          "Medium",
                          "Easy",
                          "Expert",
                          "Medium",
                          "Hard",
                          "Technical",
                          "Off-road",
                          "Endurance",
                        ][i]) +
                    "</small></span>",
                  i === o.Track ? "choice selected" : "choice",
                ),
              )
              .join("");
      c +=
        (page === "Mode" && o.Mode < 3
          ? opt(
              "AutoCircuit",
              ["Stay here", "Auto-start next map"],
              s.AutoCircuit,
              "After each round",
            )
          : "") +
        (page === "Mode" && o.Mode === 4
          ? "<p>Explore Pine Valley. Take any road or head into Wildwood beyond town. Repair or press R to return to town with full health.</p>"
          : opt("Time", periods, o.Time) +
            opt("Weather", forecasts, o.Weather)) +
        btn("Home", "Confirm", "primary");
    }
    if (page === "Career")
      c =
        `<label>Driver<input maxlength="14" value="${escapeName(p.name)}" id="username"></label>` +
        row("Level " + level, p.xp + " XP") +
        row("Wins", p.wins) +
        row("Garage", p.owned.length + " / " + cars.length) +
        "<h3>Achievements " +
        p.awards.length +
        "/22</h3><p>" +
        (p.awards.join(" • ") || "Finish your first event to earn a badge.") +
        "</p><p>Missions • Win three circuits, reach 250 km/h or score 5,000 drift points. Each badge pays 100 CR.</p>";
    if (page === "Records")
      c =
        "<h3>Time Attack</h3>" +
        names.map((x, i) => row(x, time(p.records[i]?.time))).join("") +
        "<h3>Drift bests</h3>" +
        names
          .map((n, i) =>
            row(
              n,
              number(
                Math.max(
                  0,
                  ...p.history
                    .filter((r) => r.track === i && r.mode === 2)
                    .map((r) => r.score),
                ),
              ) + " pts",
            ),
          )
          .join("") +
        "<h3>Recent races</h3>" +
        (p.history
          .slice(0, 12)
          .map((x) =>
            row(
              names[x.track] + " • " + modes[x.mode],
              x.mode === 2
                ? x.score + " pts"
                : (x.mode ? "" : "#" + x.pos + " • ") + time(x.time),
            ),
          )
          .join("") || "<p>No finishes yet</p>");
    if (page === "Settings")
      c =
        opt("Quality", quality, s.Quality) +
        [
          "Scale",
          "Steering",
          "Camera",
          "Master",
          "Engine",
          "Opponents",
          "Music",
          "Ambience",
          "Interface",
          "Effects",
        ]
          .map(
            (k) =>
              `<label>${k}<input type=range data-range="${k}" value="${s[k]}" min="${["Scale", "Steering", "Camera"].includes(k) ? 50 : 0}" max="${["Steering", "Camera"].includes(k) ? 150 : 100}"></label>`,
          )
          .join("") +
        [
          "Sound",
          "Ghost",
          "Shake",
          "Touch",
          "FPS",
          "WeatherFX",
          "Shadows",
          "Vegetation",
          "AutoCircuit",
          "Terrain",
          "Distance",
          "Reflections",
          "Particles",
        ]
          .map((k) =>
            opt(
              k,
              ["Off", "On"],
              s[k],
              k === "AutoCircuit" ? "Auto-start next map" : k,
            ),
          )
          .join("") +
        btn("Controls", "Controls") +
        btn("Limit", s.Limit + " FPS") +
        btn("Full", "Fullscreen") +
        btn("Reset", "Reset progress");
    if (page === "Elite tuning") {
      c =
        "<p>Set the six upgrades for each Elite driver. Their driving skill follows the race difficulty.</p>" +
        drivers
          .slice(0, 4)
          .map((name) =>
            opt(name, ["Max upgrades", "Level 2", "Level 1", "Stock"], o[name]),
          )
          .join("") +
        btn("Mode", "Apply", "primary");
    }
    if (page === "Controls")
      c =
        Object.entries(controls)
          .map(([key, name]) =>
            row(
              name,
              btn(
                "bind" + key,
                (s.Bindings[key] || key).replace("Key", ""),
                "mini",
              ),
            ),
          )
          .join("") + btn("DefaultKeys", "Defaults");
    if (page === "Credits")
      c =
        "<p>VELOCITY X</p><p>Original circuits and chassis work • Car Concept by Eric Chadwick / Darmstadt Graphics Group (CC BY 4.0), adapted. Poly Haven (CC0). Engine loops by domasx2, Looneybits and DerMeehdrescher. See ASSETS.md for licenses.</p><p>Three.js • MIT<br>Inter, Barlow Condensed and Orbitron • SIL Open Font License</p>";
    if (page === "How to play")
      c =
        [
          ["Accelerate", "W / ↑"],
          ["Brake or reverse", "S / ↓"],
          ["Steer", "A D / ← →"],
          ["Drift • hold while steering", "Space"],
          ["Nitro", "Shift"],
          ["Camera / recovery", "C / R"],
          ["Lights / sound", "L / M"],
          ["Photo / look back", "P / hold B"],
          ["Pause", "Esc"],
          ["Open World • repair", "R"],
        ]
          .map((x) => row(...x))
          .join("") +
        "<p>Brake before tight corners. Release the handbrake to bank a slide. Clean driving restores boost. Drag to orbit the showroom car and scroll to zoom.</p>";
    c = `<div class="veil"><section class="panel">${back}<h2>${title}</h2>${c}</section></div>`;
  }
  return header + c + footer + '<div id="toast"></div>';
}
function escapeName(n) {
  return n.replace(/[^a-zA-Z0-9 _-]/g, "");
}
function valleyMap(route) {
  const loop = Array.from({ length: 72 }, (_, i) => {
    const a = (i * Math.PI * 2) / 72;
    const p = route.at((route.length * i) / 72);
    return `${-p.x},${-p.z}`;
  }).join(" ");
  return `<svg class="map valley" viewBox="-3400 -3400 6800 6800"><rect x="-3400" y="-3400" width="6800" height="6800" fill="#153634"/><rect x="-180" y="-140" width="360" height="280" fill="#344856"/>${roads.map((v) => `<path d="M${v} -480V480M-480 ${v}H480" stroke="#abc9c3" stroke-width="12"/>`).join("")}<path d="M0 480 V${-route.at(0).z}" stroke="#d3c291" stroke-width="32"/><polygon points="${loop}" fill="none" stroke="#d3c291" stroke-width="47"/><path id="marker" d="M0 -45L29 32 0 19 -29 32Z" fill="#00eaff" stroke="#05141f" stroke-width="8"/></svg>`;
}
export function hud(r, p) {
  return `<div id="hud" class="${p.settings.Touch || navigator.maxTouchPoints > 0 ? "touch" : ""}"><div id="cockpit"><div class="wheel"><b>VX</b></div></div><div class="streaks"></div><button id="rocket" data-key="Rocket" aria-label="Hold to accelerate and boost" title="Hold to accelerate and boost"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 13c2.8-6.1 8-10.7 15-11 0 7-5 12.5-11 15zM8 11H3l3-4 6-1M13 16v5l4-3 1-6M7 17l-3 3m0-4-2 2m6 2-2 2"/><circle cx="16" cy="8" r="2"/></svg></button><div id="position"></div><div id="timer"></div><div class="tools">${r.open ? btn("Repair", "Repair", "repair") : ""}${btn("Cam", icon("camera"), "square", "Camera") + btn("Paused", icon("pause"), "square", "Pause")}</div><div class="radar">${r.open ? valleyMap(r.route) : map(r.t)}</div><div id="speed"></div><div id="notice"></div><div class="pad">${["KeyA", "KeyD", "Space", "ShiftLeft", "KeyS", "KeyW"].map((x, i) => '<button aria-label="' + controls[x] + '" data-key="' + x + '">' + [icon("left"), icon("right"), "Drift", "N₂O", "▼", "▲"][i] + "</button>").join("")}</div></div>`;
}
export function display(r, p, view = 0) {
  let hud = document.querySelector("#hud");
  hud.classList.toggle("boost", r.me.boost);
  hud.style.setProperty(
    "--charge",
    Math.round((r.me.nitro / r.me.spec.n) * 100) + "%",
  );
  hud.classList.toggle("avoid", !!r.warning);
  hud.classList.toggle("driver", view === 3);
  hud.style.setProperty("--turn", r.me.steer * 58 + "deg");
  let me = r.me,
    v = Math.abs(me.v),
    s = r.clock,
    m = r.mode;
  const set = (id, x) => {
    let e = document.getElementById(id);
    if (e.innerHTML !== x) e.innerHTML = x;
  };
  set(
    "position",
    r.open
      ? `<small>${r.zone}</small><strong class="life" style="color:${r.hp <= 10 ? "#ff643f" : "#82ffce"}">${r.hp}%</strong><progress max="100" value="${r.hp}"></progress>`
      : m === 3
        ? r.track === 7
          ? `<small>Wildwood 15 • ${((((me.s % 15000) + 15000) % 15000) / 1000).toFixed(2)} km</small><h3>${region(me.s)}</h3>`
          : "<small>Free drive</small><h3>" + names[r.track] + "</h3>"
        : `<small>${modes[m]}</small><h3>${m === 0 ? "P" + r.pos + " / " + r.all.length : m === 1 ? "Sector " + Math.min(3, me.cp + 1) : number(Math.floor(r.score + r.bank)) + " PTS"}</h3>${m === 0 ? "LAP " + r.lap + " / " + r.laps : m === 1 ? "GOLD " + time(r.t.targets[0]) : "GOAL 5,000 • " + Math.round(Math.abs(me.slide) * 57.3) + "° • " + r.combo.toFixed(1) + "s"}`,
  );
  set(
    "timer",
    m >= 3
      ? ""
      : r.invalid
        ? "INVALID"
        : time(Math.max(0, s - me.lapStart)) +
          "<small>BEST " +
          time(m === 1 ? p.records[r.track]?.time : r.best) +
          " • CP " +
          me.cp +
          "/" +
          r.laps * 3 +
          "</small>",
  );
  set(
    "speed",
    `<b>${me.v < 0 ? "R" : me.gear}</b> ${Math.round(v * 3.6)} <small>KM/H</small><div class="rpm"><i style="width:${(me.rpm / me.spec.redline) * 100}%"></i></div><div class="nitro"><i style="width:${(me.nitro / me.spec.n) * 100}%"></i></div><small>NITRO</small>`,
  );
  set(
    "notice",
    r.open
      ? !r.hp
        ? "Wrecked • Repair"
        : r.burn
          ? "Engine fire"
          : r.ttl > 0
            ? r.notice
            : ""
      : r.warning ||
          (s < 0
            ? Math.ceil(-s)
            : s < 0.72
              ? "GO!"
              : me.v < -1
                ? "Wrong way"
                : r.drifting
                  ? [
                      "Nice drift",
                      "Great drift",
                      "Perfect drift",
                      "Drift master",
                      "Drift master",
                    ][r.mult - 1] +
                    " ×" +
                    r.mult +
                    " +" +
                    Math.floor(r.bank)
                  : r.ttl > 0
                    ? r.notice
                    : ""),
  );
  if (r.open) {
    document
      .querySelector("#marker")
      .setAttribute(
        "transform",
        `translate(${-r.X} ${-r.Z}) rotate(${(-r.heading * 180) / Math.PI}) scale(5)`,
      );
    return;
  }
  let svg = document.querySelector(".radar svg");
  r.all.forEach((car, i) => {
    let point = svg.children[i + 1],
      xy = r.t.map(car.s);
    if (!point) {
      point = document.createElementNS(svg.namespaceURI, "circle");
      point.setAttribute("r", car.elite ? 4 : 3);
      if (car.elite) point.classList.add("elite-dot");
      svg.append(point);
    }
    point.setAttribute("cx", xy[0]);
    point.setAttribute("cy", xy[1]);
  });
}

export function photoPanel(l) {
  return `<div class="panel lens"><small>PHOTO MODE • Drag to orbit</small>
${[
  ["height", 0.6, 5],
  ["zoom", 3.6, 10],
  ["fov", 25, 85],
]
  .map(
    ([k, min, max]) =>
      `<label>${k}<input type="range" min="${min}" max="${max}" step=".1" data-range="${k}" value="${l[k]}"></label>`,
  )
  .join("")}
${opt("Filter", ["Natural", "Mono", "Sepia", "Vivid"], 0) + btn("Capture", "Save JPG", "primary") + btn("Hide", "Hide controls") + btn("Paused", "Back")}</div>${btn("Hide", "Show", "reveal")}`;
}
