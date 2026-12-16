import { sweep } from "./woodland.js";
import { blenderTree } from "./nature.js";
import { art } from "./assets.js";
import { terrain, facilities } from "./nature.js";
import { climate } from "./climate.js";
import * as T from "three";
import { mesh, box, surface, batch, basic, metal, pool } from "./car.js";
function texture(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}
function gradient(c, w, h, colors) {
  let g = c.createLinearGradient(0, 0, 0, h);
  colors.forEach(([t, col]) => g.addColorStop(t, col));
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}
let sharedEnv;
export function light(scene, day = false, warm = false) {
  let env =
    sharedEnv ??
    texture(1024, 512, (c, w, h) => {
      gradient(c, w, h, [
        [0, "#8095af"],
        [0.32, "#dbeeff"],
        [0.48, "#233044"],
        [0.51, "#10151d"],
        [0.64, "#74889b"],
        [1, "#121725"],
      ]);
      for (let i = 0; i < 12; i++) {
        c.fillStyle = i % 2 ? "#f0fbff" : "#111922";
        c.fillRect(i * 89, 100 + (i % 3) * 30, 65, 95);
      }
      c.fillStyle = "white";
      c.fillRect(0, 215, 1024, 9);
      c.fillRect(0, 176, 1024, 6);
      c.fillStyle = "#071221";
      c.fillRect(0, 179, 1024, 11);
    });
  sharedEnv = env;
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = art.studio || env;
  scene.environmentIntensity = 1.25;
  scene.add(new T.HemisphereLight(0xc9e2ff, 0xaabada, day ? 1.52 : 0.68));
  let sun = new T.DirectionalLight(
    warm ? 0xffba77 : 0xfffaff,
    day ? 2.28 : 1.65,
  );
  sun.position.set(4, 7, 2);
  scene.add(sun);
  let edge = new T.DirectionalLight(day ? 0xffeecc : 0x59caff, 2.3);
  edge.position.set(-4, 3, -4);
  scene.add(edge);
}
function asphalt() {
  return texture(512, 512, (c, w, h) => {
    let d = c.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      let v = 74 + Math.random() * 43 + Math.random() * 12;
      d.data.set([v, v + 3, v + 7, 255], 4 * i);
    }
    c.putImageData(d, 0, 0);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = "#161d280f";
      c.fillRect(
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 4,
        80,
      );
    }
  });
}
export function studio() {
  let scene = new T.Scene();
  scene.background = new T.Color(0x091425);
  scene.fog = new T.FogExp2(0x0c2040, 0.013);
  light(scene);
  scene.environmentIntensity = 0.67;
  scene.children[0].intensity = 0.74;
  scene.children[1].intensity = 1.68;
  scene.userData.garageRim = scene.children[2];
  scene.userData.studioHaze = [];
  let floor = asphalt();
  floor.repeat.set(19, 19);
  let mat = new T.MeshStandardMaterial({
    map: floor,
    color: 0x536479,
    roughness: 0.41,
    metalness: 0.48,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  let plane = mesh(scene, new T.PlaneGeometry(86, 86), mat);
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = -2;
  let lamp = basic(0xe4fcff),
    blue = basic(0x29d3ff),
    frame = metal(0x0c1421),
    g = new T.Group();
  scene.add(g);
  for (let i = -8; i <= 8; i++) {
    box(g, frame, i * 3, 0.002, 0, 0.012, 0.002, 46);
    box(g, frame, 0, 0.002, i * 3, 46, 0.002, 0.012);
  }
  for (let j = 0; j < 12; j++) {
    let wall = new T.Group();
    wall.rotation.y = (j * Math.PI) / 6;
    box(wall, frame, 0, 3, -13, 7.1, 6, 0.2);
    for (let i = -3; i <= 3; i++)
      box(wall, frame, i, 3, -12.84, 0.052, 6, 0.18);
    box(wall, blue, 0, 0.39, -12.6, 6.8, 0.034, 0.09);
    box(wall, lamp, 0, 3.85, -12.65, 6.68, 0.088, 0.1);
    box(wall, frame, 3.3, 2, -12.48, 0.45, 5, 0.49);
    box(wall, lamp, 3.28, 2.3, -12.2, 0.086, 3.2, 0.08);
    for (let x of [-2.8, 2.8]) {
      box(wall, blue, x, 2, -12.39, 0.044, 3, 0.066).rotation.z =
        x > 0 ? -0.35 : 0.35;
      box(wall, lamp, x * 0.88, 2, -12.36, 0.116, 3, 0.066).rotation.z =
        x > 0 ? -0.35 : 0.35;
    }
    box(wall, blue, 0, 3.21, -12.55, 4.51, 0.042, 0.04);
    scene.add(wall);
    batch(wall);
  }
  for (let i = -4; i <= 4; i++) {
    box(g, lamp, i * 3, 4.2, 0, 0.29, 0.065, 24);
    box(g, frame, i * 3, 4.28, 0, 0.53, 0.08, 24);
  }
  for (let i = -5; i <= 5; i++) {
    box(g, blue, i * 3, 3.47, -5, 2, 0.04, 0.12);
  }
  batch(g);
  for (let r of [3.41, 3.48, 3.69]) {
    let o = mesh(
      scene,
      new T.RingGeometry(r, r + (r === 3.48 ? 0.029 : 0.009), 160),
      r === 3.48 ? blue : frame,
      0,
      0.008,
    );
    o.rotation.x = -Math.PI / 2;
  }
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4,
      x = Math.sin(a) * 9,
      z = Math.cos(a) * 9;
    let o = pool(scene, 0x0077ff, 14, 6, 0.36);
    o.position.set(x, 2, z);
    o.rotation.set(0, a + Math.PI, 0);
    o.renderOrder = 2;
    o.name = "Garage upright blue haze";
    scene.userData.studioHaze.push(o);
    let spot = pool(scene, 0x008dff, 7, 8, 0.34);
    spot.position.set(x, 0.006, z);
  }
  return scene;
}
const skies = [
  ["#030625", "#293985", "#fc6696", "#383456"],
  ["#744980", "#ff9670", "#fff0b6", "#b85b3e"],
  ["#3475a1", "#8cbedf", "#ecf8ff", "#7796a1"],
  ["#0865ce", "#50bdff", "#fffad9", "#38aac2"],
  ["#09091c", "#212b59", "#ff893f", "#333342"],
];
export function environment(t, settings, options) {
  let q = settings.Quality;
  let scene = new T.Scene(),
    id = t.id,
    day = id > 0 && id !== 4,
    sky = skies[id] || skies[2],
    night = !day;
  light(scene, day, id === 1);
  scene.fog = new T.Fog(sky[3], day ? 85 : 60, day ? 440 : 320);
  let dome = mesh(
    scene,
    new T.SphereGeometry(2730, 48, 48),
    new T.MeshBasicMaterial({
      side: T.BackSide,
      fog: false,
      map: texture(2048, 1024, (c, w, h) => {
        gradient(c, w, h, [
          [0, sky[0]],
          [0.34, sky[0]],
          [0.461, sky[1]],
          [0.505, sky[2]],
          [0.6, sky[3]],
          [1, sky[3]],
        ]);
        for (let i = 0; i < 1600; i++) {
          c.fillStyle = night ? "#fff9" : "#ffffff0a";
          let x = Math.random() * w,
            y = 310 + Math.random() * 190;
          c.fillRect(x, y, night ? 1 : 30 + Math.random() * 80, night ? 1 : 2);
        }
        if (day)
          for (let j = 0; j < 75; j++) {
            let x = Math.random() * 2048,
              y = 365 + Math.random() * 113;
            for (let k = 0; k < 32; k++) {
              c.beginPath();
              c.ellipse(
                x + Math.random() * 105,
                y + Math.random() * 8,
                6 + Math.random() * 25,
                Math.random() * 6 + 0.4,
                0,
                0,
                Math.PI * 2,
              );
              c.fillStyle = "#ffffff08";
              c.fill();
            }
          }
        let sun = c.createRadialGradient(1450, 465, 12, 1450, 465, 110);
        sun.addColorStop(0, "#fffad7");
        sun.addColorStop(0.015, "#ffcc7a99");
        sun.addColorStop(1, "#ffd08b00");
        c.fillStyle = sun;
        c.fillRect(1300, 330, 300, 300);
      }),
    }),
  );
  let road =
    (id === 6 ? art.gravel_roadDiffuse : art.asphalt_02Diffuse)?.clone() ||
    asphalt();
  road.userData.shared = false;
  let normal = art.asphalt_02nor_gl?.clone();
  if (normal) {
    normal.userData.shared = false;
    normal.repeat.set(4, t.len / 5);
  }
  road.repeat.set(4, t.len / 5);
  road.anisotropy = 4;
  let white = basic(0xf2f4fc),
    cyan = basic(
      [0x00dcff, 0xff5622, 0xec3344, 0xffbd00, 0xff6412, 0xe82037, 0xe1ab65][
        id
      ],
    ),
    dark = metal(0x1d2635),
    steel = metal(0x69757f),
    ground = basic(
      [0x081629, 0xd58651, 0x3b674b, 0x129dbd, 0x161722, 0x568635, 0x465331][
        id
      ],
    );
  if (id === 3) {
    ground.map = texture(512, 512, (c) => {
      c.fillStyle = "#c9f6ff";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 3900; i++) {
        c.fillStyle = Math.random() > 0.5 ? "#ffffff99" : "#285fa53c";
        c.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          1 + Math.random() * 21,
          1.6,
        );
      }
    });
    ground.map.repeat.set(39, 39);
  }
  box(
    scene,
    ground,
    200,
    [-6, -12, -38, -17, -3, -5, -54][id],
    200,
    2500,
    1,
    2500,
  );
  let n = Math.ceil(t.len / 1.6),
    group = new T.Group();
  scene.add(group);
  function strip(a, b, h, j, m) {
    let rows = [];
    for (let i = 0; i <= n; i++) {
      let s = (t.len * i) / n;
      rows.push([t.world(s, a, h).toArray(), t.world(s, b, j).toArray()]);
    }
    let o = surface(scene, m, rows),
      uv = [];
    for (let i = 0; i <= n; i++) uv.push(0, i / n, 1, i / n);
    o.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    o.receiveShadow = true;
  }
  let rural = [1, 2, 6].includes(id),
    wild = id === 6;
  let roadMat = new T.MeshStandardMaterial({
    map: road,
    normalMap: normal || null,
    normalScale: new T.Vector2(0.42, 0.42),
    color: night ? 0x7e869a : id === 2 ? 0xd4c2ab : 0xc5c6c9,
  });
  // Separate shoulder and running surface to avoid coplanar flicker on banks.
  const edge = wild ? 6.8 : 7.82;
  if (!sweep(scene, t, n, "Pavement", edge, roadMat))
    strip(-edge, edge, 0, 0, roadMat);
  const green = art.sparse_grassDiffuse?.clone();
  if (green) {
    green.userData.shared = false;
    green.repeat.set(id === 2 || wild ? 1 : 3, t.len / 9);
  }
  let grass = new T.MeshStandardMaterial({
    map: green || null,
    color: id === 1 ? 0xe6ac75 : 0x91a567,
  });
  const highwayGold =
    id === 2 && new T.MeshLambertMaterial({ color: 0xffbd35 });
  const highwayWhite =
    id === 2 && new T.MeshLambertMaterial({ color: 0xf7f1dc });
  if (id === 2 || wild) {
    steel.color.set(0x626b6e);
    steel.roughness = 0.52;
    grass.color.set(wild ? 0x87926d : 0xffd581);
  }
  if (rural && !wild)
    for (let s of [-1, 1])
      strip(0.08 * s, 0.205 * s, 0.018, 0.018, highwayGold || basic(0xffb327));
  for (let side of [-1, 1]) {
    let a = side;
    if (!wild) strip(7.42 * a, 7.58 * a, 0.022, 0.022, highwayWhite || white);
    if (rural) {
      if (!sweep(scene, t, n, "WBeam", a, steel.clone())) {
        strip(9.84 * a, 9.84 * a, 0.44, 0.75, steel);
        strip(9.78 * a, 10 * a, 0.75, 0.75, steel);
      }
    } else {
      strip(9.9 * a, 9.9 * a, -0.3, 0.87, steel);
      strip(9.86 * a, 9.86 * a, 0.64, 0.74, cyan);
      strip(9.7 * a, 9.7 * a, 0.08, 0.18, dark);
      strip(9.9 * a, 10.38 * a, 0.87, 0.87, dark);
    }
    strip(edge * a, 10 * a, 0, 0, rural ? grass : ground);
    if (id !== 3 || side === 1)
      strip(9.96 * a, 33 * a, -0.18, -6, day ? grass : ground);
  }
  terrain(scene, t, q, settings);
  if (id === 3) {
    for (let side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        let s = 130 + i * 62;
        let v = t.world(s, side * 11, 5);
        box(scene, white, v.x, v.y, v.z, 1.2, 31, 1.2);
        for (let j = -5; j <= 5; j++) {
          let u = t.world(s + j * 5.5, side * 11, 1),
            top = t.world(s, side * 11, 20);
          let cable = mesh(
            scene,
            new T.CylinderGeometry(0.063, 0.063, u.distanceTo(top), 6),
            white,
          );
          cable.position.lerpVectors(u, top, 0.5);
          cable.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            top.sub(u).normalize(),
          );
        }
      }
  }
  let washes = new Map();
  let instances = new Map();
  function add(geo, m, pos, w, h, d, a = 0, rx = 0, rz = 0) {
    if (!instances.has(m)) instances.set(m, new Map());
    let objs = instances.get(m);
    if (!objs.has(geo)) objs.set(geo, []);
    objs
      .get(geo)
      .push(
        new T.Matrix4().compose(
          pos,
          new T.Quaternion().setFromEuler(new T.Euler(rx, a, rz, "YXZ")),
          new T.Vector3(w, h, d),
        ),
      );
  }
  let centers = Array.from({ length: Math.ceil(t.len / 5) }, (_, i) =>
    t.world(i * 5),
  );
  function clear(pos, radius) {
    return !centers.some(
      (v) => (pos.x - v.x) ** 2 + (pos.z - v.z) ** 2 < (radius + 10) ** 2,
    );
  }
  const palm = id === 3 && settings.Vegetation ? blenderTree(7, q < 2) : null;
  const palmTrunk = new T.CylinderGeometry(0.16, 0.31, 1, 9);
  let cube = new T.BoxGeometry(),
    frond = palmFrond(),
    rock = new T.DodecahedronGeometry(),
    pine = metal(0x12563e),
    trunk = metal(0x604636),
    stone = metal(
      [0x334059, 0xb05535, 0x778293, 0xab7556, 0x444454, 0xababab, 0x777264][
        id
      ],
    ),
    snow = basic(0xdae9f8),
    pink = basic(0xff286c);
  let freight = [0x3c5267, 0x944127, 0x1e5159].map(
    (color) =>
      new T.MeshStandardMaterial({
        color,
        roughness: 0.7,
        map: texture(512, 128, (c) => {
          c.fillStyle = "#bfcad0";
          c.fillRect(0, 0, 512, 128);
          for (let j = 0; j < 512; j += 16) {
            c.fillStyle = "#505558";
            c.fillRect(j, 4, 5, 120);
            c.fillStyle = "white";
            c.fillRect(j + 5, 4, 2, 120);
          }
          c.fillStyle = "#141a22";
          c.fillRect(38, 31, 195, 65);
          c.fillStyle = "#fff";
          c.font = "italic 900 52px sans-serif";
          c.fillText("VX   //", 51, 83);
        }),
      }),
  );
  if (id === 1 || id === 2 || id === 3)
    stone.map = texture(256, 256, (c) => {
      c.fillStyle = "#d9d7d3";
      c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5500; i++) {
        c.fillStyle = Math.random() > 0.5 ? "#65422c25" : "#f6e4be40";
        c.fillRect(
          Math.random() * 256,
          Math.random() * 256,
          Math.random() * 13 + 1,
          1 + Math.random() * 3,
        );
      }
    });
  let windows = [0, 1, 2].map(
    (k) =>
      new T.MeshBasicMaterial({
        map: texture(128, 256, (c, w, h) => {
          c.fillStyle = ["#111835", "#13182c", "#151325"][k];
          c.fillRect(0, 0, w, h);
          for (let i = 0; i < w; i += 9)
            for (let j = 0; j < h; j += 7) {
              c.fillStyle =
                Math.random() < 0.3
                  ? ["#5995e2", "#ffb17d", "#bb93ff"][k]
                  : "#253056";
              c.fillRect(i, j, 6, 3);
            }
        }),
      }),
  );
  let sign = new T.MeshBasicMaterial({
    map: texture(512, 96, (c) => {
      c.fillStyle = "#071225";
      c.fillRect(0, 0, 512, 96);
      c.font = "italic 900 60px sans-serif";
      c.fillStyle = "#fff";
      c.fillText("VELOCITY", 49, 70);
      c.fillStyle = "#00e5ff";
      c.fillText("X  ///", 370, 70);
    }),
  });
  let lamps = basic(0xecefff);
  facilities(scene, t, add, cube, steel, white, dark, sign, windows);
  for (let i = 0; i < t.len / 5; i++) {
    let s = i * 5,
      { a, slope } = t.at(s);
    if (!rural && i % 2 === 0)
      for (let off of [-2.5, 2.5])
        add(cube, white, t.world(s, off, 0.016), 0.12, 0.015, 3.8, a, -slope);
    for (let side of [-1, 1]) {
      let pos = (x, h) => t.world(s, x * side, h);
      if (rural) {
        add(cube, steel, pos(9.96, 0.31), 0.12, 0.88, 0.16, a);
        if ((id === 2 || wild) && i % 3 === 0)
          add(
            cube,
            highwayWhite || white,
            pos(9.76, 0.604),
            0.043,
            0.103,
            0.135,
            a,
          );
      } else
        add(
          cube,
          i % 2 ? cyan : white,
          pos(8, 0.04),
          0.65,
          0.06,
          5.04,
          a,
          -slope,
        );
      if (!rural && i % 5 === 0) {
        add(cube, dark, pos(10.34, 3.4), 0.19, 7, 0.19, a);
        add(cube, steel, pos(9.1, 6.8), 2.75, 0.15, 0.23, a);
        add(cube, lamps, pos(8, 6.69), 1.14, 0.09, 0.33, a);
        if (night)
          add(cube, i % 10 ? cyan : pink, pos(10.18, 3.6), 0.107, 5.4, 0.16, a);
      }
      if (
        i % 3 === 0 &&
        Math.abs(t.curveAt(s)) > 0.009 &&
        side * t.curveAt(s) > 0
      )
        for (let k of [-1, 1])
          add(
            cube,
            cyan,
            pos(9.97, 1.72 + 0.31 * k),
            0.89,
            0.17,
            0.14,
            a,
            0,
            k * side * 0.73,
          );
      if (i % 6 === 0 && night && q > 0) {
        let wash = pool(scene, i % 12 ? 0x00bfff : 0xec2177, 6, 15, 0.16);
        wash.position.copy(pos(6.5, 0.081));
        wash.rotation.set(-Math.PI / 2 - slope, a, 0, "YXZ");
        let color = wash.material.color.getHex();
        if (!washes.has(color)) washes.set(color, [wash.material, []]);
        wash.updateMatrix();
        washes.get(color)[1].push(wash.matrix);
        scene.remove(wash);
      }
      if (i % 4) continue;
      let rand = Math.abs(Math.sin(i * 39.45 + side * 76)),
        h = 12 + rand * 66;
      if (!id) {
        if (!clear(pos(26, 0), 10)) continue;
        add(cube, windows[i % 3], pos(26, h / 2 - 3), 16, h, 17, a);
        if (clear(pos(58, 0), 17))
          add(
            cube,
            windows[(i + 1) % 3],
            pos(58, 44),
            26,
            90 + rand * 95,
            22,
            a,
          );
        add(cube, i % 8 ? cyan : pink, pos(17.9, 8), 0.22, 18, 1, a);
        add(cube, i % 8 ? pink : cyan, pos(17.87, 5), 0.25, 0.25, 17, a);
        if (i % 24 === 0)
          add(cube, sign, pos(16, 6), 10, 2, 0.4, a - side * 0.88);
        if (s > 240 && s < 360) add(cube, dark, pos(5, 8), 10, 1, 20.3, a);
      } else if (id === 4) {
        if (clear(pos(37, 0), 16)) add(cube, stone, pos(37, 4), 25, 14, 19, a);
        for (let j = 0; j < 1 + (i % 3); j++)
          add(
            cube,
            freight[(i + j) % 3],
            pos(16, 1.24 + j * 2.54),
            4,
            2.5,
            14,
            a,
          );
        if (i % 16 === 0) {
          add(cube, steel, pos(25, 17), 2, 35, 2, a);
          add(cube, pink, pos(25, 34.6), 2.15, 0.48, 2.15, a);
        }
      } else {
        if (id === 3 && side === 1 && clear(pos(45, 0), 24))
          add(rock, stone, pos(45, h * 0.1 - 8), 22, h * 0.48, 23, a);
        if (id === 1) {
          let x = 13 + rand * 4;
          add(cube, pine, pos(x, 0.6), 0.36, 5 + rand, 0.36);
          add(cube, pine, pos(x + 0.48, 1.4), 1.1, 0.24, 0.32);
          add(cube, pine, pos(x + 0.93, 2), 0.28, 1.43, 0.28);
          for (let j = 0; j < 4; j++)
            add(
              rock,
              stone,
              pos(18 + j * 4, rand * 2 - 3),
              3 + j,
              rand * 6 + 2,
              6,
              a,
            );
        }
        if (id === 3 && i % 4 === 0 && side === 1) {
          if (palm) {
            const high = 7.8 + rand * 2.7;
            add(...palm, pos(12, -0.44), high, high, high, i * 0.83);
          } else {
            add(palmTrunk, trunk, pos(12, 2), 1, 13, 1);
            for (let j = 0; j < 9; j++) {
              let tip = pos(12, 8.45);
              add(
                frond,
                pine,
                tip,
                1,
                1,
                1,
                j * 2.4 + i,
                0.18 - (j % 3) * 0.21,
              );
            }
          }
        }
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    let s = (i * t.len) / 3,
      a = t.at(s).a;
    for (let side of [-1, 1])
      add(cube, cyan, t.world(s, side * 9.6, 3.85), 0.42, 7.7, 0.45, a);
    add(cube, sign, t.world(s, 0, 7.7), 19.7, 2.6, 0.5, a);
  }
  for (let j = 0; j < 32; j++)
    for (let k = 0; k < 2; k++)
      add(
        cube,
        (j + k) % 2 ? white : dark,
        t.world(0.5 * k, j * 0.5 - 7.75, 0.035),
        0.51,
        0.025,
        0.5,
        t.at(0).a,
      );
  for (let [m, objects] of instances)
    for (let [geo, list] of objects) {
      let o = new T.InstancedMesh(geo, m, list.length);
      o.castShadow = q >= 3;
      list.forEach((matrix, i) => o.setMatrixAt(i, matrix));
      scene.add(o);
    }
  for (let [mat, list] of washes.values()) {
    let inst = new T.InstancedMesh(
      new T.PlaneGeometry(6, 15),
      mat,
      list.length,
    );
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    scene.add(inst);
  }
  const updateClimate = climate(
    scene,
    dome,
    t,
    settings,
    options,
    roadMat,
    lamps,
    windows,
  );
  return {
    scene,
    dome,
    update(camera, race, dt) {
      const light = updateClimate(camera, race, dt);
      scene.userData.animateForest?.(camera, dt, race);
      return light;
    },
  };
}

// Paired leaflets follow the arch of a central stem.
function palmFrond() {
  const pos = [];
  for (let i = 0; i < 22; i++) {
    let u = i / 22,
      z = u * 4.9,
      y = 4.8 * u - 6.4 * u * u,
      w = 0.08 + 0.64 * Math.sin(Math.PI * u) ** 0.66;
    for (let s of [-1, 1]) {
      const a = [0, y, z],
        b = [s * w, y - 0.32, z + 0.56],
        c = [s * w * 0.96, y - 0.34, z + 0.66],
        d = [0, 4.8 * (u + 1 / 22) - 6.4 * (u + 1 / 22) ** 2, z + 0.23];
      pos.push(
        ...a,
        ...b,
        ...c,
        ...a,
        ...c,
        ...d,
        ...c,
        ...b,
        ...a,
        ...d,
        ...c,
        ...a,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
