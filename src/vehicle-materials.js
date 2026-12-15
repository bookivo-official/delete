import * as T from "three";

// Thin clearcoat over a coloured dielectric base. The darker metallic
// finishes retain broad highlights without turning their bodywork into chrome.
export function finishCoat(material, original, style, detail, apex = false) {
  const matte = style.paint === 14;
  material.side = T.DoubleSide;
  material.metalness = matte ? 0.12 : 0.23;
  material.roughness = matte ? 0.6 : apex ? 0.335 : 0.295;
  material.envMapIntensity = matte ? 0.64 : apex ? 0.83 : 0.95;
  if (!material.isMeshPhysicalMaterial) return;
  material.ior = 1.47;
  material.specularIntensity = matte ? 0.36 : apex ? 0.46 : 0.53;
  material.clearcoat = matte ? 0.12 : apex ? 0.45 : 0.66;
  material.clearcoatRoughness = matte ? 0.37 : apex ? 0.255 : 0.205;
  if (!detail || matte || !original) return;
  // Sparse, anti-aliased metallic flakes. Changes roughness, not paint colour;
  // uses no extra textures and fades away at distance.
  material.customProgramCacheKey = () => "fleet-coat-micrograin-1";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vxCoatPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vxCoatPos=position;",
      );
    shader.fragmentShader =
      "varying vec3 vxCoatPos;\n" +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
      vec3 vxGrain = vxCoatPos * 182.0;
      vec3 vxCell = floor(vxGrain);
      float vxDot = fract(sin(dot(vxCell,vec3(13.77,53.37,91.31))) * 43892.51);
      float vxStable = 1.0 - smoothstep(0.45, 1.45, length(fwidth(vxGrain)));
      roughnessFactor = clamp(roughnessFactor + (vxDot - .50) * .07 * vxStable,.18,.9);`,
      );
  };
}

// Keep authored colour/texture maps. Tune optical response independently
// so windows aren't chrome and matte tires don't catch the body softbox.
export function surfaceFinish(m, n) {
  if (!m?.isMeshStandardMaterial) return m;
  if (/rubber|tire|tyre/.test(n) && !/tire.*letter|sidewall.*text/.test(n)) {
    m.metalness = 0.015;
    m.roughness = /tread/.test(n) ? 0.88 : 0.74;
    m.envMapIntensity = 0.38;
  } else if (/glass|windscreen|window/.test(n)) {
    m.metalness = 0.04;
    m.roughness = /smoked|tint/.test(n) ? 0.235 : 0.165;
    m.envMapIntensity = 1.08;
    if (m.isMeshPhysicalMaterial) {
      m.ior = 1.48;
      m.specularIntensity = 0.87;
      m.clearcoat = 0.38;
      m.clearcoatRoughness = 0.17;
    }
  } else if (/rotor|brake_disc|gunmetal|intake_mesh|wheel.*inset/.test(n)) {
    m.metalness = 0.68;
    m.roughness = 0.49;
    m.envMapIntensity = 0.82;
  } else if (/alloy|^wheelrim|rim_|mirror_silver|exhaust.*ti/.test(n)) {
    m.metalness = Math.max(m.metalness, 0.68);
    m.roughness = /matte|powder/.test(n) ? 0.455 : 0.32;
    m.envMapIntensity = /mirror/.test(n) ? 1.18 : 0.88;
  } else if (/carbon|trim|shutline|graphite|wheelwell|intake|vent_/.test(n)) {
    m.metalness = Math.min(m.metalness, 0.22);
    m.roughness = /intake|vent_|wheelwell/.test(n) ? 0.76 : 0.48;
    m.envMapIntensity = 0.54;
  } else if (/lens/.test(n)) {
    m.roughness = 0.21;
    m.envMapIntensity = 1.03;
  }
  return m;
}

// Curated, quiet photo studio: a neutral floor and a few softbox bands give
// the eye a scale reference without putting cyan haze over the bodywork.
export function vehicleStudio(hdr) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x141b22);
  scene.fog = new T.FogExp2(0x141b22, 0.035);
  if (hdr) scene.environment = hdr;
  scene.environmentIntensity = 0.89;
  scene.environmentRotation.y = -0.32;
  scene.add(new T.HemisphereLight(0xe8f0ff, 0x92929a, 0.86));
  const lights = [
    [0xfff5e9, 1.74, 4, 8, 6],
    [0xd4e4ff, 1.13, -4, 4, -4],
    [0xe2edff, 0.5, 1, 2.8, -7],
  ];
  for (const [color, power, x, y, z] of lights) {
    const o = new T.DirectionalLight(color, power);
    o.position.set(x, y, z);
    scene.add(o);
  }
  const floor = new T.Mesh(
    new T.PlaneGeometry(160, 160),
    new T.MeshStandardMaterial({
      color: 0x343d46,
      roughness: 0.66,
      metalness: 0.16,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const line = new T.MeshBasicMaterial({ color: 0x637783 });
  const floorRing = new T.Mesh(new T.RingGeometry(3.79, 3.805, 128), line);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.009;
  scene.add(floorRing);
  const wallMat = new T.MeshStandardMaterial({
    color: 0x222a34,
    roughness: 0.88,
    side: T.BackSide,
  });
  const wall = new T.Mesh(
    new T.CylinderGeometry(14.35, 14.35, 6.2, 96, 1, true),
    wallMat,
  );
  wall.position.y = 3.1;
  scene.add(wall);
  const softMat = new T.MeshBasicMaterial({ color: 0xc8d2df });
  const grey = new T.MeshBasicMaterial({ color: 0x354451 });
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * i) / 6;
    const g = new T.Group();
    g.rotateY(angle);
    const panel = (w, h, r, y, m) => {
      const part = new T.Mesh(new T.PlaneGeometry(w, h), m);
      part.position.set(0, y, -r);
      g.add(part);
    };
    panel(6.3, 0.022, 13.88, 0.45, grey);
    if (i % 3 === 0) {
      panel(5.7, 0.25, 13.95, 3.52, softMat);
      panel(5.7, 0.02, 13.95, 3.27, grey);
    }
    scene.add(g);
  }
  return scene;
}

const roadProbes = new Map();
// Stable, low-cost roughness-filtered sky/ground probes. These are local
// artwork, not scene ray tracing or reflections of individual nearby objects.
export function roadVehicleProbe(track, options) {
  const phase = options.Time || [5, 4, 3, 3, 5, 2, 1][track];
  const key =
    phase === 5
      ? track === 0 || track === 4
        ? "city"
        : "night"
      : options.Weather
        ? "cloud"
        : [1, 3, 4].includes(phase)
          ? "warm"
          : "day";
  if (roadProbes.has(key)) return roadProbes.get(key);
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d"),
    stops = {
      city: ["#0c1a30", "#303e5b", "#655c62", "#11171f"],
      night: ["#0d2039", "#304458", "#455066", "#10141c"],
      warm: ["#6b879f", "#e8d1b5", "#ad9a84", "#343032"],
      day: ["#698cb9", "#e5eef6", "#aaafad", "#313d44"],
      cloud: ["#818e9a", "#c6d0d5", "#85898b", "#39444e"],
    }[key];
  const gradient = ctx.createLinearGradient(0, 0, 0, 128);
  for (const [i, y] of [0, 0.43, 0.55, 1].entries())
    gradient.addColorStop(y, stops[i]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < (key === "city" ? 9 : 5); i++) {
    const x = (i * 61 + 37) % 247,
      y = 17 + (i % 3) * (key === "city" ? 13 : 10),
      radius = key === "city" ? 13 + (i % 2) * 6 : 27 + (i % 3) * 3;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(
      0,
      key === "city"
        ? ["#91c6ffb0", "#ffb88e98", "#c0a5e085"][i % 3]
        : key === "night"
          ? "#b7d4ff90"
          : "#ffffffaf",
    );
    g.addColorStop(1, "#00000000");
    ctx.fillStyle = g;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const photo = new T.CanvasTexture(c);
  photo.colorSpace = T.SRGBColorSpace;
  photo.mapping = T.EquirectangularReflectionMapping;
  photo.userData.shared = true;
  roadProbes.set(key, photo);
  return photo;
}
