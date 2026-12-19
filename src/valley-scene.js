import * as T from "three";
import { roads } from "./valley-drive.js";
import { art } from "./assets.js";
import { skyline, photoCrown } from "./valley.js";
import { blenderTree, blenderDetailedTree } from "./nature.js";
import { wreckEffects, glowMap } from "./wreck.js";
import { createValleyWildlife } from "./valley-wildlife.js";
import { climate } from "./climate.js";
import { region, routeRoadGeometry } from "./valley-route.js";

function facade() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#66727a";
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 6; x++) {
      const a = x * 85 + 6,
        b = y * 85 + 8;
      g.fillStyle = "#21272b";
      g.fillRect(a, b, 76, 66);
      const grad = g.createLinearGradient(a, b, a + 20, b + 60);
      grad.addColorStop(0, "#72909c");
      grad.addColorStop(1, "#162333");
      g.fillStyle = (x * 3 + y * 4) % 13 ? grad : "#ffca89";
      g.fillRect(a + 3, b + 4, 71, 60);
      g.fillStyle = "#232e33";
      g.fillRect(a + 36, b, 3, 64);
      g.fillRect(a, b + 14, 74, 3);
      g.fillStyle = "#b6afa1";
      g.fillRect(a - 6, b + 67, 86, 7);
    }
  const m = new T.CanvasTexture(c);
  m.colorSpace = T.SRGBColorSpace;
  return m;
}
function walker(index) {
  const root = new T.Group(),
    parts = [];
  const name = "Walker" + (index % 4);
  if (art.walkers?.getObjectByName(name)) {
    const mat = new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    });
    const piece = (suffix, x, y) => {
      const mesh = new T.Mesh(
        art.walkers.getObjectByName(name + suffix).geometry,
        mat,
      );
      root.add(mesh);
      mesh.position.set(x, y, 0);
      mesh.castShadow = true;
      return mesh;
    };
    piece("", 0, 0);
    for (const s of [-1, 1])
      parts.push(
        piece("Leg", s * 0.093, 0.876),
        piece("Arm", s * 0.229, 1.391),
      );
    root.scale.setScalar(0.93 + (index % 5) * 0.03);
    return { root, parts };
  }
  const skin = [0x975a39, 0xd39872, 0x70432e, 0xefbc95][index % 4],
    coat = [0xe58830, 0x306c95, 0xb44538, 0xd3d0bd, 0x326c57][index % 5];
  function shape(parent, x, y, z, w, h, d, color) {
    const o = new T.Mesh(
      new T.SphereGeometry(1, 9, 7),
      new T.MeshLambertMaterial({ color }),
    );
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.castShadow = true;
    parent.add(o);
  }
  shape(root, 0, 1.15, 0, 0.246, 0.407, 0.156, coat);
  shape(root, 0, 1.611, 0, 0.133, 0.178, 0.14, skin);
  shape(root, 0, 1.71, -0.024, 0.143, 0.112, 0.146, 0x30221c);
  for (let s of [-1, 1])
    for (let arm of [false, true]) {
      const pivot = new T.Group();
      root.add(pivot);
      parts.push(pivot);
      pivot.position.set(s * (arm ? 0.247 : 0.107), arm ? 1.395 : 0.867, 0);
      shape(
        pivot,
        0,
        -0.213,
        0,
        arm ? 0.078 : 0.109,
        0.276,
        0.092,
        arm ? coat : 0x27394b,
      );
      shape(
        pivot,
        0,
        arm ? -0.536 : -0.614,
        0.024,
        0.074,
        arm ? 0.185 : 0.255,
        0.074,
        arm ? skin : 0x263646,
      );
      if (!arm) shape(pivot, 0, -0.814, 0.064, 0.098, 0.062, 0.161, 0x211e1c);
    }
  return { root, parts };
}
export function valleyScene(r, settings) {
  const scene = new T.Scene(),
    dome = new T.Mesh(
      new T.SphereGeometry(1800, 40, 24),
      new T.MeshBasicMaterial({
        side: T.BackSide,
        fog: false,
        color: art.alps ? 0xffffff : 0x97c4ea,
      }),
    );
  scene.add(dome);
  if (!r.course) skyline(dome, 2);
  scene.fog = new T.FogExp2(0xb4c8ce, 0.0044);
  const sun = new T.DirectionalLight(0xffe1b3, 2.52);
  sun.castShadow = !!settings.Shadows;
  sun.shadow.mapSize.set(1536, 1536);
  Object.assign(sun.shadow.camera, {
    left: -50,
    right: 50,
    bottom: -50,
    top: 50,
    far: 210,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  scene.add(new T.HemisphereLight(0xc5e4ff, 0xb6a388, 1.64), sun, sun.target);
  if (r.course) {
    const edge = new T.DirectionalLight(0xcfe6ff, 0.4);
    edge.position.set(-2, 3, -4);
    scene.add(edge);
    scene.fog = new T.Fog(0xb4c8ce, 36, 280);
  }
  const material = (color, map = null) =>
    new T.MeshLambertMaterial({ color, map });
  const add = (geometry, mat, x, y, z) => {
    const m = new T.Mesh(geometry, mat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  function surface(key, x, z, w, d, y, color, scale) {
    const map = art[key]?.clone();
    if (map) {
      map.repeat.set(w / scale, d / scale);
      map.needsUpdate = true;
      map.userData.shared = false;
    }
    const m = add(new T.PlaneGeometry(w, d), material(color, map), x, y, z);
    m.rotation.x = -Math.PI / 2;
  }
  surface("sparse_grassDiffuse", 0, 0, 7200, 7200, -0.05, 0xffffff, 7);
  const blocks = new Map(),
    cube = new T.BoxGeometry(),
    dummy = new T.Object3D();
  function box(color, x, y, z, w, h, d) {
    if (!blocks.has(color)) blocks.set(color, []);
    blocks.get(color).push([x, y, z, w, h, d]);
  }
  for (const v of roads)
    for (let turn of [false, true]) {
      const lane = (x, y, z, w, h, d, col) =>
        turn ? box(col, z, y, x, d, h, w) : box(col, x, y, z, w, h, d);
      surface(
        "asphalt_02Diffuse",
        turn ? 0 : v,
        turn ? v : 0,
        turn ? 960 : 13.4,
        turn ? 13.4 : 960,
        turn ? 0.01 : 0,
        0xc9cdd5,
        6,
      );
      for (let s of [-1, 1]) {
        for (let i = -478; i < 480; i += 4) {
          if (roads.some((q) => Math.abs(q - i) < 9)) continue;
          lane(v + 0.124 * s, 0.024, i, 0.103, 0.012, 3.98, 0xe8b443);
          lane(v + 6.24 * s, 0.024, i, 0.144, 0.012, 3.98, 0xe6e6da);
          if (!turn && Math.abs(v) < 160 && Math.abs(i) < 140)
            lane(v + 8.48 * s, 0.058, i, 3.5, 0.155, 3.96, 0xa09a8e);
        }
        if (!turn)
          for (let q of roads)
            for (let k = -5; k <= 5; k++)
              lane(v + k * 1.02, 0.028, q + 9.6 * s, 0.57, 0.01, 2.4, 0xe5e1d3);
      }
    }
  const loopRoad = new T.Mesh(
    routeRoadGeometry(r.route),
    new T.MeshStandardMaterial({
      map: art.asphalt_02Diffuse?.clone() || null,
      roughness: 0.87,
    }),
  );
  loopRoad.position.y = 0.01;
  loopRoad.receiveShadow = true;
  loopRoad.frustumCulled = false;
  scene.add(loopRoad);
  const weather = r.course
    ? climate(
        scene,
        dome,
        r.course.t,
        settings,
        r.course.options,
        loopRoad.material,
        { color: new T.Color() },
        [],
      )
    : null;
  for (const offset of [-6.15, -0.14, 0.14, 6.15]) {
    const edge = Math.abs(offset) > 1;
    add(
      routeRoadGeometry(r.route, edge ? 0.085 : 0.065, 8, offset),
      material(edge ? 0xf5eee0 : 0xffbc2c),
      0,
      0.027,
      0,
    );
  }
  for (let km = 0; km < 15; km++) {
    const s = km * 1000,
      marker = s || 24,
      point = r.route.at(marker),
      dir = r.route.tangent(marker);
    const x = point.x - dir.z * 7.95,
      z = point.z + dir.x * 7.95;
    const board = document.createElement("canvas");
    board.width = 512;
    board.height = 208;
    const ctx = board.getContext("2d");
    ctx.fillStyle = "#043d42";
    ctx.fillRect(0, 0, 512, 208);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 7;
    ctx.strokeRect(7, 7, 498, 194);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 49px sans-serif";
    ctx.fillText(region(s).toUpperCase(), 256, 75);
    ctx.fillStyle = "#ffdf75";
    ctx.font = "bold 70px sans-serif";
    ctx.fillText(km ? km + " KM" : "15 KM", 256, 163);
    const map = new T.CanvasTexture(board);
    map.colorSpace = T.SRGBColorSpace;
    const sign = add(
      new T.PlaneGeometry(2.7, 1.1),
      new T.MeshBasicMaterial({ map }),
      x,
      2,
      z,
    );
    sign.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
    add(
      new T.CylinderGeometry(0.06, 0.07, 1.54, 8),
      material(0x989fa1),
      x,
      0.77,
      z,
    );
  }

  if (!r.course) {
    const accessLength = Math.abs(r.route.at(0).z) - 480,
      accessTexture = art.asphalt_02Diffuse?.clone() || null;
    if (accessTexture) accessTexture.repeat.set(1, accessLength / 12);
    const accessRoad = new T.Mesh(
      new T.PlaneGeometry(13.4, accessLength),
      material(0xffffff, accessTexture),
    );
    accessRoad.rotation.x = -Math.PI / 2;
    accessRoad.position.set(0, 0.01, -(accessLength / 2 + 480));
    accessRoad.receiveShadow = true;
    scene.add(accessRoad);
  }
  const windows = material(0xffffff, facade());
  const stone =
    art.rock_07?.children.find((o) => o.isMesh)?.geometry.clone() ||
    new T.DodecahedronGeometry(1, 1);
  stone.center();
  stone.computeBoundingSphere();
  stone.scale(...Array(3).fill(1 / stone.boundingSphere.radius));
  const rockmat = material(0x928c82, art.rock_07Map);
  const moving = [],
    trees = [],
    logs = [],
    heroTrees = [],
    poolMap = glowMap(),
    poolGeo = new T.PlaneGeometry(7, 9),
    poolMat = new T.MeshBasicMaterial({
      color: 0xffcc73,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
      alphaMap: poolMap,
    });
  for (const o of r.scenery) {
    const { x, z, w, d, h } = o;
    if (o.type === "building") {
      box(windows, x, h / 2, z, w * 2, h, d * 2);
      box(0xbab6a7, x, h, z, w * 2 + 0.65, 0.49, d * 2 + 0.65);
      box(0x363b40, x, 1.6, z, w * 2 + 0.27, 3.2, d * 2 + 0.3);
      box(0xc09b65, x, 3.24, z, w * 2 + 1.55, 0.32, d * 2 + 0.88);
      for (let side of [-1, 1])
        for (let j = -8; j <= 8; j += 4)
          box(0x738995, x + side * (w + 0.18), 1.55, z + j, 0.18, 2.57, 3.35);
    } else if (o.type === "tree") trees.push(o);
    else if (o.type === "heroTree") heroTrees.push(o);
    else if (o.type === "log" || o.type === "fallen") logs.push(o);
    else if (o.type === "rock") {
      const m = add(stone, rockmat, x, 0.05, z);
      m.scale.setScalar(o.r * 1.34);
      m.rotation.y = x;
      m.castShadow = true;
    } else {
      const root = new T.Group();
      scene.add(root);
      root.position.set(x, 0, z);
      for (const [u, y, b, a, col] of [
        [0, 3.32, 0.138, 6.64, 0x303737],
        [-o.side * 0.87, 6.6, 1.8, 0.12, 0x353a40],
        [-o.side * 1.64, 6.49, 0.92, 0.16, 0xffda93],
        [0, 0.54, 0.315, 1.08, 0x434144],
      ]) {
        const m = new T.Mesh(
          cube,
          col === 0xffda93
            ? new T.MeshBasicMaterial({ color: col, toneMapped: false })
            : material(col),
        );
        m.scale.set(b, a, 0.27);
        m.position.set(u, y, 0);
        m.castShadow = true;
        root.add(m);
      }
      const glow = add(poolGeo, poolMat, x - o.side * 3, 0.04, z);
      glow.rotation.x = -Math.PI / 2;
      moving.push({ o, root, glow });
    }
  }
  const placeAsset = (asset, objects) => {
    if (!asset || !objects.length) return [];
    asset.updateMatrixWorld(true);
    const parts = [];
    asset.traverse((source) => {
      if (!source.isMesh) return;
      const geometry = source.geometry.clone();
      geometry.applyMatrix4(source.matrixWorld);
      const mat = Array.isArray(source.material)
        ? source.material.map((entry) => entry.clone())
        : source.material.clone();
      const mesh = new T.InstancedMesh(geometry, mat, objects.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      parts.push(mesh);
    });
    objects.forEach((object, i) => {
      dummy.position.set(object.x, 0, object.z);
      dummy.rotation.set(0, object.angle || 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      for (const mesh of parts) mesh.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of parts) mesh.instanceMatrix.needsUpdate = true;
    return parts;
  };
  const heroTreeInstances = placeAsset(art.vx_tree, heroTrees),
    fallenTrees = logs.filter((log) => log.type === "fallen");
  placeAsset(art.vx_fallen_tree, fallenTrees);
  if (art.vx_log && logs.length) {
    const instances = [];
    art.vx_log.updateMatrixWorld(true);
    art.vx_log.traverse((source) => {
      if (!source.isMesh) return;
      const geometry = source.geometry.clone();
      geometry.applyMatrix4(source.matrixWorld);
      const mat = source.material.clone();
      if (geometry.getAttribute("color")) mat.vertexColors = true;
      const mesh = new T.InstancedMesh(geometry, mat, logs.length);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      instances.push(mesh);
    });
    const onlyLogs = logs.filter((log) => log.type === "log");
    for (const mesh of instances) {
      mesh.count = onlyLogs.length;
    }
    onlyLogs.forEach((log, i) => {
      dummy.position.set(log.x, 0, log.z);
      dummy.rotation.set(0, log.angle, 0);
      dummy.updateMatrix();
      for (const mesh of instances) mesh.setMatrixAt(i, dummy.matrix);
    });
    for (const mesh of instances) mesh.instanceMatrix.needsUpdate = true;
  }
  const pondMaterial = new T.MeshLambertMaterial({
    color: 0x356d77,
    transparent: true,
    opacity: 0.84,
    depthWrite: true,
  });
  for (const pond of r.ponds) {
    const water = new T.Mesh(new T.CircleGeometry(pond.r, 36), pondMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(pond.x, -0.025, pond.z);
    water.receiveShadow = true;
    scene.add(water);
  }
  const wildlife =
    !r.course &&
    createValleyWildlife(
      scene,
      art.vx_bird,
      art.vx_monkey,
      r.monkeyStops,
      settings.Quality,
    );
  for (let [col, items] of blocks) {
    const m = new T.InstancedMesh(
      cube,
      col.isMaterial ? col : material(col),
      items.length,
    );
    items.forEach(([x, y, z, w, h, d], i) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.receiveShadow = true;
    m.castShadow = items[0][4] > 0.25;
    scene.add(m);
  }
  // Low vegetation softens the transition between forest floor and shoulder.
  if (art.fern_02?.children[0]?.geometry && settings.Vegetation) {
    const g = art.fern_02.children[0].geometry.clone();
    g.computeBoundingBox();
    const height = g.boundingBox.max.y - g.boundingBox.min.y;
    g.translate(0, -g.boundingBox.min.y, 0);
    g.scale(1 / height, 1 / height, 1 / height);
    const mat = material(0xaab686, art.fern_02Map);
    mat.side = T.DoubleSide;
    mat.alphaTest = 0.42;
    const ferns = new T.InstancedMesh(g, mat, 380);
    ferns.frustumCulled = false;
    scene.add(ferns);
    scene.userData.ferns = ferns;
  }
  const forest = [];
  for (let k = 0; k < 8; k++) {
    const low = blenderTree(k, true),
      near = blenderDetailedTree(k) || [blenderTree(k, false)];
    if (!low || !near[0]) continue;
    const species = trees.filter((o) => o.kind === k);
    const atlas = k < 4 ? art.conifers : art.mixedforest;
    const distant = atlas
      ? [
          photoCrown(k % 4, false, k < 4 ? 4 : 3, k < 4 ? 0.225 : 0.314),
          new T.MeshLambertMaterial({
            map: atlas,
            alphaTest: 0.4,
            side: T.DoubleSide,
            color: 0xb0aa82,
          }),
        ]
      : low;
    const layers = [near, [k === 7 ? low : distant]].map((list, j) =>
      list.map(([g, m]) => {
        const inst = new T.InstancedMesh(g, m, species.length);
        inst.castShadow = !j;
        inst.frustumCulled = false;
        scene.add(inst);
        return inst;
      }),
    );
    const tiles = new Map();
    for (const tree of species) {
      const key = Math.floor(tree.x / 128) * 128 + Math.floor(tree.z / 128);
      if (!tiles.has(key)) tiles.set(key, []);
      tiles.get(key).push(tree);
    }
    forest.push({ tiles, layers });
  }
  r.people.forEach((o, i) => {
    const actor = walker(i);
    scene.add(actor.root);
    moving.push({ o, ...actor });
  });
  let effects;
  return {
    scene,
    dome,
    dispose() {
      poolMap.dispose();
    },
    update(cam, r, dt, model) {
      if (!r.course) wildlife(cam, dt, r);
      if (!r.course) {
        effects ??= wreckEffects(model, scene);
        effects(r);
      }
      sun.position.set(r.X + 56, 69, r.Z - 39);
      sun.target.position.set(r.X, 0, r.Z);
      const range = settings.Quality < 2 ? 147 : 280;
      const shrubs = scene.userData.ferns;
      if (shrubs) shrubs.count = 0;
      for (const { tiles, layers } of forest) {
        for (const list of layers) for (const m of list) m.count = 0;
        for (
          let x = Math.floor((r.X - range) / 128);
          x <= Math.floor((r.X + range) / 128);
          x++
        )
          for (
            let z = Math.floor((r.Z - range) / 128);
            z <= Math.floor((r.Z + range) / 128);
            z++
          )
            for (const o of tiles.get(x * 128 + z) || []) {
              const distance = Math.hypot(r.X - o.x, r.Z - o.z);
              if (distance > range) continue;
              if (shrubs && distance < 61 && shrubs.count < 380) {
                dummy.rotation.set(0, o.angle, 0);
                dummy.position.set(o.x + 1, 0, o.z - 1);
                dummy.scale.setScalar(0.32 + o.angle * 0.09);
                dummy.updateMatrix();
                shrubs.setMatrixAt(shrubs.count++, dummy.matrix);
              }
              const drop = o.fell
                ? Math.min(Math.PI / 2, (r.clock - o.fell) ** 2 * 1.63)
                : 0;
              dummy.rotation.set(drop, o.angle, 0, "YXZ");
              dummy.position.set(o.x, 0, o.z);
              dummy.scale.setScalar(
                o.h *
                  (1 - T.MathUtils.smoothstep(distance, range * 0.68, range)),
              );
              dummy.updateMatrix();
              for (const m of layers[
                distance < (settings.Quality < 2 ? 18 : 44) ? 0 : 1
              ])
                m.setMatrixAt(m.count++, dummy.matrix);
            }
        for (const list of layers)
          for (const m of list)
            if (m.count) {
              m.instanceMatrix.clearUpdateRanges();
              m.instanceMatrix.addUpdateRange(0, m.count * 16);
              m.instanceMatrix.needsUpdate = true;
            }
      }
      if (heroTrees.length) {
        heroTrees.forEach((tree, i) => {
          const drop = tree.fell
            ? Math.min(Math.PI / 2, (r.clock - tree.fell) ** 2 * 1.63)
            : 0;
          dummy.rotation.set(drop, tree.angle, 0, "YXZ");
          dummy.position.set(tree.x, 0, tree.z);
          dummy.updateMatrix();
          for (const mesh of heroTreeInstances)
            mesh.setMatrixAt(i, dummy.matrix);
        });
        for (const mesh of heroTreeInstances)
          mesh.instanceMatrix.needsUpdate = true;
      }
      if (shrubs) shrubs.instanceMatrix.needsUpdate = true;
      for (const { o, root, parts, glow } of moving) {
        root.visible = Math.hypot(o.x - r.X, o.z - r.Z) < 110;
        if (glow) glow.visible = root.visible && !o.fell;
        if (!root.visible) continue;
        let t = o.fell ? r.clock - o.fell : 0;
        root.rotation.set(
          Math.min(1.55, t * 3.6, parts ? (7 - t) * 2 : 2),
          o.fell ? o.angle : o.dir === -1 ? Math.PI : 0,
          0,
          "YXZ",
        );
        if (parts) {
          root.position.set(
            o.x,
            t ? 0.19 : Math.abs(Math.sin(o.phase)) * 0.04,
            o.z,
          );
          parts.forEach(
            (part, j) =>
              (part.rotation.x = t
                ? 0.19
                : Math.sin(o.phase) * [0.48, -0.46, -0.48, 0.46][j]),
          );
        }
      }
      return weather ? weather(cam, r.course, dt) : true;
    },
  };
}
