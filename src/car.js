import * as T from "three";
import { paint } from "./data.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export const basic = (color) => new T.MeshBasicMaterial({ color }),
  metal = (color, metalness = 0.55, roughness = 0.24) =>
    new T.MeshStandardMaterial({ color, metalness, roughness });
export function mesh(root, g, m, x = 0, y = 0, z = 0) {
  let o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  root.add(o);
  return o;
}
export function box(o, m, x, y, z, w, h, d) {
  return mesh(o, new T.BoxGeometry(w, h, d), m, x, y, z);
}
export function surface(root, m, rows) {
  let geo = new T.BufferGeometry(),
    idx = [],
    n = rows[0].length;
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      let a = i * n + j;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  geo.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  m.side = T.DoubleSide;
  return mesh(root, geo, m);
}
export function batch(root) {
  let groups = new Map();
  for (let o of [...root.children])
    if (o.isMesh) {
      o.updateMatrix();
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
      g.applyMatrix4(o.matrix);
      g.deleteAttribute("uv");
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!groups.has(o.material)) groups.set(o.material, []);
      groups.get(o.material).push(g);
      root.remove(o);
    }
  for (let [m, gs] of groups) mesh(root, mergeGeometries(gs), m);
}
let sharedGlow;
export function glowTexture() {
  if (sharedGlow) return sharedGlow;
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let ctx = c.getContext("2d"),
    g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  g.addColorStop(0, "white");
  g.addColorStop(0.45, "#ffffff88");
  g.addColorStop(1, "#ffffff00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  sharedGlow = new T.CanvasTexture(c);
  sharedGlow.userData.shared = true;
  return sharedGlow;
}
export function pool(root, color, w, l, opacity = 0.85, y = 0.014) {
  let m = new T.MeshBasicMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    depthWrite: false,
    opacity,
  });
  let o = mesh(root, new T.PlaneGeometry(w, l), m, 0, y);
  o.rotation.x = -Math.PI / 2;
  return o;
}
// Bake the small opaque parts into one vertex-colored mesh per wheel or body.
// Leave lamps separate so brake lights remain live at every quality setting.
function bakeParts(root, keep = []) {
  let parts = [];
  for (let o of [...root.children]) {
    if (!o.isMesh || keep.includes(o.material)) continue;
    let g = o.geometry,
      colors = new Float32Array(3 * g.attributes.position.count);
    for (let i = 0; i < colors.length; i += 3)
      o.material.color.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
    root.remove(o);
  }
  if (parts.length)
    mesh(
      root,
      mergeGeometries(parts),
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    );
}
export function car(id, style = {}, cheap = false, low = false) {
  let root = new T.Group(),
    body = new T.Group();
  root.add(body);
  let color = metal(
      paint[style.paint ?? id],
      0.58,
      style.paint === 14 ? 0.72 : 0.21,
    ),
    dark = metal(0x10151b, 0.44, 0.39),
    glass = metal(0x091423, 0.74, 0.115),
    silver = metal(0xaab5c0, 0.78, 0.22),
    rubber = metal(0x101013, 0.04, 0.79),
    rim = [silver, dark, metal(0xe59b36)][style.wheel || 0],
    led = basic(0xe6ffff),
    tail = basic(0xff1229),
    stripe = metal(0xe9edfa);
  let [height, back, nose, width, rake] = [
    [1.33, -1.7, 0.61, 1, 0.95],
    [1.44, -1.42, 0.78, 1, 1.04],
    [1.29, -1.92, 0.56, 0.98, 0.86],
    [1.82, -2.05, 0.9, 1, 1.22],
    [1.26, -1.8, 0.61, 1.035, 1.18],
    [1.2, -1.97, 0.5, 1.04, 1.38],
    [1.16, -2, 0.46, 1.06, 1.41],
    [1.21, -1.9, 0.54, 1.04, 1.3],
  ][id];
  root.scale.x = width;
  root.scale.z = [1, 1.08, 0.95, 1.06, 1.035, 1.06, 1.11, 1.02][id];
  let stations = [
    [-2.31, 0.83, 0.83],
    [-2.23, 0.98, 0.92],
    [-1.82, 1.04, 0.97],
    [-1.43, 1.07, 0.99],
    [-0.93, 1.026, 0.91],
    [-0.38, 0.976, 0.86],
    [0.64, 0.969, 0.83],
    [1.04, 1.014, 0.81],
    [1.48, 1.045, 0.79],
    [1.84, 1.018, nose + 0.105],
    [2.14, 0.94, nose],
    [2.31, 0.77, nose - 0.065],
  ];
  function sample(z) {
    let i = stations.findIndex((s) => s[0] >= z);
    if (i <= 0) return stations[0];
    let a = stations[i - 1],
      b = stations[i];
    return a.map((v, j) =>
      T.MathUtils.lerp(v, b[j], (z - a[0]) / (b[0] - a[0])),
    );
  }
  let zs = [-2.31, 2.31];
  for (let i = 1; i < (cheap ? 26 : 74); i++)
    zs.push(-2.31 + (4.62 * i) / (cheap ? 26 : 74));
  for (let sign of [-1, 1])
    for (let i = 0; i <= 2; i++)
      zs.push(sign * 1.43 + Math.cos((i * Math.PI) / 2) * 0.436);
  zs.sort((a, b) => a - b);
  zs = [...new Set(zs)];
  for (let s of [-1, 1]) {
    let rows = zs.map((z) => {
      let [, w, h] = sample(z),
        d = Math.abs(Math.abs(z) - 1.43),
        f = Math.max(0, 1 - (d * d) / 0.45),
        bottom =
          d <= 0.437
            ? 0.37 + Math.sqrt(Math.max(0, 0.436 ** 2 - d * d))
            : 0.175;
      h += id === 3 ? 0.19 : 0;
      let edge = Math.max(h - 0.05 + 0.155 * f, bottom + 0.045);
      return [
        [0, h, z],
        [s * w * 0.51, h - 0.012, z],
        [s * w * 0.69, h - 0.017 + 0.094 * f, z],
        [s * w * 0.8, edge + 0.025, z],
        [s * w * 0.958, edge, z],
        [s * w, edge - 0.055, z],
        [s * w * 1.005, bottom + (edge - bottom) * 0.61, z],
        [s * w * 0.998, bottom, z],
        [s * w * 0.92, bottom, z],
        [s * w * 0.84, 0.19, z],
        [0, 0.16, z],
      ];
    });
    surface(body, color, rows);
    for (let row of [rows[0], rows.at(-1)])
      surface(body, color, [row, row.map(([x, y, z]) => [x, 0.18, z])]);
    let roof = height,
      base = id === 3 ? 1.01 : 0.824;
    let cabin = [
      [back, 0.82, base + 0.1],
      [back + 0.22, 0.8, base + 0.19],
      [id === 3 ? -1.64 : -0.81, id === 3 ? 0.773 : 0.702, roof - 0.035],
      [id === 3 ? -1.42 : -0.57, id === 3 ? 0.768 : 0.695, roof],
      [-0.06, 0.692, roof],
      [0.16, 0.704, roof - 0.045],
      [rake, 0.867, base],
    ];
    if (id === 3) {
      box(body, dark, s * 0.648, 1.852, -0.69, 0.046, 0.052, 1.57);
      box(body, dark, s * 0.808, 1.378, -0.51, 0.058, 0.768, 0.102).rotation.z =
        s * 0.184;
    }
    let canopy = cabin.map(([z, w, y]) => [
      [0, y, z],
      [s * w * 0.77, y - 0.014, z],
      [s * w, y - 0.049, z],
      [s * 0.879, base - 0.025, z],
    ]);
    surface(body, glass, canopy);
    surface(
      body,
      color,
      canopy
        .slice(2, 6)
        .map((r) => r.slice(0, 3).map(([x, y, z]) => [x, y + 0.009, z])),
    );
    surface(
      body,
      color,
      canopy
        .slice(0, 3)
        .map((r) => r.slice(2).map(([x, y, z]) => [x + s * 0.01, y, z])),
    );
    for (let i of [2, 3, 4, 5]) {
      let strip = canopy.slice(i, i + 2).map((r) => {
        let [x, y, z] = r[2];
        return [
          [x - s * 0.038, y + 0.022, z],
          [x + s * 0.022, y + 0.007, z],
          [x + s * 0.028, y - 0.034, z],
        ];
      });
      surface(body, color, strip);
    }
    if (style.stripe)
      surface(
        body,
        stripe,
        rows.map((r) => [
          [s * 0.03, r[0][1] + 0.004, r[0][2]],
          [s * 0.18, r[0][1] - 0.004, r[0][2]],
        ]),
      );
    box(body, dark, s * 0.95, 0.16, 0, 0.145, 0.088, 1.99);
    surface(body, dark, [
      [
        [s * 1.01, 0.28, -0.95],
        [s * 1.041, 0.736, -0.95],
      ],
      [
        [s * 0.989, 0.24, -0.39],
        [s * 0.989, 0.5, -0.39],
      ],
    ]);
    // Door shut lines, sill trim and bonnet crease
    let seam = basic(0x08152a);
    surface(body, seam, [
      [
        [s * 0.977, 0.76, 0.66],
        [s * 0.98, 0.76, 0.673],
      ],
      [
        [s * 0.991, 0.4, 0.696],
        [s * 0.992, 0.4, 0.707],
      ],
      [
        [s * 0.986, 0.2, 0.58],
        [s * 0.986, 0.2, 0.59],
      ],
    ]);
    box(body, color, s * 1.019, 0.192, 0, 0.041, 0.051, 1.97);
    if (!cheap) {
      let trim = metal(0x253343);
      for (let i = 0; i < 4; i++)
        box(
          body,
          trim,
          s * 0.692,
          0.212 + 0.03 * i,
          2.311,
          0.242,
          0.014,
          0.021,
        ).rotation.y = s * 0.39;
      for (let i = 0; i < 5; i++)
        box(
          body,
          dark,
          s * 0.419,
          sample(1.16 + i * 0.061)[2] - 0.004 + (id === 3 ? 0.19 : 0),
          1.16 + i * 0.061,
          0.177,
          0.009,
          0.029,
        );
    }
    box(body, dark, s * 0.985, 0.736, -0.4, 0.02, 0.032, 0.22);
    box(body, dark, s * 0.95, base + 0.046, 0.58, 0.27, 0.045, 0.066);
    let mirror = mesh(
      body,
      new T.SphereGeometry(1, 14, 8),
      color,
      s * 1.108,
      base + 0.098,
      0.57,
    );
    mirror.scale.set(0.145, 0.066, 0.112);
    // Sculpt a solid headlamp bezel that follows the leading fender.
    let fasciaBlack = basic(0x080e18);
    function fascia(rows, m, depth) {
      surface(body, m, rows);
      for (let edge of [
        rows[0],
        rows[1],
        [rows[0][0], rows[1][0]],
        [rows[0][1], rows[1][1]],
      ])
        surface(body, fasciaBlack, [
          edge,
          edge.map(([x, y, z]) => [x * 0.93, y - 0.087, z - depth]),
        ]);
    }
    let lamp = (y, z, dy, dz, x = 0.405, w = 0.51) => [
      [
        [s * x, y, z],
        [s * (x + w), y + dy, z + dz],
      ],
      [
        [s * x, y + 0.024, z],
        [s * (x + w), y + dy + 0.024, z + dz],
      ],
    ];
    let baseline = nose - 0.18 + (id === 3 ? 0.19 : 0);
    fascia(
      [
        [
          [s * 0.32, baseline, 2.332],
          [s * 0.754, baseline + 0.018, 2.332],
        ],
        [
          [s * 0.398, baseline + 0.095, 2.332],
          [s * 0.754, baseline + 0.11, 2.332],
        ],
      ],
      fasciaBlack,
      0.12,
    );
    for (let j = 0; j < 2; j++)
      surface(
        body,
        led,
        lamp(baseline + 0.018 + j * 0.039, 2.338, 0.016, 0, 0.391, 0.34),
      );
    fascia(
      [
        [
          [s * 0.42, 0.194, 2.345],
          [s * 0.929, 0.194, 2.172],
        ],
        [
          [s * 0.625, nose - 0.21, 2.349],
          [s * 0.948, nose - 0.113, 2.156],
        ],
      ],
      dark,
      0.16,
    );
    surface(body, dark, [
      [
        [0, 0.191, 2.35],
        [s * 0.37, 0.191, 2.35],
      ],
      [
        [0, nose - 0.157, 2.35],
        [s * 0.564, nose - 0.157, 2.35],
      ],
    ]);
    for (let j = 0; j < 3; j++)
      box(body, dark, 0, 0.236 + j * 0.051, 2.36, 0.79, 0.018, 0.025);
    surface(body, dark, [
      [
        [0, 0.122, 2.41],
        [s * 0.986, 0.122, 2.209],
      ],
      [
        [0, 0.17, 2.41],
        [s * 0.986, 0.17, 2.209],
      ],
      [
        [0, 0.17, 2.12],
        [s * 0.986, 0.17, 1.9],
      ],
    ]);
    box(body, dark, s * 0.904, 0.37, -2.19, 0.155, 0.39, 0.16);
    for (let j = 0; j < 2; j++) {
      let x = s * (0.57 + j * 0.165);
      mesh(
        body,
        new T.CylinderGeometry(0.083, 0.085, 0.19, 16),
        silver,
        x,
        0.244,
        -2.32,
      ).rotation.x = Math.PI / 2;
      mesh(
        body,
        new T.CircleGeometry(0.067, 16),
        basic(0x020205),
        x,
        0.244,
        -2.421,
      ).rotation.y = Math.PI;
    }
    if (style.wing) box(body, dark, s * 0.582, 1.036, -2, 0.044, 0.275, 0.128);
  }
  box(body, dark, 0, 0.46, -2.316, 1.73, 0.084, 0.078);
  for (let s of [-1, 1]) {
    box(body, dark, s * 0.664, 0.372, -2.326, 0.411, 0.098, 0.048);
    for (let j = 0; j < 3; j++)
      box(
        body,
        dark,
        s * 0.624,
        0.951 - j * 0.02,
        -1.91 - j * 0.084,
        0.38,
        0.022,
        0.05,
      );
  }
  box(body, dark, 0, 0.612, -2.315, 1.78, 0.256, 0.054);
  box(body, dark, 0, 0.204, -2.251, 1.64, 0.19, 0.248);
  for (let i = -3; i <= 3; i++)
    box(body, dark, i * 0.125, 0.158, -2.35, 0.032, 0.21, 0.2);
  for (let s of [-1, 1])
    for (let j = 0; j < 2; j++)
      box(body, tail, s * 0.544, 0.625 + j * 0.067, -2.35, 0.653, 0.031, 0.03);
  box(body, tail, 0, 0.692, -2.35, 0.5, 0.014, 0.03);
  // Rear badge and license panel
  let plate = document.createElement("canvas");
  plate.width = 256;
  plate.height = 64;
  let ctx = plate.getContext("2d");
  ctx.fillStyle = "#07131c";
  ctx.fillRect(0, 0, 256, 64);
  ctx.font = "italic 900 38px sans-serif";
  ctx.fillStyle = "white";
  ctx.fillText("VELOCITY", 12, 46);
  ctx.fillStyle = "#00dfff";
  ctx.fillText("X", 216, 46);
  let badge = mesh(
    root,
    new T.PlaneGeometry(0.54, 0.136),
    new T.MeshBasicMaterial({ map: new T.CanvasTexture(plate) }),
    0,
    0.426,
    -2.375,
  );
  badge.rotation.y = Math.PI;
  box(body, silver, 0, nose - 0.132, 2.333, 0.091, 0.046, 0.016);
  if (style.wing)
    box(body, style.wing === 2 ? color : dark, 0, 1.18, -2, 2.09, 0.054, 0.25);
  batch(body);
  if (cheap && low) bakeParts(body, [tail, led]);
  let wheels = [];
  for (let s of [-1, 1])
    for (let f of [-1, 1]) {
      let pivot = new T.Group(),
        o = new T.Group();
      root.add(pivot);
      pivot.add(o);
      pivot.position.set(s * 0.899, 0.383, f * 1.43);
      function cyl(r, d, x, m) {
        mesh(
          o,
          new T.CylinderGeometry(r, r, d, cheap ? 16 : 40),
          m,
          s * x,
        ).rotation.z = Math.PI / 2;
      }
      cyl(0.391, 0.262, 0, rubber);
      cyl(0.312, 0.018, 0.131, rim);
      cyl(0.276, 0.022, 0.135, dark);
      cyl(0.21, 0.023, 0.14, metal(0x5d6066));
      cyl(0.065, 0.05, 0.15, rim);
      if (!cheap) {
        cyl(0.048, 0.056, 0.156, dark);
        for (let j = 0; j < 5; j++) {
          let a = j * 1.25664;
          let lug = mesh(
            o,
            new T.CylinderGeometry(0.008, 0.008, 0.02, 6),
            silver,
            s * 0.182,
            0.041 * Math.cos(a),
            0.041 * Math.sin(a),
          );
          lug.rotation.z = Math.PI / 2;
        }
        box(o, metal(0xff3600), s * 0.15, 0, 0.19, 0.014, 0.185, 0.055);
        for (let r of [0.31, 0.343, 0.362])
          mesh(
            o,
            new T.TorusGeometry(r, 0.005, 5, 48),
            rubber,
            s * 0.132,
          ).rotation.y = Math.PI / 2;
      }
      let n = cheap && low ? 5 : style.rim ? 12 : 7;
      for (let j = 0; j < n; j++) {
        let a = (j * 2 * Math.PI) / n;
        box(
          o,
          rim,
          s * 0.164,
          0.16 * Math.cos(a),
          0.16 * Math.sin(a),
          0.025,
          0.266,
          0.026,
        ).rotation.x = a + 0.13;
        if (!cheap)
          box(
            o,
            rim,
            s * 0.165,
            0.16 * Math.cos(a + 0.16),
            0.16 * Math.sin(a + 0.16),
            0.024,
            0.266,
            0.022,
          ).rotation.x = a + 0.03;
      }
      batch(o);
      if (cheap) bakeParts(o);
      wheels.push({ pivot, o, f });
    }
  let shadow = pool(root, 0, 4.65, 7.7, 1, 0.014);
  if (!cheap) {
    pool(root, 0, 3.6, 6.8, 1, 0.021);
    for (let s of [-1, 1])
      for (let f of [-1, 1]) {
        let patch = pool(root, 0, 0.95, 1.9, 1, 0.027);
        patch.position.set(0.91 * s, 0.027, 1.43 * f);
      }
  }
  if (style.glow)
    pool(root, style.glow === 1 ? 0x00cfff : 0xff3311, 4.8, 6, 0.67, 0.024);
  let beam = pool(root, 0xd0eaff, 5, 13, 0.33, 0.055);
  beam.position.z = 6;
  let lamps = [];
  for (let s of [-1, 1])
    for (let back of [false, true]) {
      if (cheap && (!back || low)) continue;
      let sprite = new T.Sprite(
        new T.SpriteMaterial({
          color: back ? 0xff1122 : 0x73cdff,
          map: glowTexture(),
          blending: T.AdditiveBlending,
          transparent: true,
          opacity: 0.64,
          depthWrite: false,
        }),
      );
      sprite.position.set(
        s * 0.621,
        back ? 0.664 : nose - 0.11 + (id === 3 ? 0.19 : 0),
        back ? -2.42 : 2.36,
      );
      sprite.scale.set(0.92, 0.48, 1);
      root.add(sprite);
      lamps.push({ sprite, back });
    }
  return { root, body, wheels, tail, led, beam, lamps, shadow };
}
