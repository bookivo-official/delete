import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const SIDES = [-1, 1];
const v = (x, y, z) => [x, y, z];

function add(g, geo, m, p = [0, 0, 0]) {
  const o = new T.Mesh(geo, m);
  o.position.fromArray(p);
  g.add(o);
  return o;
}
function face(g, m, pts) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pts.flat(), 3));
  const idx = [];
  for (let i = 1; i < pts.length - 1; i++) idx.push(0, i, i + 1);
  geo.setIndex(idx);
  geo.computeVertexNormals();
  m.side = T.DoubleSide;
  return add(g, geo, m);
}
function skin(g, m, rows) {
  const n = rows[0].length,
    geo = new T.BufferGeometry(),
    idx = [];
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  geo.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  m.side = T.DoubleSide;
  return add(g, geo, m);
}
function bead(g, m, pts, r = 0.01, hi = false) {
  const curve = new T.CatmullRomCurve3(pts.map((x) => new T.Vector3(...x)));
  return add(
    g,
    new T.TubeGeometry(
      curve,
      Math.max(3, pts.length * (hi ? 3 : 1)),
      r,
      hi ? 6 : 4,
      false,
    ),
    m,
  );
}
function part(g, m, p, size, hi = false, bevel = 0.015) {
  return add(
    g,
    hi ? new RoundedBoxGeometry(...size, 2, bevel) : new T.BoxGeometry(...size),
    m,
    p,
  );
}

export function referenceSolstice(g, fleet, m, style = {}, hi = false) {
  const [wb, LEN, WIDTH, H, , , , r] = fleet,
    L = LEN / 2,
    W = WIDTH / 2;
  const Z = (x) => (x * L) / 2.435,
    X = (x) => (x * W) / 1.04;
  const pt = (x, y, z) => v(X(x), (y * H) / 1.16, Z(z));
  const paint = m.paint,
    silver = m.silver,
    black = m.dark,
    graphite = m.graphite,
    glass = m.glass;
  if (paint.isMeshPhysicalMaterial && style.paint !== 14) {
    paint.metalness = 0.39;
    paint.roughness = 0.205;
    paint.clearcoatRoughness = 0.13;
  }
  glass.color.set(0x26343b);
  glass.metalness = 0.46;
  glass.roughness = 0.165;
  const splitter = graphite,
    deep = black,
    seam = black;
  const lens = m.rubber.clone();
  lens.color.set(0x344650);
  lens.roughness = 0.3;
  lens.metalness = 0.27;
  const section = [
    [-2.435, 0.89, 0.697, 0.714],
    [-2.26, 0.987, 0.741, 0.764],
    [-1.91, 1.025, 0.755, 0.794],
    [-1.54, 1.035, 0.76, 0.788],
    [-1.2, 1.021, 0.758, 0.774],
    [-0.81, 0.949, 0.716, 0.711],
    [-0.47, 0.887, 0.657, 0.667],
    [0.1, 0.867, 0.675, 0.682],
    [0.63, 0.93, 0.712, 0.72],
    [0.92, 0.995, 0.727, 0.754],
    [1.26, 1.024, 0.699, 0.789],
    [1.59, 1.011, 0.657, 0.746],
    [1.89, 0.957, 0.589, 0.677],
    [2.16, 0.906, 0.541, 0.596],
    [2.39, 0.832, 0.482, 0.522],
    [2.435, 0.78, 0.455, 0.499],
  ];
  const value = (z) => {
    for (let i = 1; i < section.length; i++)
      if (z <= section[i][0]) {
        const a = section[i - 1],
          b = section[i],
          t = T.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
        return [1, 2, 3].map((k) => T.MathUtils.lerp(a[k], b[k], t));
      }
    return section.at(-1).slice(1);
  };
  const arc = (z) => {
    let y = 0.158;
    for (const s of SIDES) {
      const q = Z(z) - (s * wb) / 2,
        rr = r + 0.054;
      if (Math.abs(q) < rr) y = Math.max(y, r + Math.sqrt(rr * rr - q * q));
    }
    return y;
  };
  const zs = section.map((c) => c[0]);
  for (const ax of SIDES)
    for (let j = 0; j <= 14; j++)
      zs.push(
        Math.max(
          -2.435,
          Math.min(
            2.435,
            (((ax * wb) / 2 + (r + 0.055) * Math.cos((Math.PI * j) / 14)) *
              2.435) /
              L,
          ),
        ),
      );
  const path = [...new Set(zs)].sort((a, b) => a - b);
  for (const s of SIDES) {
    // The shoulder is one continuous surface. The lower row follows the
    // wheel opening, so the fender is actual geometry, not a painted arc.
    skin(
      g,
      paint,
      path.map((z) => {
        const [w, hood, edge] = value(z),
          lip = arc(z),
          sideY = Math.max(lip + 0.012, edge - 0.102);
        return [
          pt(0, hood, z),
          pt(s * w * 0.32, hood + 0.006, z),
          pt(s * w * 0.6, hood + 0.006, z),
          pt(s * w * 0.81, edge - 0.008, z),
          pt(s * w * 0.94, Math.max(sideY, edge), z),
          pt(s * w, sideY, z),
          pt(s * (w - 0.029), Math.max(0.198, lip), z),
        ];
      }),
    );
    const doorFront = 0.76,
      doorRear = -0.35;
    face(g, deep, [
      pt(s * 0.899, 0.608, -0.39),
      pt(s * 0.939, 0.67, -0.84),
      pt(s * 0.99, 0.629, -1.085),
      pt(s * 0.957, 0.365, -0.918),
      pt(s * 0.912, 0.298, -0.62),
      pt(s * 0.895, 0.38, -0.477),
    ]);
    face(g, graphite, [
      pt(s * 0.904, 0.602, -0.48),
      pt(s * 0.943, 0.635, -0.876),
      pt(s * 0.972, 0.62, -0.985),
      pt(s * 0.936, 0.41, -0.917),
      pt(s * 0.914, 0.374, -0.626),
    ]);
    bead(
      g,
      paint,
      [
        pt(s * 0.905, 0.29, -0.53),
        pt(s * 0.949, 0.34, -0.81),
        pt(s * 0.99, 0.58, -1.04),
      ],
      0.025,
      hi,
    );
    if (hi) {
      bead(
        g,
        seam,
        [
          pt(s * 0.923, 0.694, doorFront),
          pt(s * 0.907, 0.54, 0.73),
          pt(s * 0.87, 0.232, 0.49),
          pt(s * 0.86, 0.2, -0.24),
          pt(s * 0.905, 0.39, doorRear),
          pt(s * 0.922, 0.651, -0.41),
        ],
        0.0046,
        true,
      );
      bead(
        g,
        graphite,
        [
          pt(s * 0.883, 0.629, -0.17),
          pt(s * 0.889, 0.63, -0.24),
          pt(s * 0.898, 0.63, -0.32),
        ],
        0.013,
        true,
      );
      for (const z of [-0.6, -0.68, -0.76, -0.84])
        bead(
          g,
          black,
          [pt(s * 0.917, 0.443, z + 0.04), pt(s * 0.937, 0.58, z)],
          0.006,
        );
    }
    bead(
      g,
      splitter,
      [
        pt(s * 0.96, 0.154, -0.91),
        pt(s * 0.87, 0.135, -0.43),
        pt(s * 0.85, 0.135, 0.04),
        pt(s * 0.91, 0.14, 0.64),
        pt(s * 0.951, 0.154, 0.94),
      ],
      0.027,
      hi,
    );

    // Long wedge glasshouse, triangular quarter glass, and separate A pillars.
    const can = [
      [-1.42, 0.77, 0.737],
      [-1.09, 0.715, 0.886],
      [-0.68, 0.633, 1.045],
      [-0.39, 0.595, 1.124],
      [0.05, 0.57, 1.158],
      [0.33, 0.553, 1.127],
      [0.54, 0.576, 1.066],
      [0.86, 0.625, 0.923],
      [1.17, 0.673, 0.746],
    ];
    const cabin = can.map(([z, x, y]) => [
      pt(0, y + 0.009, z),
      pt(s * x * 0.68, y + 0.001, z),
      pt(s * x, y - 0.035, z),
      pt(s * (x + 0.13), Math.min(y - 0.05, 0.716), z),
    ]);
    skin(g, glass, cabin);
    skin(
      g,
      paint,
      cabin
        .slice(2, 7)
        .map((row) => row.slice(0, 3).map(([x, y, z]) => [x, y + 0.009, z])),
    );
    bead(
      g,
      paint,
      cabin.slice(4).map((q) => q[2]),
      0.023,
      hi,
    );
    bead(g, paint, [cabin[1][3], cabin[2][2], cabin[3][2]], 0.029, hi);
    bead(g, seam, [cabin[2][3], cabin[3][2]], 0.018, hi);
    bead(g, deep, [cabin.at(-1)[0], ...cabin.at(-1).slice(1)], 0.019, hi);
    bead(
      g,
      paint,
      [
        pt(s * 0.67, 0.749, 0.77),
        pt(s * 0.87, 0.803, 0.77),
        pt(s * 0.955, 0.827, 0.78),
      ],
      0.027,
      hi,
    );
    const mir = add(
      g,
      new T.SphereGeometry(1, hi ? 16 : 9, hi ? 8 : 5),
      paint,
      pt(s * 1.014, 0.838, 0.76),
    );
    mir.scale.set(0.141, 0.072, 0.126);
    part(
      g,
      silver,
      pt(s * 1.016, 0.836, 0.664),
      [0.2, 0.068, 0.017],
      hi,
      0.023,
    );

    // Shallow twin crest lines define the hood instead of a rectangular bonnet.
    bead(
      g,
      paint,
      [
        pt(s * 0.16, 0.46, 2.423),
        pt(s * 0.249, 0.553, 2.105),
        pt(s * 0.371, 0.66, 1.58),
        pt(s * 0.45, 0.731, 1.13),
      ],
      0.0045,
      hi,
    );
    face(g, lens, [
      pt(s * 0.465, 0.536, 2.231),
      pt(s * 0.727, 0.591, 2.145),
      pt(s * 0.879, 0.715, 1.726),
      pt(s * 0.679, 0.662, 1.883),
    ]);
    bead(
      g,
      m.led,
      [
        pt(s * 0.509, 0.55, 2.198),
        pt(s * 0.702, 0.601, 2.125),
        pt(s * 0.799, 0.664, 1.902),
      ],
      0.008,
      hi,
    );
    if (hi) {
      bead(
        g,
        m.led,
        [pt(s * 0.7, 0.607, 2.122), pt(s * 0.692, 0.637, 2.035)],
        0.008,
        true,
      );
      bead(
        g,
        silver,
        [pt(s * 0.73, 0.625, 2.085), pt(s * 0.761, 0.646, 2.01)],
        0.012,
        true,
      );
    }

    // Splitter, painted intakes' blades, and physically recessed ducts.
    face(g, paint, [
      pt(s * 0.04, 0.463, 2.435),
      pt(s * 0.76, 0.506, 2.435),
      pt(s * 0.92, 0.431, 2.38),
      pt(s * 0.83, 0.217, 2.475),
      pt(s * 0.66, 0.189, 2.495),
      pt(s * 0.603, 0.295, 2.455),
      pt(s * 0.09, 0.352, 2.464),
    ]);
    face(g, deep, [
      pt(s * 0.366, 0.385, 2.46),
      pt(s * 0.653, 0.428, 2.415),
      pt(s * 0.876, 0.358, 2.393),
      pt(s * 0.788, 0.259, 2.474),
      pt(s * 0.488, 0.231, 2.488),
    ]);
    face(g, deep, [
      pt(0, 0.336, 2.465),
      pt(s * 0.313, 0.337, 2.459),
      pt(s * 0.449, 0.215, 2.491),
      pt(0, 0.198, 2.494),
    ]);
    skin(g, splitter, [
      [
        pt(0, 0.163, 2.487),
        pt(s * 0.861, 0.163, 2.471),
        pt(s * 0.943, 0.166, 2.355),
      ],
      [
        pt(0, 0.176, 2.553),
        pt(s * 0.871, 0.176, 2.533),
        pt(s * 0.967, 0.184, 2.376),
      ],
    ]);
    if (hi) {
      for (let j = 0; j < 9; j++) {
        const x = 0.43 + j * 0.04;
        bead(
          g,
          graphite,
          [
            pt(s * x, 0.288, 2.482 - (x - 0.46) * 0.103),
            pt(s * (x + 0.031), 0.378, 2.458 - (x - 0.46) * 0.118),
          ],
          0.004,
          true,
        );
      }
    }

    // The reference does not show the rear; these are original matching parts.
    face(g, graphite, [
      pt(0, 0.695, -2.446),
      pt(s * 0.865, 0.732, -2.462),
      pt(s * 0.938, 0.431, -2.449),
      pt(0, 0.39, -2.45),
    ]);
    bead(
      g,
      m.tail,
      [
        pt(s * 0.322, 0.644, -2.473),
        pt(s * 0.632, 0.65, -2.475),
        pt(s * 0.819, 0.709, -2.461),
      ],
      0.016,
      hi,
    );
    bead(
      g,
      m.tail,
      [pt(s * 0.635, 0.65, -2.475), pt(s * 0.794, 0.626, -2.474)],
      0.012,
      hi,
    );
    face(g, splitter, [
      pt(0, 0.177, -2.537),
      pt(s * 0.887, 0.175, -2.481),
      pt(s * 0.91, 0.414, -2.397),
      pt(0, 0.39, -2.454),
    ]);
    for (const x of [0.18, 0.34, 0.52, 0.7]) {
      face(g, deep, [
        pt(s * x, 0.164, -2.54),
        pt(s * x, 0.329, -2.463),
        pt(s * x, 0.351, -2.296),
        pt(s * x, 0.169, -2.451),
      ]);
    }
    for (const offset of [0.16, 0.31]) {
      const pipe = add(
        g,
        new T.CylinderGeometry(0.048, 0.052, 0.12, hi ? 22 : 12, true),
        silver,
        pt(s * offset, 0.432, -2.489),
      );
      pipe.rotation.x = Math.PI / 2;
      const throat = add(
        g,
        new T.CircleGeometry(0.047, 16),
        deep,
        pt(s * offset, 0.432, -2.541),
      );
      throat.rotation.y = Math.PI;
    }
  }
  face(g, deep, [
    pt(-0.39, 0.81, -1.39),
    pt(0.39, 0.81, -1.39),
    pt(0.403, 0.957, -0.94),
    pt(-0.403, 0.957, -0.94),
  ]);
  for (let i = 0; i < (hi ? 6 : 3); i++) {
    const t = (i + 0.5) / (hi ? 6 : 3);
    part(
      g,
      graphite,
      pt(0, 0.82 + 0.126 * t, -1.39 + 0.42 * t),
      [0.69, 0.018, 0.045],
      hi,
      0.01,
    ).rotation.x = 0.24;
  }
  // The fixed aero blade is part of the reference shape. A tuned taller wing
  // is still handled by the generic vehicle wing mount when a player buys it.
  if ((style.wing ?? 1) !== 2) {
    for (const s of SIDES)
      skin(g, splitter, [
        [pt(s * 0.56, 0.752, -2.067), pt(s * 0.574, 0.752, -2.042)],
        [pt(s * 0.66, 0.956, -2.306), pt(s * 0.674, 0.956, -2.279)],
      ]);
    skin(
      g,
      splitter,
      [-0.96, -0.76, -0.53, 0, 0.53, 0.76, 0.96].map((x) => [
        pt(x, 0.953 + Math.abs(x) * 0.037, -2.49 + Math.abs(x) * 0.032),
        pt(x, 0.976 + Math.abs(x) * 0.031, -2.329 + Math.abs(x) * 0.095),
        pt(x, 0.963 + Math.abs(x) * 0.031, -2.245 + Math.abs(x) * 0.095),
      ]),
    );
  }
}
