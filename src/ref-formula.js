import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const SIDES = [-1, 1],
  TAU = 2 * Math.PI;
const v3 = (p) => new T.Vector3(...p);
const pbr = (color, metalness, roughness) =>
  new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    side: T.DoubleSide,
  });
function add(g, geo, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, material);
  o.position.set(x, y, z);
  g.add(o);
  return o;
}
function solid(g, m, pos, indices) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos.flat(), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return add(g, geo, m);
}
function skin(g, m, rows) {
  const w = rows[0].length,
    idx = [];
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < w - 1; j++) {
      const a = i * w + j;
      idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  return solid(g, m, rows.flat(), idx);
}
function outline(g, m, points, depth, axis) {
  const [a, b] = axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1];
  const shape = points.map((p) => new T.Vector2(p[a], p[b]));
  const tri = T.ShapeUtils.triangulateShape(shape, []);
  const top = points.map((p) =>
    p.map((x, i) => (i === axis ? x + depth * 0.5 : x)),
  );
  const bottom = points.map((p) =>
    p.map((x, i) => (i === axis ? x - depth * 0.5 : x)),
  );
  const N = points.length,
    idx = [];
  for (const [i, j, k] of tri) idx.push(i, j, k, N + i, N + k, N + j);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    idx.push(i, N + j, j, i, N + i, N + j);
  }
  return solid(g, m, [...top, ...bottom], idx);
}
function ridge(g, m, coords, r, radial = 7) {
  const curve = new T.CatmullRomCurve3(coords.map(v3), false, "centripetal");
  return add(
    g,
    new T.TubeGeometry(curve, (coords.length - 1) * 5, r, radial, false),
    m,
  );
}
function arm(g, m, a, b, width, depth) {
  const A = v3(a),
    B = v3(b),
    AB = B.clone().sub(A);
  const o = add(g, new T.CylinderGeometry(1, 1, AB.length(), 8), m);
  o.position.copy(A).lerp(B, 0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), AB.normalize());
  o.scale.set(width, 1, depth);
  return o;
}
// Interpolate cross-sections without drifting wheelbase positions or overshooting
// their width. Explicit Z, center X, half width, top and underside at every key.
function profile(sections, count, radial, power = 1) {
  const smooth = (p0, p1, p2, p3, t) => {
    const v =
      0.5 *
      (2 * p1 +
        (-p0 + p2) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t +
        (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
    return T.MathUtils.clamp(v, Math.min(p1, p2), Math.max(p1, p2));
  };
  const rows = [];
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1)) * (sections.length - 1);
    const j = Math.min(sections.length - 2, Math.floor(a));
    const u = a - j,
      q = sections[j],
      r = sections[j + 1];
    const [z, x, width, top, bottom] = q.map((n, k) =>
      k === 0
        ? T.MathUtils.lerp(q[0], r[0], u)
        : smooth(
            sections[Math.max(0, j - 1)][k],
            n,
            r[k],
            sections[Math.min(sections.length - 1, j + 2)][k],
            u,
          ),
    );
    const center = (top + bottom) * 0.5,
      height = (top - bottom) * 0.5;
    rows.push(
      Array.from({ length: radial + 1 }, (_, v) => {
        const angle = (v / radial) * TAU;
        const sin = Math.sin(angle),
          cos = Math.cos(angle);
        return [
          x + Math.sign(sin) * Math.pow(Math.abs(sin), power) * width,
          center + Math.sign(cos) * Math.pow(Math.abs(cos), 0.83) * height,
          z,
        ];
      }),
    );
  }
  return rows;
}
function loft(g, m, secs, count, radial, power) {
  const rows = profile(secs, count, radial, power);
  return skin(g, m, rows);
}
function ellipsoid(g, m, x, y, z, rx, ry, rz, res) {
  const o = add(g, new T.SphereGeometry(1, res * 2, res), m, x, y, z);
  o.scale.set(rx, ry, rz);
  return o;
}
// Airfoil coordinates around a spanwise loft, not flat boxes: each cross-section
// defines its chord, thickness, sweep and camber angle.
function foil(g, m, sections, steps = 12) {
  const rows = sections.map(([x, y, z, chord, max, tilt]) =>
    Array.from({ length: steps + 1 }, (_, j) => {
      const a = (j / steps) * TAU,
        t = (1 - Math.cos(a)) * 0.5;
      const thick =
        Math.sign(Math.sin(a)) *
        Math.pow(Math.sin(Math.PI * t), 0.76) *
        max *
        (1.05 - 0.66 * t);
      return [
        x,
        y + thick + Math.sin(t * Math.PI) * max * 0.34 + tilt * (t - 0.5),
        z - chord * (t - 0.5),
      ];
    }),
  );
  return skin(g, m, rows);
}
function intake(g, m, x, y, z, rx, ry, rotate, ring = true) {
  const hole = add(g, new T.CircleGeometry(1, 28), m.void, x, y, z);
  hole.rotation.z = rotate;
  hole.scale.set(rx * 0.94, ry * 0.9, 1);
  if (ring) {
    const rim = add(
      g,
      new T.TorusGeometry(1, 0.088, 6, 28),
      m.edge,
      x,
      y,
      z + 0.004,
    );
    rim.rotation.z = rotate;
    rim.scale.set(rx, ry, 0.125);
  }
}
function fillet(g, m, side, points, depth = 0.021) {
  return outline(
    g,
    m,
    points.map(([x, y, z]) => [x * side, y, z]),
    depth,
    0,
  );
}

// Original fictional Ion W15 geometry. [wheelbase, length, width, height, hood, tireRadius].
// +Z is the nose; the existing wheel pivots, collision and drive logic stay on car.js.
export function referenceFormula(
  g,
  dimensions,
  src,
  style = {},
  cheap = false,
  low = false,
) {
  const [wheelbase, len, width, height, , r] = dimensions;
  const L = len * 0.5,
    A = wheelbase * 0.5,
    W = width * 0.5,
    H = height;
  const hi = !cheap && !low,
    S = hi ? 22 : 12,
    radial = hi ? 20 : 12;
  const carbon = pbr(0x161c21, 0.4, 0.46),
    edge = pbr(0x39454d, 0.53, 0.33);
  const under = pbr(0x12191d, 0.32, 0.48),
    voidM = pbr(0x060a0c, 0.05, 0.89);
  const teal = pbr(0x37d8c8, 0.5, 0.31),
    darkTeal = pbr(0x196b67, 0.44, 0.39);
  const upper = pbr(0x49535b, 0.65, 0.3),
    bolts = pbr(0x87969e, 0.7, 0.4);
  const hero = style.paint == null || style.paint === 12;
  const body = hero ? pbr(0x283138, 0.55, 0.31) : src.paint;
  const m = { void: voidM, edge };
  const F = L - 0.12,
    R = -L + 0.18;
  // Carbon floor follows the side pod edge and ramps into the rear diffuser.
  const floorSide = [
    [W * 0.43, 0.1, -L + 0.19],
    [W * 0.58, 0.11, -A - 0.02],
    [W * 0.64, 0.102, -A + 0.26],
    [W * 0.78, 0.092, -A + 0.49],
    [W * 0.89, 0.092, -0.67],
    [W * 0.89, 0.091, 0.27],
    [W * 0.86, 0.089, 0.62],
    [W * 0.64, 0.1, 0.92],
    [W * 0.43, 0.111, 1.11],
    [W * 0.26, 0.11, 1.03],
  ];
  outline(
    g,
    carbon,
    [...floorSide, ...floorSide.map(([x, y, z]) => [-x, y, z]).reverse()],
    0.04,
    1,
  );

  // The cockpit opening is formed by independent fuselage shells and coaming;
  // a continuous solid roof would obscure the seat and driver protection.
  const nose = [
    [0.38, 0, 0.29, 0.655, 0.155],
    [0.64, 0, 0.277, 0.631, 0.149],
    [0.96, 0, 0.254, 0.587, 0.148],
    [1.33, 0, 0.221, 0.522, 0.159],
    [A - 0.11, 0, 0.16, 0.449, 0.168],
    [A + 0.24, 0, 0.127, 0.367, 0.167],
    [F - 0.38, 0, 0.103, 0.295, 0.152],
    [F - 0.1, 0, 0.071, 0.251, 0.139],
    [F, 0.0, 0.022, 0.202, 0.157],
  ];
  loft(g, body, nose, S + 8, radial, 0.83);
  const rear = [
    [R, 0, 0.108, 0.4, 0.124],
    [-A - 0.21, 0, 0.19, 0.562, 0.136],
    [-A + 0.1, 0, 0.207, 0.7, 0.146],
    [-1.42, 0, 0.218, 0.811, 0.152],
    [-1.1, 0, 0.227, 0.92, 0.162],
    [-0.78, 0, 0.243, 0.986, 0.185],
    [-0.54, 0, 0.265, 0.957, 0.19],
    [-0.37, 0, 0.257, 0.827, 0.201],
    [-0.21, 0, 0.212, 0.701, 0.19],
  ];
  loft(g, body, rear, S + 6, radial, 0.87);
  // Narrow silver spine facets catch overhead studio strips but leave the sides dark.
  const noseSkin = profile(nose, S + 8, radial, 0.83);
  skin(
    g,
    hero ? upper : body,
    noseSkin.map((row) =>
      [-2, -1, 0, 1, 2].map((k) => {
        const q = row[(k + radial) % radial];
        return [q[0], q[1] + 0.0024, q[2]];
      }),
    ),
  );
  const cavity = [
    [-0.47, 0, 0.215, 0.555, 0.269],
    [-0.3, 0, 0.294, 0.503, 0.254],
    [0, 0, 0.303, 0.484, 0.239],
    [0.23, 0, 0.296, 0.478, 0.235],
    [0.43, 0, 0.24, 0.532, 0.256],
  ];
  loft(g, voidM, cavity, 18, radial);
  ellipsoid(g, under, 0, 0.491, -0.192, 0.218, 0.208, 0.215, 8);
  ellipsoid(g, src.glass, 0, 0.494, 0.31, 0.16, 0.083, 0.082, 8);
  if (hi) {
    ridge(
      g,
      carbon,
      [
        [-0.124, 0.492, 0.3],
        [-0.118, 0.562, 0.291],
        [0.118, 0.562, 0.291],
        [0.124, 0.492, 0.3],
        [0.079, 0.473, 0.309],
        [-0.079, 0.473, 0.309],
        [-0.124, 0.492, 0.3],
      ],
      0.017,
    );
    add(g, new T.BoxGeometry(0.102, 0.025, 0.045), teal, 0, 0.553, 0.271);
  }

  for (const s of SIDES) {
    const M = (arr) => arr.map(([x, y, z]) => [s * x, y, z]);
    const x = s * W;
    // Separate sculpted sidepod skin, raised forward intake and a real deep undercut.
    const pod = [
      [-A + 0.03, s * 0.225, 0.035, 0.241, 0.151],
      [-1.43, s * 0.332, 0.118, 0.352, 0.159],
      [-1.04, s * 0.44, 0.202, 0.471, 0.177],
      [-0.69, s * 0.5, 0.248, 0.532, 0.202],
      [-0.25, s * 0.502, 0.266, 0.593, 0.244],
      [0.21, s * 0.463, 0.274, 0.637, 0.272],
      [0.51, s * 0.439, 0.264, 0.638, 0.314],
      [0.65, s * 0.416, 0.234, 0.614, 0.34],
      [0.725, s * 0.402, 0.176, 0.555, 0.369],
      [0.754, s * 0.377, 0.071, 0.489, 0.399],
    ];
    loft(g, body, pod, S + 6, radial, 0.69);
    intake(g, m, s * 0.474, 0.466, 0.743, 0.204, 0.064, -s * 0.11);
    ridge(
      g,
      teal,
      M([
        [0.242, 0.489, 0.765],
        [0.401, 0.544, 0.759],
        [0.599, 0.536, 0.705],
        [0.676, 0.503, 0.618],
        [0.694, 0.523, 0.432],
        [0.706, 0.542, 0.142],
        [0.7, 0.52, -0.255],
        [0.633, 0.461, -0.68],
        [0.529, 0.368, -1.06],
        [0.351, 0.287, -1.4],
      ]),
      0.013,
      hi ? 7 : 5,
    );
    ridge(
      g,
      edge,
      M([
        [0.237, 0.616, 0.53],
        [0.291, 0.615, 0.343],
        [0.328, 0.606, 0.094],
        [0.33, 0.625, -0.2],
        [0.267, 0.71, -0.415],
      ]),
      0.021,
    );
    ridge(
      g,
      carbon,
      M([
        [0.277, 0.572, 0.335],
        [0.325, 0.579, 0.17],
        [0.367, 0.578, -0.11],
        [0.325, 0.6, -0.351],
        [0.252, 0.715, -0.445],
      ]),
      0.025,
    );
    // Trim follows front shoulder of the nose; a slim parallel highlight traces
    // it without baking text, sticker logos or sponsor marks.
    ridge(
      g,
      teal,
      M([
        [0.068, 0.224, F - 0.057],
        [0.1, 0.274, F - 0.29],
        [0.125, 0.343, A + 0.27],
        [0.156, 0.412, A - 0.093],
        [0.205, 0.488, 1.36],
        [0.241, 0.55, 1.02],
        [0.262, 0.585, 0.71],
      ]),
      0.014,
      hi ? 7 : 5,
    );
    ridge(
      g,
      darkTeal,
      M([
        [0.106, 0.194, F - 0.22],
        [0.143, 0.269, A + 0.36],
        [0.176, 0.33, A - 0.01],
        [0.23, 0.408, 1.15],
      ]),
      0.008,
      5,
    );
    ridge(
      g,
      edge,
      M([
        [0.84, 0.126, 0.658],
        [0.884, 0.123, 0.248],
        [0.884, 0.122, -0.43],
        [0.803, 0.125, -0.87],
        [0.67, 0.144, -1.3],
      ]),
      0.013,
    );
    if (hi) {
      for (let j = 0; j < 5; j++) {
        const z = -0.18 - j * 0.099,
          y = 0.612 - j * 0.0115;
        ridge(
          g,
          voidM,
          M([
            [0.322, y + 0.015, z - 0.004],
            [0.403, y + 0.005, z + 0.039],
            [0.487, y - 0.021, z + 0.052],
          ]),
          0.009,
          5,
        );
      }
      for (const z of [0.64, 0.19, -0.77, -1.16]) {
        ellipsoid(g, bolts, s * 0.79, 0.124, z, 0.012, 0.004, 0.012, 5);
      }
    }
    // Inboard brake ducts and wishbone geometry leave the animated wheels intact.
    for (const f of SIDES) {
      const q = f * A,
        px = W - 0.177;
      for (const level of [0, 1]) {
        const y = level ? r + 0.092 : r - 0.128;
        for (const sweep of [-1, 1])
          arm(
            g,
            carbon,
            [s * (f > 0 ? 0.166 : 0.212), y + 0.011, q + sweep * 0.367],
            [s * (px - 0.146), y - 0.025, q + sweep * 0.026],
            0.03,
            0.01,
          );
      }
      arm(
        g,
        edge,
        [s * 0.157, r + 0.025, q - 0.2],
        [s * (px - 0.147), r - 0.079, q + 0.108],
        0.013,
        0.013,
      );
      ellipsoid(
        g,
        under,
        s * (px - 0.176),
        r + 0.006,
        q - 0.045,
        0.064,
        0.088,
        0.113,
        8,
      );
    }
    // Halo: the curve sits outside the shoulder and over the driver opening.
    ridge(
      g,
      carbon,
      M([
        [0, 0.849, 0.376],
        [0.18, 0.846, 0.304],
        [0.303, 0.814, 0.119],
        [0.296, 0.776, -0.155],
        [0.23, 0.674, -0.43],
      ]),
      0.038,
      hi ? 9 : 6,
    );
    ridge(
      g,
      teal,
      M([
        [0.09, 0.881, 0.35],
        [0.181, 0.874, 0.302],
        [0.256, 0.856, 0.202],
      ]),
      0.009,
      5,
    );
    // Rearview mirrors and slender mount.
    ridge(
      g,
      edge,
      M([
        [0.325, 0.608, 0.502],
        [0.438, 0.69, 0.443],
        [0.525, 0.724, 0.417],
      ]),
      0.017,
    );
    ellipsoid(g, body, s * 0.532, 0.728, 0.408, 0.096, 0.029, 0.058, 9);
    ellipsoid(g, teal, s * 0.534, 0.738, 0.425, 0.086, 0.015, 0.036, 8);
    ellipsoid(g, src.glass, s * 0.546, 0.728, 0.366, 0.071, 0.023, 0.008, 8);

    // Front wing sideplates are swept and thin, plus a secondary outward blade.
    fillet(g, carbon, s, [
      [W * 0.995, 0.102, F + 0.118],
      [W * 0.987, 0.092, F - 0.45],
      [W * 0.953, 0.151, F - 0.543],
      [W * 0.965, 0.243, F - 0.487],
      [W * 0.987, 0.333, F - 0.141],
      [W * 0.994, 0.295, F + 0.033],
    ]);
    fillet(
      g,
      teal,
      s,
      [
        [W * 0.998, 0.298, F - 0.068],
        [W * 0.995, 0.326, F - 0.157],
        [W * 0.981, 0.245, F - 0.386],
        [W * 0.989, 0.23, F - 0.373],
      ],
      0.006,
    );
    if (hi) {
      fillet(
        g,
        edge,
        s,
        [
          [W * 0.929, 0.123, F - 0.397],
          [W * 0.905, 0.188, F - 0.46],
          [W * 0.914, 0.25, F - 0.283],
          [W * 0.934, 0.186, F - 0.156],
        ],
        0.011,
      );
      fillet(
        g,
        carbon,
        s,
        [
          [W * 0.781, 0.122, F - 0.446],
          [W * 0.77, 0.197, F - 0.433],
          [W * 0.786, 0.233, F - 0.324],
          [W * 0.81, 0.146, F - 0.239],
        ],
        0.009,
      );
    }

    // Rear wing vertical endplates and full-depth diffuser strakes.
    fillet(g, carbon, s, [
      [W * 0.553, 0.578, R + 0.278],
      [W * 0.544, 0.629, R - 0.095],
      [W * 0.507, 0.885, R - 0.095],
      [W * 0.534, 0.997, R + 0.048],
      [W * 0.555, 0.993, R + 0.341],
      [W * 0.576, 0.851, R + 0.405],
      [W * 0.568, 0.693, R + 0.287],
    ]);
    fillet(
      g,
      teal,
      s,
      [
        [W * 0.568, 0.985, R + 0.326],
        [W * 0.53, 0.99, R + 0.066],
        [W * 0.514, 0.956, R - 0.01],
        [W * 0.525, 0.95, R + 0.072],
        [W * 0.565, 0.968, R + 0.304],
      ],
      0.005,
    );
    ridge(
      g,
      edge,
      M([
        [0.376, 0.133, -A + 0.27],
        [0.406, 0.112, -A],
        [0.456, 0.151, R + 0.284],
        [0.464, 0.245, R + 0.026],
      ]),
      0.014,
      5,
    );
    for (const x of [0.18, 0.31, 0.45]) {
      fillet(
        g,
        carbon,
        s,
        [
          [x, 0.087, -A - 0.048],
          [x, 0.089, R + 0.04],
          [x, 0.169, R + 0.025],
          [x, 0.19, R + 0.13],
          [x, 0.104, -A + 0.29],
        ],
        0.017,
      );
    }
  }

  // Front wing: natural outwash and four band heights rather than parallel slabs.
  const makeFront = (z, y, depth, size, taper, material) => {
    const seq = [-1, -0.8, -0.61, -0.4, -0.19, 0, 0.19, 0.4, 0.61, 0.8, 1];
    return foil(
      g,
      material,
      seq.map((t) => {
        const a = Math.abs(t),
          a2 = a * a;
        return [
          t * W * size,
          y + 0.051 * a2 - 0.014 * a,
          z - 0.136 * a2 + 0.027 * a,
          depth * (1 - taper * a2),
          0.015 + 0.006 * (1 - a),
          0.041 + 0.029 * a,
        ];
      }),
      hi ? 14 : 10,
    );
  };
  makeFront(F - 0.069, 0.116, 0.417, 0.985, 0.2, carbon);
  makeFront(F - 0.228, 0.162, 0.31, 0.949, 0.18, edge);
  makeFront(F - 0.344, 0.221, 0.236, 0.919, 0.177, carbon);
  makeFront(F - 0.418, 0.265, 0.144, 0.892, 0.244, darkTeal);
  for (const s of SIDES) {
    arm(
      g,
      carbon,
      [s * 0.06, 0.211, F - 0.159],
      [s * 0.08, 0.143, F - 0.12],
      0.029,
      0.014,
    );
    ridge(
      g,
      teal,
      [
        [s * 0.27, 0.234, F - 0.432],
        [s * 0.51, 0.252, F - 0.474],
        [s * 0.78, 0.258, F - 0.53],
        [s * 0.9, 0.275, F - 0.552],
      ],
      0.008,
      6,
    );
  }

  // Real airbox mouth, spine fin, halo center strut, rear wing and beam wing.
  intake(g, m, 0, 0.926, -0.46, 0.111, 0.071, 0);
  loft(
    g,
    edge,
    [
      [-1.11, 0, 0.067, 0.911, 0.795],
      [-0.81, 0, 0.097, 0.989, 0.822],
      [-0.49, 0, 0.111, 0.998, 0.849],
    ],
    17,
    radial,
  );
  outline(
    g,
    carbon,
    [
      [0, 0.949, -0.817],
      [0, 0.885, -1.07],
      [0, 0.774, -1.82],
      [0, 0.664, -2.06],
      [0, 0.649, -1.57],
      [0, 0.869, -0.86],
    ],
    0.021,
    0,
  );
  ridge(
    g,
    edge,
    [
      [0, 0.842, 0.389],
      [0, 0.736, 0.432],
      [0, 0.63, 0.463],
    ],
    0.032,
    8,
  );
  for (const s of SIDES)
    arm(
      g,
      carbon,
      [s * 0.094, 0.409, R + 0.163],
      [s * 0.101, 0.876, R + 0.258],
      0.042,
      0.027,
    );
  const backWing = (y, z, chord, half, mat, tilt) =>
    foil(
      g,
      mat,
      [-1, -0.75, -0.44, 0, 0.44, 0.75, 1].map((t) => [
        t * half,
        y + 0.031 * t * t,
        z - 0.031 * t * t,
        chord * (1 - 0.094 * t * t),
        0.018,
        tilt,
      ]),
      hi ? 14 : 10,
    );
  backWing(0.85, R + 0.206, 0.329, W * 0.54, edge, 0.135);
  backWing(0.958, R + 0.192, 0.243, W * 0.547, carbon, 0.099);
  backWing(1.006, R + 0.228, 0.057, W * 0.541, teal, 0.015);
  backWing(0.368, R + 0.122, 0.221, W * 0.443, carbon, 0.094);
  backWing(0.322, R + 0.012, 0.178, W * 0.371, edge, 0.052);
  add(
    g,
    new T.CylinderGeometry(0.05, 0.06, 0.077, 16),
    bolts,
    0,
    0.397,
    R - 0.012,
  ).rotation.x = Math.PI / 2;
  add(
    g,
    new T.CircleGeometry(0.045, 18),
    voidM,
    0,
    0.397,
    R - 0.052,
  ).rotation.y = Math.PI;
  outline(
    g,
    voidM,
    [
      [-0.073, 0.244, R - 0.077],
      [0.073, 0.244, R - 0.077],
      [0.068, 0.323, R - 0.077],
      [-0.068, 0.323, R - 0.077],
    ],
    0.018,
    2,
  );
  for (let j = 0; j < 5; j++)
    add(
      g,
      new T.BoxGeometry(0.017, 0.03, 0.012),
      src.tail,
      (j - 2) * 0.022,
      0.285,
      R - 0.09,
    );
}

export function formulaTireLettering(wheels, r, cheap = false, low = false) {
  const yellow = pbr(0xe4cd58, 0.15, 0.67),
    slate = pbr(0x324348, 0.57, 0.41);
  for (const { o, s, f } of wheels) {
    const x = s * 0.212,
      a0 = (f > 0 ? 1 : -1) * 0.15,
      markings = [];
    for (const base of [a0, a0 + Math.PI]) {
      markings.push(
        new T.RingGeometry(
          r * 0.905,
          r * 0.93,
          cheap ? 15 : 30,
          1,
          base + 0.15,
          Math.PI - 0.3,
        )
          .rotateY(Math.PI * 0.5)
          .translate(x, 0, 0),
      );
      if (!cheap && !low)
        for (let j = 0; j < 8; j++) {
          const a = base + 0.25 + j * 0.095;
          markings.push(
            new T.BoxGeometry(
              0.003,
              r * (j % 3 === 0 ? 0.092 : 0.054),
              r * 0.028,
            )
              .rotateX(a + Math.PI * 0.5)
              .translate(
                x + s * 0.002,
                Math.sin(a) * r * 0.846,
                Math.cos(a) * r * 0.846,
              ),
          );
        }
    }
    add(o, mergeGeometries(markings), yellow);
    markings.forEach((b) => b.dispose());
    if (!cheap && !low) {
      const rim = add(
        o,
        new T.TorusGeometry(r * 0.75, 0.007, 6, 32),
        slate,
        s * 0.216,
        0,
        0,
      );
      rim.rotation.y = Math.PI * 0.5;
    }
  }
}
