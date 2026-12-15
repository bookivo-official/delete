// Original low-poly Thar-inspired SUV from the user's exterior reference.
export function buildThar({ T, g, m, fleetSpec, detail }) {
  const [wb, len, width, H, , , , r] = fleetSpec;
  const L = len / 2,
    w = width / 2,
    nose = L - 0.095,
    back = -L + 0.077;
  const paint = m.paint,
    dark = m.dark;
  const mat = (color, metalness, roughness) =>
    new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      side: T.DoubleSide,
    });
  const plastic = mat(0x25272a, 0.06, 0.75),
    fabric = mat(0x333537, 0.02, 0.86);
  const glass = mat(0x30404a, 0.44, 0.16),
    inset = mat(0x101215, 0.18, 0.48);
  const trim = mat(0x959da0, 0.46, 0.36),
    lens = mat(0xbec8ce, 0.16, 0.16);
  const lensEdge = mat(0x56626a, 0.3, 0.36),
    amber = mat(0xe89014, 0.13, 0.29);
  const seam = mat(0x393a3a, 0.07, 0.68),
    canvasLine = mat(0x5b5b5d, 0.04, 0.76);
  const wheelRubber = m.rubber,
    tail = m.tail,
    led = m.led;
  const add = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
    return o;
  };
  const box = (m, x, y, z, a, b, c) =>
    add(new T.BoxGeometry(a, b, c), m, x, y, z);
  const poly = (m, ...verts) => {
    const p = verts.flat();
    const i = [];
    for (let j = 1; j < verts.length - 1; j++) i.push(0, j, j + 1);
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geom.setIndex(i);
    geom.computeVertexNormals();
    m.side = T.DoubleSide;
    return add(geom, m);
  };
  const strip = (m, rows) => {
    const p = rows.flat(2),
      ix = [];
    for (let j = 0; j < rows.length - 1; j++) {
      const i = j * 2;
      ix.push(i, i + 2, i + 1, i + 2, i + 3, i + 1);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    geom.setIndex(ix);
    geom.computeVertexNormals();
    m.side = T.DoubleSide;
    return add(geom, m);
  };
  const bar = (m, a, b, d = 0.012) => {
    const v1 = new T.Vector3(...a),
      v2 = new T.Vector3(...b),
      mid = v1.clone().lerp(v2, 0.5);
    const o = box(m, mid.x, mid.y, mid.z, d, v1.distanceTo(v2), d);
    o.quaternion.setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      v2.sub(v1).normalize(),
    );
    return o;
  };
  const roundFace = (m, x, y, z, w, h, r) => {
    const q = new T.Shape(),
      l = -w / 2,
      b = -h / 2,
      u = w / 2,
      t = h / 2;
    q.moveTo(l + r, b);
    q.lineTo(u - r, b);
    q.quadraticCurveTo(u, b, u, b + r);
    q.lineTo(u, t - r);
    q.quadraticCurveTo(u, t, u - r, t);
    q.lineTo(l + r, t);
    q.quadraticCurveTo(l, t, l, t - r);
    q.lineTo(l, b + r);
    q.quadraticCurveTo(l, b, l + r, b);
    return add(new T.ShapeGeometry(q, detail ? 7 : 4), m, x, y, z);
  };
  const disc = (m, x, y, z, rad, deep) => {
    const o = add(
      new T.CylinderGeometry(rad, rad, deep, detail ? 26 : 12),
      m,
      x,
      y,
      z,
    );
    o.rotation.x = Math.PI / 2;
    return o;
  };
  const tor = (m, x, y, z, rad, depth) =>
    add(new T.TorusGeometry(rad, depth, 5, detail ? 28 : 14), m, x, y, z);
  const yWaist = 1.092,
    yFloor = 0.4,
    radius = r + 0.074,
    sideX = w - 0.081;
  const endTaper = (z) => Math.max(0, (Math.abs(z) - 1.69) / 0.35);
  const sx = (z) => sideX - 0.12 * endTaper(z);
  const arch = (z) => {
    const d = Math.min(Math.abs(z - wb / 2), Math.abs(z + wb / 2));
    return d < radius
      ? Math.max(yFloor, r + Math.sqrt(radius * radius - d * d))
      : yFloor;
  };
  // Face the undercut rocker, body shoulder and fender openings with separate surfaces.
  let zs = Array.from(
    { length: detail ? 65 : 31 },
    (_, i) => back + ((nose - back) * i) / (detail ? 64 : 30),
  );
  for (const center of [-wb / 2, wb / 2])
    for (const sign of [-1, 1])
      zs.push(
        center + sign * (radius - 0.003),
        center + sign * (radius + 0.003),
      );
  zs.sort((a, b) => a - b);
  for (const sign of [-1, 1]) {
    const f = (x) => sign * x;
    strip(
      paint,
      zs.map((z) => [
        [f(sx(z) - 0.023), arch(z), z],
        [f(sx(z)), yWaist - 0.087, z],
      ]),
    );
    strip(
      paint,
      zs.map((z) => [
        [f(sx(z)), yWaist - 0.087, z],
        [f(sx(z) - 0.027), yWaist, z],
      ]),
    );
    bar(
      seam,
      [f(sideX + 0.003), 1.006, -0.64],
      [f(sideX + 0.003), 1.006, 0.67],
      0.009,
    );
    // The front opening flares outward, with a black outer lip and scalloped return.
    for (const center of [-wb / 2, wb / 2]) {
      const q = detail ? 21 : 13;
      const sections = Array.from({ length: q + 1 }, (_, i) => {
        const a = 0.11 + ((Math.PI - 0.22) * i) / q;
        const z = center + Math.cos(a) * radius,
          y = r + Math.sin(a) * radius;
        return {
          z,
          y,
          oz: center + Math.cos(a) * (radius + 0.135),
          oy: r + Math.sin(a) * (radius + 0.132),
        };
      });
      strip(
        plastic,
        sections.map((o) => [
          [f(w + 0.023), o.y, o.z],
          [f(sx(o.oz) - 0.006), o.oy, o.oz],
        ]),
      );
      strip(
        inset,
        sections.map((o) => [
          [f(w + 0.023), o.y, o.z],
          [f(sx(o.z) - 0.075), o.y - 0.02, o.z],
        ]),
      );
      const stepY = 0.425;
      if (center > 0)
        box(amber, f(w - 0.006), 0.947, center - 0.14, 0.019, 0.035, 0.069);
    }
    // Two-door stampings, exposed hinges, mirror block and textured side rail.
    box(plastic, f(w - 0.013), 0.426, 0.025, 0.132, 0.09, 1.47);
    box(lensEdge, f(w + 0.011), 0.475, 0.025, 0.095, 0.017, 1.37);
    if (detail)
      for (let j = 0; j < 11; j++)
        box(inset, f(w + 0.022), 0.488, -0.58 + j * 0.118, 0.071, 0.01, 0.026);
    const d0 = -0.7,
      d1 = 0.7,
      x = f(sideX + 0.006);
    bar(seam, [x, 0.48, d0], [x, 1.06, d0], 0.012);
    bar(seam, [x, 0.53, d1], [x, 1.07, d1], 0.012);
    bar(seam, [x, 0.51, d0], [x, 0.51, d1], 0.009);
    box(plastic, f(sideX + 0.018), 1.013, -0.54, 0.033, 0.047, 0.118);
    box(inset, f(sideX + 0.035), 1.028, -0.535, 0.013, 0.016, 0.083);
    for (const hinge of [0.64, 0.9]) {
      box(lensEdge, f(sideX + 0.012), hinge, 0.705, 0.036, 0.037, 0.067);
      box(trim, f(sideX + 0.039), hinge, 0.704, 0.015, 0.028, 0.031);
    }
    bar(
      plastic,
      [f(sideX - 0.015), 1.28, 0.701],
      [f(w + 0.054), 1.43, 0.718],
      0.07,
    );
    box(plastic, f(w + 0.08), 1.464, 0.728, 0.137, 0.153, 0.199);
    box(lensEdge, f(w + 0.083), 1.464, 0.625, 0.087, 0.101, 0.01);
  }
  // Sculpted, near-flat hood: raised centre, bevel facets, and shallow ribs.
  const cabinF = 0.73,
    cabinR = -1.83,
    roofY = H - 0.043,
    upper = roofY - 0.025;
  const hoodRows = [
    [cabinF, 1.25],
    [1.04, 1.232],
    [1.55, 1.182],
    [nose, 1.132],
  ];
  for (const sign of [-1, 1]) {
    const f = (x) => sign * x;
    strip(
      paint,
      hoodRows.map(([z, y]) => [
        [0, y, z],
        [f(0.44), y - 0.017, z],
      ]),
    );
    strip(
      paint,
      hoodRows.map(([z, y]) => [
        [f(0.44), y - 0.017, z],
        [f(sx(z) - 0.027), yWaist, z],
      ]),
    );
    if (detail) {
      bar(seam, [f(0.48), 1.231, 0.82], [f(0.5), 1.126, 1.77], 0.007);
      box(plastic, f(0.648), 1.147, 1.684, 0.046, 0.041, 0.057);
    }
  }
  // Side windows and thick seals, light steel A pillar plus rigid dark-edged top.
  const bottomX = sideX - 0.045,
    roofX = bottomX - 0.101;
  const topFront = 0.43,
    topRear = -1.79;
  for (const sign of [-1, 1]) {
    const f = (x) => sign * x;
    poly(
      paint,
      [f(bottomX), yWaist, cabinF],
      [f(bottomX), yWaist, cabinR],
      [f(roofX), upper, topRear],
      [f(roofX), upper, topFront],
    );
    const win = (zb0, zb1, zt0, zt1, edge = true) => {
      const q = [
        [f(bottomX + 0.014), 1.223, zb0],
        [f(bottomX + 0.014), 1.223, zb1],
        [f(roofX + 0.039), upper - 0.093, zt1],
        [f(roofX + 0.039), upper - 0.093, zt0],
      ];
      poly(glass, ...q);
      if (edge)
        for (let i = 0; i < 4; i++) bar(plastic, q[i], q[(i + 1) % 4], 0.033);
    };
    win(0.584, -0.516, 0.383, -0.512);
    win(-0.702, -1.699, -0.702, -1.683);
    bar(
      plastic,
      [f(roofX + 0.024), upper - 0.035, -1.77],
      [f(roofX + 0.024), upper - 0.035, -0.63],
      0.049,
    );
    bar(
      canvasLine,
      [f(roofX + 0.013), roofY - 0.006, topFront],
      [f(roofX + 0.013), roofY - 0.006, topRear],
      0.011,
    );
  }
  poly(
    fabric,
    [-roofX, roofY, topFront],
    [roofX, roofY, topFront],
    [roofX, roofY, topRear],
    [-roofX, roofY, topRear],
  );
  poly(
    fabric,
    [-roofX, roofY, topRear],
    [roofX, roofY, topRear],
    [bottomX, yWaist, cabinR],
    [-bottomX, yWaist, cabinR],
  );
  // Wiper scuttle closes the shelf between hood and the upright cabin.
  poly(
    plastic,
    [-sideX + 0.023, 1.094, cabinF],
    [sideX - 0.023, 1.094, cabinF],
    [bottomX, 1.247, cabinF - 0.039],
    [-bottomX, 1.247, cabinF - 0.039],
  );
  poly(
    paint,
    [-sideX + 0.022, 1.093, cabinF],
    [-bottomX, 1.247, cabinF - 0.039],
    [-bottomX, 1.103, cabinF - 0.091],
  );
  poly(
    paint,
    [sideX - 0.022, 1.093, cabinF],
    [bottomX, 1.247, cabinF - 0.039],
    [bottomX, 1.103, cabinF - 0.091],
  );
  poly(
    paint,
    [-bottomX, 1.235, cabinF],
    [bottomX, 1.235, cabinF],
    [roofX, upper, topFront],
    [-roofX, upper, topFront],
  );
  const blind = [
    [-bottomX + 0.045, 1.285, cabinF - 0.019],
    [bottomX - 0.045, 1.285, cabinF - 0.019],
    [roofX - 0.043, upper - 0.052, topFront + 0.039],
    [-roofX + 0.043, upper - 0.052, topFront + 0.039],
  ];
  poly(glass, ...blind);
  for (let i = 0; i < 4; i++) bar(plastic, blind[i], blind[(i + 1) % 4], 0.032);
  for (const sign of [-1, 1]) {
    bar(
      plastic,
      [sign * 0.19, 1.292, 0.724],
      [sign * 0.45, 1.35, 0.704],
      0.014,
    );
    bar(seam, [sign * 0.145, 1.302, 0.72], [sign * 0.465, 1.356, 0.701], 0.01);
  }
  const rearWin = [
    [-0.56, 1.241, cabinR - 0.003],
    [0.56, 1.241, cabinR - 0.003],
    [0.53, upper - 0.101, topRear - 0.052],
    [-0.53, upper - 0.101, topRear - 0.052],
  ];
  poly(glass, ...rearWin);
  for (let i = 0; i < 4; i++)
    bar(plastic, rearWin[i], rearWin[(i + 1) % 4], 0.027);
  if (detail)
    for (let j = 0; j < 6; j++)
      bar(
        seam,
        [-0.51, 1.28 + j * 0.065, cabinR - 0.019 + j * 0.001],
        [0.51, 1.28 + j * 0.065, cabinR - 0.019 + j * 0.001],
        0.004,
      );
  // Vertical-slot front face, two deeply recessed round lamps and contrast bumper.
  const bigZ = L - 0.055;
  box(paint, 0, 0.878, bigZ - 0.037, 1.493, 0.467, 0.08);
  roundFace(plastic, 0, 0.865, bigZ + 0.025, 0.667, 0.396, 0.098);
  roundFace(inset, 0, 0.865, bigZ + 0.033, 0.631, 0.369, 0.086);
  for (let j = -3; j <= 3; j++) {
    const x = j * 0.084;
    box(
      lensEdge,
      x,
      0.862,
      bigZ + 0.038,
      0.015,
      0.33 - (Math.abs(j) === 3 ? 0.026 : 0),
      0.013,
    ).rotation.x = 0.067;
  }
  if (detail)
    for (let j = -4; j <= 4; j++)
      box(lensEdge, 0, 0.863 + j * 0.033, bigZ + 0.038, 0.572, 0.004, 0.005);
  for (const sign of [-1, 1]) {
    const x = sign * 0.571,
      y = 1.006;
    disc(plastic, x, y, bigZ + 0.012, 0.151, 0.048);
    tor(lensEdge, x, y, bigZ + 0.047, 0.113, 0.01);
    disc(lens, x, y, bigZ + 0.037, 0.106, 0.02);
    disc(led, x + sign * 0.019, y - 0.006, bigZ + 0.053, 0.044, 0.013);
    if (detail)
      for (const t of [-1, 0, 1])
        bar(
          lensEdge,
          [x - 0.071, y + t * 0.034, bigZ + 0.052],
          [x + 0.071, y + t * 0.034, bigZ + 0.052],
          0.005,
        );
    box(
      plastic,
      sign * 0.78,
      0.889,
      bigZ - 0.005,
      0.16,
      0.106,
      0.06,
    ).rotation.z = sign * -0.2;
    box(lens, sign * 0.782, 0.89, bigZ + 0.029, 0.11, 0.037, 0.013).rotation.z =
      sign * -0.2;
    box(plastic, sign * 0.67, 0.568, bigZ + 0.027, 0.324, 0.252, 0.175);
    disc(inset, sign * 0.665, 0.561, bigZ + 0.118, 0.067, 0.027);
    disc(lens, sign * 0.665, 0.564, bigZ + 0.136, 0.04, 0.01);
  }
  box(trim, 0, 0.579, bigZ + 0.065, 1.125, 0.211, 0.17);
  box(inset, 0, 0.467, bigZ + 0.105, 0.52, 0.056, 0.046);
  box(plastic, 0, 0.385, bigZ - 0.002, 0.854, 0.055, 0.241).rotation.x = 0.14;
  // Tailgate, independent vertical lights, step bumper, spare and mud guards.
  box(paint, 0, 0.78, back - 0.044, 1.57, 0.597, 0.107);
  box(plastic, 0, 0.451, -L + 0.009, 1.72, 0.17, 0.155);
  box(inset, 0, 0.538, -L + 0.001, 1.231, 0.031, 0.114);
  for (const sign of [-1, 1]) {
    box(inset, sign * 0.701, 0.837, -L + 0.002, 0.179, 0.217, 0.05);
    box(tail, sign * 0.701, 0.87, -L - 0.027, 0.132, 0.129, 0.025);
    box(lens, sign * 0.701, 0.798, -L - 0.029, 0.107, 0.029, 0.022);
    box(plastic, sign * 0.731, 0.426, -1.714, 0.25, 0.252, 0.036);
  }
  disc(wheelRubber, 0, 0.88, -L - 0.009, 0.331, 0.191);
  disc(inset, 0, 0.88, -L - 0.113, 0.245, 0.017);
  disc(trim, 0, 0.88, -L - 0.128, 0.069, 0.023);
  for (let j = 0; j < 5; j++) {
    const a = (j * Math.PI * 2) / 5;
    const t = box(
      trim,
      Math.sin(a) * 0.132,
      0.88 + Math.cos(a) * 0.132,
      -L - 0.129,
      0.039,
      0.151,
      0.019,
    );
    t.rotation.z = -a;
  }
  return g;
}

export function addTharWheelDesign({
  T,
  wheel,
  side,
  r,
  detail,
  wheelPaint = 0,
}) {
  if (!detail) return;
  const rim = new T.MeshStandardMaterial({
    color: [0xb1b5b8, 0x45474c, 0xb8914b][wheelPaint] ?? 0xb1b5b8,
    metalness: 0.66,
    roughness: 0.255,
  });
  const lip = new T.MeshStandardMaterial({
    color: 0x6b7480,
    metalness: 0.69,
    roughness: 0.34,
  });
  const x = side * 0.168;
  function add(geom, material, y = 0, z = 0) {
    const o = new T.Mesh(geom, material);
    o.position.set(x, y, z);
    wheel.add(o);
    return o;
  }
  add(new T.TorusGeometry(r * 0.69, 0.01, 5, 30), lip).rotation.y = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI) / 2.5;
    for (const bend of [-0.08, 0.08]) {
      const b = a + bend;
      const spoke = add(
        new T.BoxGeometry(0.023, r * 0.49, 0.031),
        rim,
        Math.cos(b) * r * 0.4,
        Math.sin(b) * r * 0.4,
      );
      spoke.rotation.x = b + bend;
    }
  }
}
