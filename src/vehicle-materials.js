import * as T from "three";

// Thin clearcoat over a coloured dielectric base. The darker metallic
// finishes retain broad highlights without turning their bodywork into chrome.
export function finishCoat(material, original, style, detail, apex = false) {
  const matte = style.paint === 14;
  material.side = T.DoubleSide;
  material.metalness = matte ? 0.12 : 0.56;
  material.roughness = matte ? 0.6 : apex ? 0.185 : 0.165;
  material.envMapIntensity = matte ? 0.64 : apex ? 1.12 : 1.18;
  if (!material.isMeshPhysicalMaterial) return;
  material.ior = 1.47;
  material.specularIntensity = matte ? 0.36 : apex ? 0.77 : 0.84;
  material.clearcoat = matte ? 0.12 : apex ? 0.9 : 1;
  material.clearcoatRoughness = matte ? 0.37 : apex ? 0.095 : 0.075;
  if (matte || !original) return;
  // Sparse, anti-aliased metallic flakes. Changes roughness, not paint colour;
  // uses no extra textures and fades away at distance.
  material.customProgramCacheKey = () => "fleet-coat-micrograin-4";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 vxCoatPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vxCoatPos=position;",
      );
    shader.fragmentShader =
      "varying vec3 vxCoatPos;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        // Ground occlusion fades towards the belt line. The pigment darkens
        // independently of the clearcoat and environment reflections.
        float heightFactor = smoothstep(.09,.93,vxCoatPos.y);
        float grazing = pow(max(0.,1.-abs(dot(normalize(vNormal),normalize(vViewPosition)))),2.);
        diffuseColor.rgb *= mix(.53,1.0,heightFactor) * (1.-.16*grazing);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
      vec3 vxGrain = vxCoatPos * 182.0;
      vec3 vxCell = floor(vxGrain);
      float vxDot = fract(sin(dot(vxCell,vec3(13.77,53.37,91.31))) * 43892.51);
      float vxStable = 1.0 - smoothstep(0.45, 1.45, length(fwidth(vxGrain)));
      float vxOrange = sin(vxCoatPos.x*310.0+sin(vxCoatPos.z*173.0))*sin(vxCoatPos.y*290.0+vxCoatPos.z*201.0);
      roughnessFactor = clamp(roughnessFactor + ((vxDot - .50) * .12 + vxOrange*.025) * vxStable,.10,.9);`,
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
    m.metalness = 0.28;
    m.color.setHex(0x17232e);
    m.customProgramCacheKey = () => "vxGlassGradient";
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float vxGlassY;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n vxGlassY=position.y;",
        );
      shader.fragmentShader =
        "varying float vxGlassY;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        diffuseColor.rgb *= .36 + 1.21*smoothstep(.55,1.45,vxGlassY);
      `,
        );
    };
    m.roughness = /smoked|tint/.test(n) ? 0.165 : 0.102;
    m.envMapIntensity = 1.32;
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
    m.roughness = /matte|powder/.test(n) ? 0.455 : 0.24;
    if (n.includes("smoked_titanium")) {
      m.color.setHex(0x343d4b);
      m.metalness = 0.86;
      m.roughness = 0.29;
    }
    m.envMapIntensity = /mirror/.test(n) ? 1.18 : 0.88;
  } else if (/carbon|trim|shutline|graphite|wheelwell|intake|vent_/.test(n)) {
    m.metalness = Math.min(m.metalness, 0.22);
    m.roughness = /intake|vent_|wheelwell/.test(n) ? 0.76 : 0.48;
    m.envMapIntensity = 0.54;
    if (n.includes("carbon")) {
      // Alternate the tow direction and fade out subpixel fibres before they shimmer.
      m.customProgramCacheKey = () => "vx-twill";
      m.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec2 tow;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
        tow=vec2(position.z+position.x,position.z-position.x+position.y*1.4)*66.;`,
          );
        shader.fragmentShader =
          "varying vec2 tow;\n" +
          shader.fragmentShader.replace(
            "#include <roughnessmap_fragment>",
            `#include <roughnessmap_fragment>
        vec2 pixel=fwidth(tow);
        float fade=1.-smoothstep(.32,1.3,max(pixel.x,pixel.y));
        float warp=mod(floor(tow.x)+floor(tow.y),4.)<2.?tow.x:tow.y;
        float fibre=cos(6.283185*warp)*fade;
        roughnessFactor+=.14*fibre;
        diffuseColor.rgb*=1.+.30*fibre;`,
          );
      };
    }
  } else if (/lens/.test(n)) {
    m.roughness = 0.13;
    m.envMapIntensity = 1.18;
  }
  return m;
}

// Curated, quiet photo studio: a neutral floor and a few softbox bands give
// the eye a scale reference without putting cyan haze over the bodywork.
export function vehicleStudio(hdr) {
  const scene = new T.Scene();
  scene.background = new T.Color(0x141b22);
  scene.fog = new T.FogExp2(0x141b22, 0.035);
  if (hdr?.image?.data && hdr.type === T.HalfFloatType) {
    // Two long horizontal light banks and a row of roof diffusers in the
    // garage reflection. Leave the shared HDR pixels untouched for races.
    const { width, height, data } = hdr.image,
      pixels = data.slice();
    const half = T.DataUtils.toHalfFloat;
    const white = [half(6), half(6.5), half(7)];
    const warm = [half(3.8), half(3.5), half(3)];
    for (let y = 0; y < height; y++) {
      const v = y / height;
      if (v < 0.51 || v > 0.91) continue;
      for (let x = 0; x < width; x++) {
        const u = x / width;
        const panel = (u * 6) % 1;
        const offset = v + 0.042 * Math.cos(u * Math.PI * 4);
        const bank = offset > 0.572 && offset < 0.594 && panel < 0.88;
        const roof = v > 0.698 && v < 0.855 && panel > 0.17 && panel < 0.275;
        const line = offset > 0.612 && offset < 0.618 && panel < 0.88;
        if (bank || roof || line)
          pixels.set(bank || line ? white : warm, 4 * (y * width + x));
      }
    }
    const map = new T.DataTexture(
      pixels,
      width,
      height,
      T.RGBAFormat,
      T.HalfFloatType,
    );
    map.flipY = hdr.flipY;
    map.mapping = T.EquirectangularReflectionMapping;
    map.needsUpdate = true;
    scene.environment = map;
  } else if (hdr) scene.environment = hdr;
  scene.environmentIntensity = 0.84;
  scene.environmentRotation.y = -0.32;
  scene.add(new T.HemisphereLight(0xe8f0ff, 0x47495a, 0.61));
  const lights = [
    [0xfff5e9, 1.34, 4, 8, 6],
    [0xd4e4ff, 1.58, -4, 4, -4],
    [0xe2edff, 0.5, 1, 2.8, -7],
  ];
  for (const [color, power, x, y, z] of lights) {
    const o = new T.DirectionalLight(color, power);
    o.position.set(x, y, z);
    scene.add(o);
  }
  // One repeated wall texture, including the light falloff and fluted metal panels.
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 512;
  const ink = sheet.getContext("2d");
  const fade = ink.createLinearGradient(0, 0, 0, 512);
  for (const [y, c] of [
    [0, "#101826"],
    [0.47, "#203445"],
    [0.88, "#0c1827"],
    [1, "#255265"],
  ])
    fade.addColorStop(y, c);
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 512, 512);
  const glow = ink.createRadialGradient(256, 160, 10, 256, 160, 285);
  glow.addColorStop(0, "#bbecff76");
  glow.addColorStop(1, "#468cad00");
  ink.fillStyle = glow;
  ink.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 16) {
    ink.fillStyle = "#01061165";
    ink.fillRect(x, 0, 4, 512);
    ink.fillStyle = "#bccfe822";
    ink.fillRect(x + 4, 0, 1, 512);
  }
  ink.fillStyle = "#050914";
  ink.fillRect(0, 0, 12, 512);
  ink.fillStyle = "#baf4ff";
  ink.fillRect(78, 160, 356, 6);
  ink.fillStyle = "#43c7ef";
  ink.fillRect(18, 485, 476, 3);
  const map = new T.CanvasTexture(sheet);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  map.repeat.x = 16;
  const wall = new T.Mesh(
    new T.CylinderGeometry(12, 12, 6.2, 128, 1, true),
    new T.MeshBasicMaterial({ map, side: T.BackSide }),
  );
  wall.position.y = 3.1;
  scene.add(wall);
  const floor = new T.Mesh(
    new T.PlaneGeometry(80, 80),
    new T.MeshStandardMaterial({
      color: 0x101923,
      roughness: 0.82,
      metalness: 0.09,
      envMapIntensity: 0.22,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const disc = new T.Mesh(
    new T.CircleGeometry(3.78, 160),
    new T.MeshStandardMaterial({
      color: 0x333e4b,
      roughness: 0.59,
      metalness: 0.23,
      envMapIntensity: 0.43,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.003;
  scene.add(disc);
  for (const [radius, width, col] of [
    [3.77, 0.015, 0xb8cedc],
    [3.82, 0.021, 0x42ceef],
    [3.94, 0.009, 0x637882],
    [5.7, 0.018, 0x637882],
  ]) {
    const line = new T.Mesh(
      new T.RingGeometry(radius, radius + width, 160),
      new T.MeshBasicMaterial({ color: col }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.008;
    scene.add(line);
  }
  const ticks = new T.InstancedMesh(
    new T.PlaneGeometry(0.018, 1),
    new T.MeshBasicMaterial({ color: 0x7e95a5 }),
    120,
  );
  const mark = new T.Object3D();
  for (let i = 0; i < 120; i++) {
    const a = (i * Math.PI) / 60;
    mark.rotation.set(-Math.PI / 2, a, 0, "YXZ");
    mark.scale.y = i % 5 ? 0.044 : 0.14;
    mark.position.set(Math.sin(a) * 3.65, 0.007, Math.cos(a) * 3.65);
    mark.updateMatrix();
    ticks.setMatrixAt(i, mark.matrix);
  }
  scene.add(ticks);
  return scene;
}

const roadProbes = new Map();
// Stable, low-cost roughness-filtered sky/ground probes. These are local
// artwork, not scene ray tracing or reflections of individual nearby objects.
export function roadVehicleProbe(track, options, forest) {
  const phase = options.Time || [5, 4, 3, 3, 5, 2, 1, 3][track];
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
  const trees = forest?.image && [2, 6, 7].includes(track) && key !== "night";
  const cacheKey = trees ? key + "-forest" : key;
  if (roadProbes.has(cacheKey)) return roadProbes.get(cacheKey);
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
  if (trees) {
    const img = forest.image;
    for (let i = 0; i < 45; i++) {
      const h = 9 + 12 * (1 + Math.sin(3.41 * i));
      ctx.drawImage(
        img,
        ((i % 4) * img.width) / 4,
        0,
        img.width / 4,
        img.height,
        i * 6 - 4,
        70 - h,
        h * 0.47,
        h,
      );
    }
  }
  const photo = new T.CanvasTexture(c);
  photo.colorSpace = T.SRGBColorSpace;
  photo.mapping = T.EquirectangularReflectionMapping;
  photo.userData.shared = true;
  roadProbes.set(cacheKey, photo);
  return photo;
}
