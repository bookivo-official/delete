import * as T from "three";
import { paint } from "./data.js";
import { referenceSolstice } from "./ref-solstice.js";
import { mountBlenderSolstice, mountBlenderWheel } from "./solstice-asset.js";
import { buildThar, addTharWheelDesign } from "./ref-suv.js";
import { referenceFormula, formulaTireLettering } from "./ref-formula.js";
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
function bakeParts(root, keep = [], flat = false) {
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
      new (flat ? T.MeshBasicMaterial : T.MeshLambertMaterial)({
        vertexColors: true,
        side: T.DoubleSide,
      }),
    );
}
import { BLENDER_APEX_ID, fleet, tall, formula } from "./fleet.js";
import { art, detailWheelModel, fleetModels } from "./assets.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
const sides = [-1, 1],
  V = T.Vector3;
function line(g, m, points, r = 0.012) {
  mesh(
    g,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((p) => new V(...p))),
      points.length * (g.userData.economy ? 1 : 3),
      r,
      g.userData.economy ? 3 : 6,
    ),
    m,
  );
}
function piece(g, m, x, y, z, w, h, d, bevel = 0.025) {
  return mesh(
    g,
    g.userData.economy
      ? new T.BoxGeometry(w, h, d)
      : new RoundedBoxGeometry(w, h, d, 2, bevel),
    m,
    x,
    y,
    z,
  );
}
function oval(g, m, x, y, z, w, h, d) {
  let o = mesh(
    g,
    g.userData.economy
      ? new T.SphereGeometry(1, 8, 6)
      : new T.SphereGeometry(1, 20, 12),
    m,
    x,
    y,
    z,
  );
  o.scale.set(w, h, d);
  return o;
}
function imported(node) {
  return node.geometry.clone().applyMatrix4(node.matrixWorld);
}
function powertrain(
  o,
  s,
  r,
  style,
  cheap,
  open,
  offroad,
  detail,
  { silver, rubber, rim, dark, red, graphite },
  id,
) {
  let k = r / 0.38,
    oWidth = open ? 0.39 : 0.29;
  function rotor(rad, thick, x, m) {
    mesh(
      o,
      new T.CylinderGeometry(rad, rad, thick, cheap ? 12 : 48),
      m,
      s * x,
    ).rotation.z = Math.PI / 2;
  }
  const ridgeWheel = id === 18 && detail && !style.rim;
  if (art.concept && !cheap && !style.rim && !open && !ridgeWheel) {
    for (let [name, m] of [
      ["Mesh_93", rubber],
      ["WheelRearLRim", rim],
      ["WheelRearLBrakeDisc", dark],
      ["WheelRearLBrakePad", red],
    ]) {
      let a = art.concept.getObjectByName(name);
      if (!a) continue;
      let g = imported(a);
      g.translate(-0.98, -0.38, 1.31);
      g.scale(k * 0.93, k, k);
      mesh(o, g, m).rotation.y = s < 0 ? Math.PI : 0;
    }
  } else {
    // A rounded shoulder puts a curved highlight on the tire instead of a
    // razor-straight cylinder edge, without changing its effective radius.
    if (!detail) rotor(r * 0.97, oWidth, 0, rubber);
    else {
      const half = oWidth / 2;
      const shape = [
        [r * 0.79, -half],
        [r * 0.89, -half],
        [r * 0.94, -half * 0.9],
        [r * 0.97, -half * 0.72],
        [r * 0.97, half * 0.72],
        [r * 0.94, half * 0.9],
        [r * 0.89, half],
        [r * 0.79, half],
      ];
      mesh(
        o,
        new T.LatheGeometry(
          shape.map(([x, y]) => new T.Vector2(x, y)),
          40,
        ),
        rubber,
      ).rotation.z = Math.PI / 2;
      const groove = offroad ? 0.013 : 0.006;
      if (!offroad) {
        for (const x of [-0.54, -0.2, 0.2, 0.54])
          mesh(
            o,
            new T.TorusGeometry(r * 0.97, groove, 4, 40),
            graphite,
            x * half,
          ).rotation.y = Math.PI / 2;
      } else {
        for (let j = 0; j < 26; j++) {
          const a = (j * Math.PI) / 13;
          const tread = box(
            o,
            rubber,
            (j % 2 ? -1 : 1) * half * 0.4,
            Math.cos(a) * r * 0.977,
            Math.sin(a) * r * 0.977,
            half * 0.96,
            0.015,
            r * 0.127,
          );
          tread.rotation.x = a;
          tread.rotation.y = j % 2 ? 0.16 : -0.16;
        }
      }
    }
    rotor(r * 0.77, 0.014, oWidth / 2, rim);
    rotor(r * 0.7, 0.016, oWidth / 2 + 0.006, dark);
    rotor(r * 0.54, 0.018, oWidth / 2 + 0.012, silver);
    rotor(r * 0.14, 0.05, oWidth / 2 + 0.02, rim);
    let n = ridgeWheel ? 0 : style.rim ? 12 : 6;
    for (let i = 0; i < n; i++) {
      let a = (i * 2 * Math.PI) / n;
      box(
        o,
        rim,
        s * (oWidth / 2 + 0.03),
        Math.cos(a) * r * 0.4,
        Math.sin(a) * r * 0.4,
        0.025,
        r * 0.7,
        0.028,
      ).rotation.x = a + 0.17;
    }
    if (detail) {
      mesh(
        o,
        new T.TorusGeometry(r * 0.753, 0.008, 5, 40),
        silver,
        s * (oWidth / 2 + 0.017),
      ).rotation.y = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        mesh(
          o,
          new T.CylinderGeometry(0.011, 0.011, 0.009, 6),
          silver,
          s * (oWidth / 2 + 0.036),
          Math.cos(a) * r * 0.112,
          Math.sin(a) * r * 0.112,
        ).rotation.z = Math.PI / 2;
      }
    }
    if (!cheap) {
      piece(o, red, s * (oWidth / 2 + 0.026), 0.02, 0.16, 0.022, 0.15, 0.06);
      for (let i of [0, 1])
        mesh(
          o,
          new T.TorusGeometry(r * (0.91 - 0.08 * i), 0.006, 5, 50),
          open ? silver : rubber,
          s * (oWidth / 2 + 0.005),
        ).rotation.y = Math.PI / 2;
    }
  }
  if (ridgeWheel)
    addTharWheelDesign({
      T,
      wheel: o,
      side: s,
      r,
      detail,
      wheelPaint: style.wheel,
    });
  batch(o);
  if (cheap) bakeParts(o);
}
function concept(g, m, style) {
  for (let node of art.concept.children) {
    let name = node.name;
    if (!node.isMesh || /^(Mesh|Wheel)/.test(name)) continue;
    let mat = /Headlights/.test(name)
      ? m.led
      : /Taillights$/.test(name)
        ? m.tail
        : /Window|Windshield$/.test(name)
          ? m.glass
          : /Color1|Hood$|Pillars|RoofPanel/.test(name)
            ? m.paint
            : /Seat|Door.*02/.test(name)
              ? m.red
              : /Mirror$|Handle/.test(name)
                ? m.silver
                : m.dark;
    mesh(g, imported(node), mat);
  }
  if (style.stripe)
    for (let s of sides)
      line(
        g,
        m.accent,
        [
          [s * 0.1, 0.73, 2.2],
          [s * 0.1, 0.8, 1.85],
          [s * 0.1, 0.875, 1.49],
        ],
        0.044,
      );
}
function singleSeater(g, i, m, style) {
  let { dark, paint, accent, glass, tail } = m,
    [wb, l, w] = fleet[i],
    a = wb / 2,
    p = l / 2;
  let width = [0.68, 0.74, 0.61][i - 11],
    lip = i === 12 ? m.red : accent;
  let slices = [
    [-p + 0.27, 0.13, 0.45],
    [-a, 0.22, 0.63],
    [-1.12, 0.32, 0.93],
    [-0.65, 0.38, 1],
    [-0.27, 0.41, 0.7],
    [0.32, 0.39, 0.62],
    [0.79, 0.34, 0.57],
    [1.52, 0.24, 0.43],
    [p - 0.16, 0.118, 0.27],
  ];
  for (let s of sides) {
    surface(
      g,
      paint,
      slices.map(([z, x, h]) => [
        [0, h, z],
        [s * x * 0.6, h - 0.032, z],
        [s * x, h * 0.78, z],
        [s * x * 0.91, 0.15, z],
        [0, 0.096, z],
      ]),
    );
    surface(
      g,
      paint,
      [
        [-1.48, 0.28, 0.23],
        [-0.82, width * 0.87, 0.45],
        [-0.08, width, 0.55],
        [0.42, width, 0.59],
        [0.57, 0.52, 0.49],
      ].map(([z, x, y]) => [
        [s * 0.29, y, z],
        [s * x, y - 0.04, z],
        [s * x, 0.34, z],
        [s * x * 0.58, 0.16, z],
        [s * 0.26, 0.14, z],
      ]),
    );
    piece(g, dark, s * 0.47, 0.45, 0.56, 0.29, 0.171, 0.06);
    piece(g, paint, s * 0.55, 0.66, 0.57, 0.14, 0.083, 0.23);
    line(
      g,
      dark,
      [
        [s * 0.24, 0.64, 0.38],
        [s * 0.36, 0.83, 0.2],
        [s * 0.31, 0.88, -0.22],
        [0, 0.89, -0.37],
      ],
      0.028,
    );
    for (let f of sides)
      for (let h of [0.24, 0.47])
        for (let j of sides)
          line(
            g,
            dark,
            [
              [s * 0.2, h, a * f + j * 0.43],
              [s * 0.84, h * 0.88, a * f],
            ],
            0.017,
          );
    piece(g, paint, s * 0.91, 0.24, p - 0.38, 0.04, 0.32, 0.61);
    piece(g, paint, s * 0.52, 0.76, -p + 0.24, 0.043, 0.46, 0.45);
    line(
      g,
      accent,
      [
        [s * 0.71, 0.15, 0.28],
        [s * 0.69, 0.148, -0.68],
        [s * 0.45, 0.15, -1.29],
      ],
      0.019,
    );
  }
  piece(g, dark, 0, 0.095, -0.31, 1.59, 0.05, 2.36);
  for (let j = 0; j < 3; j++)
    piece(
      g,
      j === 2 ? lip : dark,
      0,
      0.14 + j * 0.068,
      p - 0.13 - j * 0.16,
      1.83 - j * 0.094,
      0.045,
      0.21,
    ).rotation.x = 0.17;
  piece(g, dark, 0, 0.7, -p + 0.24, 0.12, 0.53, 0.18);
  piece(
    g,
    style.wing === 2 ? paint : dark,
    0,
    0.9,
    -p + 0.22,
    1.05,
    0.085,
    0.48,
  );
  piece(g, lip, 0, 0.993, -p + 0.28, 1.065, 0.051, 0.22);
  piece(g, tail, 0, 0.34, -p + 0.22, 0.15, 0.14, 0.045);
  oval(g, dark, 0, 0.646, 0.04, 0.308, 0.156, 0.429);
  oval(g, lip, 0, 0.765, 0.02, 0.18, 0.194, 0.186);
  oval(g, glass, 0, 0.788, 0.092, 0.174, 0.088, 0.145);
  if (style.stripe)
    line(
      g,
      accent,
      [
        [0, 0.59, 0.79],
        [0, 0.46, 1.49],
        [0, 0.29, p - 0.16],
      ],
      0.043,
    );
}
function shell(g, id, m, style, cheap, detail) {
  const [wb, len, width, H, nose, back, glassEnd, r] = fleet[id],
    w = width / 2,
    L = len / 2,
    truck = tall(id),
    lux = id === 16,
    classic = [1, 24, 23, 21, 22].includes(id),
    high = truck || lux,
    boxy = [17, 18, 19].includes(id),
    wedge = [8, 9, 14, 15, 7].includes(id);
  const { paint, dark, glass, silver, led, tail, accent, graphite, reflector } =
    m;
  let floor = truck ? 0.25 : lux ? 0.18 : 0.128,
    waist = high ? H * 0.596 : classic ? 0.855 : 0.824,
    rear = high ? waist + 0.066 : classic ? 0.92 : 0.875,
    fw = high ? 0.93 : wedge ? 0.84 : 0.808;
  function section(z) {
    let u = z / L,
      n = Math.abs(u),
      f = Math.exp(-(((Math.abs(z) - wb / 2) / 0.48) ** 2)),
      x =
        w *
        (0.941 +
          0.056 * f -
          (u > 0 ? 1 - fw : 0.091) * n ** 12 +
          0.037 * n ** 6);
    let hood =
      u < 0
        ? rear + 0.035 * Math.sin(n * 3)
        : waist + (nose - waist) * u ** 2 - 0.025 * u ** 7;
    let d = Math.abs(Math.abs(z) - wb / 2),
      R = r + 0.05;
    let sill = d < R ? r + Math.sqrt(R * R - d * d) : floor;
    let edge = Math.max(
      hood - 0.036 + f * (high ? 0.066 : 0.143),
      sill + 0.056,
    );
    return { hood, x, edge, sill };
  }
  let zs = [];
  for (let j = 0, n = cheap ? 44 : 98; j <= n; j++) zs.push(-L + (len * j) / n);
  for (let s of sides)
    for (let side of sides)
      for (let f of [1, 1.006]) zs.push((s * wb) / 2 + side * (r + 0.05) * f);
  zs.sort((a, b) => a - b);
  for (let s of sides) {
    let skin = zs.map((z) => {
      let { hood: h, x, edge: e, sill: b } = section(z);
      x *= s;
      return [
        [0, h, z],
        [x * 0.46, h - 0.009, z],
        [x * 0.635, h * 0.7 + e * 0.3 - 0.015, z],
        [x * 0.79, e, z],
        [x * 0.92, e + 0.004, z],
        [x * 0.989, e - 0.044, z],
        [x, e * 0.85 + b * 0.15, z],
        [x * 0.986, b + (e - b) * 0.31, z],
        [x, b, z],
        [x * 0.88, b, z],
        [x * 0.76, floor, z],
        [0, floor, z],
      ];
    });
    surface(g, paint, skin);
    for (let edge of [skin[0], skin.at(-1)])
      surface(g, paint, [edge, edge.map(([x, y, z]) => [x, floor, z])]);
    const roofStart =
        back + (truck ? 0.24 : lux ? 0.52 : id === 2 ? 1.17 : 0.94),
      front = glassEnd * (boxy ? 0.69 : classic ? 0.01 : 0.135);
    let roofLine = [
      [back, 0.82, section(back).hood + 0.01],
      [back + (roofStart - back) * 0.5, 0.788, H * 0.76 + waist * 0.24],
      [roofStart, 0.723, H - 0.034],
      [roofStart + 0.15, 0.716, H],
      [front - 0.1, 0.714, H],
      [front, 0.72, H - 0.031],
      [glassEnd, 0.856, section(glassEnd).hood - 0.018],
    ];
    let canopy = roofLine.map(([z, b, h]) => {
      let x = s * w * (b + (truck ? 0.081 : 0));
      return [
        [0, h, z],
        [x * 0.74, h - 0.008, z],
        [x, h - 0.045, z],
        [s * w * 0.913, section(z).edge - 0.006, z],
      ];
    });
    surface(g, glass, canopy);
    surface(
      g,
      paint,
      canopy
        .slice(2, 6)
        .map((q) => q.slice(0, 3).map(([x, y, z]) => [x, y + 0.008, z])),
    );
    surface(
      g,
      paint,
      canopy
        .slice(0, 3)
        .map((q) => q.slice(2).map(([x, y, z]) => [x + s * 0.012, y, z])),
    );
    line(
      g,
      paint,
      canopy.slice(2).map((q) => q[2]),
      high ? 0.035 : 0.028,
    );
    line(
      g,
      high ? silver : dark,
      canopy.map((q) => q[3]).map(([x, y, z]) => [x + s * 0.006, y + 0.04, z]),
      0.015,
    );
    if (high || classic) line(g, dark, [canopy[3][2], canopy[3][3]], 0.039);
    if (truck || lux) {
      let z = (front + roofStart) / 2;
      line(
        g,
        dark,
        [
          [s * w * 0.78, H - 0.044, z],
          [s * w * 0.92, waist, z],
        ],
        0.045,
      );
      if (truck)
        piece(
          g,
          dark,
          s * w * 0.61,
          H + 0.015,
          (front + roofStart) / 2,
          0.067,
          0.047,
          front - roofStart,
        );
    }
    let mid = wb / 2 - r - 0.073;
    piece(g, dark, s * w * 0.932, floor + 0.015, 0, 0.157, 0.087, 2 * mid);
    for (let z of high ? [-mid * 0.84, 0.28] : [-mid * 0.59]) {
      piece(
        g,
        high ? silver : dark,
        s * section(z).x * 0.991,
        waist - 0.121,
        z,
        0.035,
        0.035,
        0.185,
      );
      if (!cheap)
        line(
          g,
          dark,
          [0.84, 0.7, 0.47, 0.3].map((t) => [
            s * section(z).x * 0.994,
            Math.max(floor + 0.08, t * waist),
            z - 0.21,
          ]),
          0.005,
        );
    }
    let mz = glassEnd * 0.658;
    line(
      g,
      dark,
      [
        [s * w * 0.855, waist + 0.012, mz],
        [s * (w + 0.09), waist + 0.134, mz],
      ],
      0.025,
    );
    oval(
      g,
      paint,
      s * (w + 0.087),
      waist + 0.14,
      mz,
      0.142,
      high ? 0.096 : 0.067,
      0.113,
    );
    oval(
      g,
      silver,
      s * (w + 0.087),
      waist + 0.14,
      mz - 0.065,
      0.115,
      0.058,
      0.042,
    );
    if (!high && !classic) {
      surface(g, dark, [
        [
          [s * w * 0.969, floor + 0.11, -mid],
          [s * w * 0.974, waist - 0.106, -mid],
        ],
        [
          [s * w * 0.945, floor + 0.083, -0.26],
          [s * w * 0.945, waist - 0.35, -0.23],
        ],
      ]);
      line(
        g,
        id === 9 ? m.red : dark,
        [
          [s * w * 0.989, floor + 0.07, -mid],
          [s * w * 0.945, floor + 0.052, 0.14],
          [s * w * 0.991, floor + 0.14, mid],
        ],
        0.021,
      );
    }
    if (style.stripe) {
      surface(
        g,
        accent,
        skin.map((row) => [
          [s * 0.024, row[0][1] + 0.008, row[0][2]],
          [s * 0.16, row[0][1] + 0.006, row[0][2]],
        ]),
      );
      surface(
        g,
        accent,
        canopy.slice(2, 6).map((q) => [
          [s * 0.024, q[0][1] + 0.014, q[0][2]],
          [s * 0.16, q[0][1] + 0.014, q[0][2]],
        ]),
      );
    }
    let rr = section(-L).x,
      fx = section(L).x;
    let round = [2, 10, 18, 19, 24].includes(id),
      lightY = nose - 0.148;
    if (wedge) {
      lightY += 0.038;
    }
    if (round) {
      for (let j = 0; j < ([10, 24].includes(id) ? 2 : 1); j++) {
        let x = s * (fx * 0.71 - j * 0.181),
          rad = [10, 24].includes(id) ? 0.086 : 0.119;
        oval(g, dark, x, lightY, L + 0.012, rad + 0.02, rad + 0.02, 0.042);
        mesh(
          g,
          new T.TorusGeometry(rad * 0.78, 0.015, 6, 24),
          led,
          x,
          lightY,
          L + 0.051,
        );
      }
    } else {
      if (wedge) {
        // Wrap the lens and a forked running light across the sloping fender.
        function at(z, u, lift) {
          const { x, hood, edge } = section(z);
          return [
            s * x * u,
            hood +
              (edge - hood) * Math.min(1, Math.max(0, (u - 0.46) / 0.33)) +
              lift,
            z,
          ];
        }
        const lens = [
          [L, 0.53, 0.89],
          [L - 0.12, 0.596, 0.916],
          [L - 0.37, 0.727, 0.914],
          [L - 0.59, 0.88, 0.894],
        ];
        surface(
          g,
          dark,
          lens.map(([z, a, b]) => [
            at(z, a, 0.016),
            at(z, (a + b) / 2, 0.023),
            at(z, b, 0.017),
          ]),
        );
        line(
          g,
          led,
          lens.map(([z, a, b]) => at(z, a + 0.006, 0.032)),
          0.012,
        );
        line(
          g,
          led,
          [
            at(L - 0.11, 0.61, 0.034),
            at(L - 0.21, 0.796, 0.042),
            at(L - 0.36, 0.891, 0.034),
          ],
          0.012,
        );
      }
      let lx = s * fx * 0.69;
      if (!wedge)
        piece(g, dark, lx, lightY, L + 0.016, fx * 0.545, 0.134, 0.067);
      let sign = id % 2 === 0 ? 1 : -1;
      if (!wedge)
        line(
          g,
          led,
          [
            [s * fx * 0.456, lightY - 0.021, L + 0.055],
            [s * fx * 0.696, lightY + 0.023 * sign, L + 0.058],
            [s * fx * 0.93, lightY + 0.036, L + 0.055],
          ],
          0.013,
        );
      if (wedge) {
        surface(g, dark, [
          [
            [s * 0.09, floor + 0.028, L + 0.063],
            [s * 0.36, lightY - 0.026, L + 0.056],
          ],
          [
            [s * fx * 0.96, floor + 0.045, L + 0.056],
            [s * fx * 0.96, lightY - 0.026, L + 0.052],
          ],
        ]);
        line(
          g,
          paint,
          [
            [s * 0.35, lightY - 0.036, L + 0.063],
            [s * 0.59, floor + 0.078, L + 0.087],
            [s * 0.913, floor + 0.016, L + 0.064],
          ],
          0.031,
        );
      }
    }
    piece(
      g,
      dark,
      s * fx * 0.715,
      (lightY + floor - 0.054) * 0.5,
      L + 0.009,
      0.409,
      Math.max(0.081, lightY - floor - 0.13),
      0.055,
      0.038,
    );
    for (let k = 0; k < 3; k++)
      box(
        g,
        high ? silver : dark,
        s * fx * 0.726,
        floor + 0.08 + k * 0.047,
        L + 0.05,
        0.313,
        0.012,
        0.013,
      );
    if (!cheap && [8, 9, 14, 15, 24, 2].includes(id))
      for (let j = 0; j < 5; j++) {
        let z = wb / 2 + j * 0.045;
        box(
          g,
          dark,
          s * 0.427,
          section(z).hood - 0.002,
          z,
          0.221,
          0.012,
          0.024,
        ).rotation.x = 0.1;
      }
    if ([6, 10, 21, 22].includes(id)) {
      for (let j = 0; j < 2; j++)
        mesh(
          g,
          new T.TorusGeometry(0.083, 0.022, 6, 24),
          tail,
          s * (0.7 - j * 0.221),
          rear - 0.17,
          -L - 0.062,
        );
    } else if (high || id === 1) {
      for (let j = 0; j < 3; j++)
        piece(
          g,
          tail,
          s * (rr * 0.845 - j * 0.084),
          rear - 0.19,
          -L - 0.054,
          0.049,
          high ? 0.23 : 0.146,
          0.034,
        );
    } else {
      let bar = [
        [s * 0.09, rear - 0.16, -L - 0.073],
        [s * rr * 0.654, rear - 0.15, -L - 0.07],
        [s * rr * 0.9, rear - 0.19, -L - 0.072],
      ];
      line(g, tail, bar, 0.021);
      if (wedge)
        line(
          g,
          tail,
          [
            bar[1],
            [s * rr * 0.78, rear - 0.219, -L - 0.074],
            [s * rr * 0.89, rear - 0.219, -L - 0.074],
          ],
          0.016,
        );
    }
    for (let j = 0; j < (wedge ? 2 : 1); j++) {
      let x = s * ((id === 10 ? 0.11 : rr * 0.726) - j * 0.15);
      mesh(
        g,
        new T.CylinderGeometry(0.066, 0.071, 0.185, cheap ? 12 : 24),
        silver,
        x,
        floor + 0.115,
        -L - 0.032,
      ).rotation.x = Math.PI / 2;
      mesh(
        g,
        new T.CircleGeometry(0.057, 20),
        dark,
        x,
        floor + 0.115,
        detail ? -L - 0.126 : -L - 0.132,
      ).rotation.y = Math.PI;
      if (detail) {
        mesh(
          g,
          new T.TorusGeometry(0.059, 0.008, 6, 24),
          silver,
          x,
          floor + 0.115,
          -L - 0.133,
        );
        mesh(
          g,
          new T.RingGeometry(0.049, 0.057, 24),
          graphite,
          x,
          floor + 0.115,
          -L - 0.134,
        ).rotation.y = Math.PI;
      }
    }
    if (detail) {
      const x = s * rr * 0.79;
      piece(
        g,
        graphite,
        x,
        floor + 0.234,
        -L - 0.048,
        0.174,
        0.037,
        0.025,
        0.012,
      );
      piece(
        g,
        reflector,
        x,
        floor + 0.234,
        -L - 0.064,
        0.142,
        0.016,
        0.012,
        0.005,
      );
      for (let j = 0; j < 3; j++)
        box(
          g,
          graphite,
          s * (0.19 + j * 0.166),
          floor + 0.084,
          -L - 0.146,
          0.017,
          0.068,
          0.078,
        ).rotation.x = -0.18;
    }
  }
  let gw = high ? 0.753 : id === 6 ? 0.42 : 0.74,
    gh = high ? nose - floor - 0.143 : nose - floor - 0.244;
  piece(
    g,
    high ? silver : dark,
    0,
    floor + gh * 0.5 + 0.052,
    L + 0.02,
    gw,
    gh,
    0.071,
    0.04,
  );
  if (!wedge)
    for (let j = -8; j <= 8; j++)
      box(
        g,
        high ? dark : silver,
        (j * gw) / 18,
        floor + gh * 0.5 + 0.052,
        L + 0.059,
        high ? 0.024 : 0.005,
        gh * 0.89,
        0.014,
      );
  if (detail && !high) {
    // Fine horizontal grille bars ride over the recessed opening; the
    // wedge nose also gets separate brake-duct inserts and slats.
    for (const k of [-0.23, 0, 0.23]) {
      box(
        g,
        graphite,
        0,
        floor + gh * (0.5 + k) + 0.052,
        L + 0.07,
        gw * 0.82,
        0.009,
        0.015,
      );
    }
    if (wedge)
      for (const side of sides) {
        const ductX = side * w * 0.6;
        piece(
          g,
          dark,
          ductX,
          floor + 0.126,
          L + 0.012,
          0.235,
          0.109,
          0.062,
          0.025,
        );
        for (const dy of [-0.023, 0.014])
          box(
            g,
            graphite,
            ductX,
            floor + 0.126 + dy,
            L + 0.046,
            0.186,
            0.008,
            0.014,
          );
      }
  }
  piece(g, dark, 0, floor, L - 0.037, w * 1.805, 0.048, 0.256);
  piece(
    g,
    dark,
    0,
    rear - 0.181,
    -L - 0.004,
    section(-L).x * 1.91,
    0.258,
    0.082,
  );
  piece(g, dark, 0, floor + 0.075, -L - 0.019, w * 1.822, 0.152, 0.113);
  for (let j = -3; j <= 3; j++)
    box(g, dark, j * 0.144, floor + 0.054, -L - 0.079, 0.016, 0.153, 0.133);
  if ([17, 18, 19].includes(id)) {
    mesh(
      g,
      new T.TorusGeometry(0.31, 0.117, 10, 32),
      m.rubber,
      0,
      0.843,
      -L - 0.151,
    );
    oval(g, dark, 0, 0.843, -L - 0.199, 0.294, 0.294, 0.061);
  }
  if (id === 7 || id === 9)
    surface(g, dark, [
      [
        [-0.017, 1.135, -0.73],
        [0.017, 1.135, -0.73],
      ],
      [
        [-0.017, 0.92, -L],
        [0.017, 0.92, -L],
      ],
      [
        [-0.016, 1.17, -L],
        [0.016, 1.17, -L],
      ],
    ]);
}
// Map the lettering to the flat, outward shoulder on the four Blender tire profiles.
function tireDecal(sport, open, tall) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 512;
  const ctx = sheet.getContext("2d");
  ctx.translate(256, 256);
  ctx.fillStyle = open ? "#ffcf4c" : "#a1a6aa";
  const line = (text, angle) => {
    ctx.save();
    ctx.rotate(angle - 0.05 * (text.length - 1));
    ctx.textAlign = "center";
    ctx.font = "900 20px sans-serif";
    for (const c of text) {
      ctx.fillText(c, 0, sport ? -208 : -195);
      ctx.rotate(0.1);
    }
    ctx.restore();
  };
  line("VELOCITY", 0);
  line(open ? "VX • SLICK" : tall ? "VX • TRAIL" : "VX • SPORT", Math.PI);
  for (const angle of [Math.PI / 2, -Math.PI / 2]) {
    ctx.save();
    ctx.rotate(angle);
    for (let i = -1; i < 2; i++) {
      ctx.fillRect(i * 11, -220, 6, 10);
    }
    ctx.restore();
  }
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({
    map,
    transparent: true,
    opacity: open ? 0.93 : 0.69,
    roughness: 0.75,
    depthWrite: false,
  });
  const g = new T.RingGeometry(sport ? 0.282 : 0.261, 0.324, 80);
  const { uv, position } = g.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / 0.74, 0.5 + position.getY(i) / 0.74);
  return (wheel, side, size) => {
    const label = mesh(
      wheel,
      g,
      mat,
      side * ((open ? 0.195 : sport ? 0.145 : 0.151) + 0.0017) * size,
    );
    label.rotation.y = (side * Math.PI) / 2;
    label.scale.setScalar(size);
  };
}
function lensPattern(material) {
  material.customProgramCacheKey = () => "vx-lens-array";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 cellPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n cellPos=position;",
      );
    shader.fragmentShader =
      "varying vec3 cellPos;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 float cell = abs(cellPos.x)*23.0+cellPos.z*6.0;
 float coverage = 1.0-smoothstep(.18,.75,fwidth(cell));
 float gap = smoothstep(.35,.49,abs(fract(cell)-.5));
 diffuseColor.rgb *= 1.09 - .72*coverage*gap;
 `,
      );
  };
}
export function car(id, style = {}, cheap = false, low = false) {
  const root = new T.Group(),
    body = new T.Group(),
    wheels = [],
    lamps = [],
    open = formula(id);
  root.add(body);
  body.userData.economy = cheap;
  const [wb, l, w, H, nose, , , r] = fleet[id],
    color = paint[style.paint ?? fleet[id][12]];
  const silver = metal(0xabb8c4, 0.83, 0.22),
    dark = metal(0x12171e, 0.48, 0.34),
    rubber = metal(0x141519, 0.05, 0.79),
    led = basic(0xeaffff),
    tail = basic(0xec0d24),
    reverse = basic(0x353844);
  const m = {
    paint: cheap
      ? metal(color)
      : new T.MeshPhysicalMaterial({
          color,
          clearcoat: style.paint === 14 ? 0.12 : 1,
          clearcoatRoughness: 0.115,
          metalness: 0.51,
          roughness: style.paint === 14 ? 0.62 : 0.243,
        }),
    silver,
    dark,
    graphite: metal(0x292f36, 0.3, 0.53),
    reflector: metal(0x8c0c16, 0.2, 0.36),
    led,
    tail,
    rubber,
    red: metal(0xfe341b),
    glass: metal(0x11202c, 0.73, 0.105),
    accent: metal(id === 12 ? 0xffae00 : id === 13 ? 0x00ffd8 : 0xe6edf9),
    rim: [metal(0x636771, 0.88, 0.26), dark, metal(0xf5af44)][style.wheel || 0],
  };
  if (id === 13 && (style.paint == null || style.paint === fleet[id][12]))
    m.paint.color.setHex(0x20262b);
  const [blenderBody, wheelBase] = fleetModels(id).map((key) => art[key]),
    wheelDetail = !cheap && !low && art[detailWheelModel(id)],
    blenderWheel = wheelDetail || wheelBase,
    apex = id === BLENDER_APEX_ID,
    fittedBlender =
      blenderBody &&
      mountBlenderSolstice(body, blenderBody, m, style, {
        apex,
        length: l,
        detail: !cheap && !low,
      });
  const decal =
    wheelDetail && tireDecal(!open && !tall(id) && id < 21, open, tall(id));
  if (!cheap && !low) {
    lensPattern(led);
    lensPattern(tail);
  }
  root.userData.carId = id;
  if (fittedBlender) {
    root.userData.art = "Blender";
    if (wheelDetail) root.userData.wheelArt = "Blender detail";
  } else if (!id && art.concept && !cheap) concept(body, m, style);
  else if (id === 8 || apex) {
    referenceSolstice(body, fleet[id], m, style, !cheap && !low);
  } else if (id === 13)
    referenceFormula(body, [wb, l, w, H, nose, r], m, style, cheap, low);
  else if (id === 18)
    buildThar({ T, g: body, m, fleetSpec: fleet[id], detail: !cheap && !low });
  else if (open) singleSeater(body, id, m, style);
  else shell(body, id, m, style, cheap, !cheap && !low);
  const wing = new T.Group();
  if (
    style.wing &&
    !open &&
    ((id !== 8 && id !== BLENDER_APEX_ID) || style.wing === 2)
  ) {
    for (let s of sides) box(wing, dark, s * 0.57, 0, 0, 0.042, 0.245, 0.092);
    piece(
      wing,
      style.wing === 2 ? m.paint : dark,
      0,
      0.13,
      0,
      w * 0.949,
      0.056,
      0.252,
    );
    wing.position.set(0, tall(id) ? H : 1.025, -l * 0.428);
    body.add(wing);
  }
  if (!open && ![17, 18, 19].includes(id)) {
    let plate = document.createElement("canvas");
    plate.width = 256;
    plate.height = 64;
    let ctx = plate.getContext("2d");
    ctx.fillStyle = "#07131c";
    ctx.fillRect(0, 0, 256, 64);
    ctx.font = "italic 900 38px sans-serif";
    ctx.fillStyle = "white";
    ctx.fillText(style.elite ? "ELITE" : "VX • GT", style.elite ? 32 : 22, 46);
    ctx.fillStyle = style.elite ? "#ffd25b" : "#00dfff";
    ctx.fillText(
      style.elite ? "0" + style.number : String(id + 1).padStart(2, "0"),
      177,
      46,
    );
    ctx.strokeStyle = "#94a2ae";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);
    for (const x of [9, 247])
      for (const y of [9, 55]) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, 2 * Math.PI);
        ctx.fillStyle = "#bcc6d0";
        ctx.fill();
      }
    mesh(
      root,
      new T.PlaneGeometry(0.49, 0.124),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(plate) }),
      0,
      tall(id) ? 0.633 : 0.428,
      fittedBlender && id <= 10
        ? -l / 2 - 0.091
        : id === 8 || id === BLENDER_APEX_ID
          ? -l / 2 - 0.138
          : id
            ? -l / 2 - 0.069
            : -1.917,
    ).rotation.y = Math.PI;
  }
  for (let s of sides)
    box(
      body,
      reverse,
      s * 0.34,
      open ? 0.23 : 0.43,
      id ? -l / 2 - 0.059 : -1.9,
      0.104,
      0.025,
      0.04,
    );
  batch(body);
  if (cheap) bakeParts(body, [tail, led, reverse], low);
  for (let s of sides)
    for (let f of sides) {
      let pivot = new T.Group(),
        o = new T.Group();
      root.add(pivot);
      pivot.add(o);
      pivot.position.set(
        s * (id === 0 ? 0.98 : w * 0.5 - (open ? 0.177 : 0.135)),
        r,
        (f * wb) / 2 + (id === 0 ? 0.09 : 0),
      );
      if (
        !blenderWheel ||
        (apex && style.rim) ||
        !mountBlenderWheel(o, blenderWheel, s, m, style, { apex, radius: r })
      )
        powertrain(
          o,
          s,
          r,
          style,
          cheap,
          open,
          tall(id),
          !cheap && !low,
          m,
          id,
        );
      if (wheelDetail && !apex) {
        // Only the rotor and spokes rotate. The caliper follows steering.
        const size = r / 0.37;
        decal(o, s, size);
        const offset = (tall(id) || id >= 21 ? 0.143 : 0.169) * size;
        piece(
          pivot,
          m.red,
          s * 0.064 * size,
          0.022 * size,
          -f * offset,
          0.041 * size,
          0.172 * size,
          0.067 * size,
          0.018,
        );
      }
      wheels.push({ pivot, o, f, r, s });
      if (!cheap)
        pool(root, 0, 0.84, 1.58, 0.977, 0.019).position.set(
          pivot.position.x,
          0.019,
          pivot.position.z,
        );
    }
  if (id === 13 && !blenderWheel) formulaTireLettering(wheels, r, cheap, low);
  let shadow = pool(root, 0, w * 2.15, l * 1.61, 0.96);
  if (!cheap) pool(root, 0, w * 1.61, l * 1.34, 1, 0.018);
  if (style.glow)
    pool(
      root,
      style.glow === 1 ? 0x00cfff : 0xff4411,
      w * 2.1,
      l * 1.35,
      0.72,
      0.024,
    );
  let beam = pool(root, 0xd8ecff, 5, 13, 0.33, 0.052);
  beam.position.z = 6;
  if (!open && id)
    for (let s of sides)
      for (let back of [false, true]) {
        if (cheap && (low || !back)) continue;
        let sprite = new T.Sprite(
          new T.SpriteMaterial({
            color: back ? 0xff1428 : 0x94dbff,
            map: glowTexture(),
            blending: T.AdditiveBlending,
            transparent: true,
            opacity: 0.53,
            depthWrite: false,
          }),
        );
        sprite.position.set(
          s * 0.62,
          back ? (tall(id) ? 1 : 0.71) : nose - 0.14,
          (back ? -1 : 1) * (l / 2 + 0.1),
        );
        sprite.scale.set(0.94, 0.44, 1);
        root.add(sprite);
        lamps.push({ sprite, back });
      }
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });
  return { root, body, wheels, lamps, shadow, led, tail, beam, reverse, wing };
}
