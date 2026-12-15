import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { art } from "./assets.js";

const noise = new ImprovedNoise();
const { clamp, lerp, smoothstep } = T.MathUtils;

// Road-safe foothill field. The authored road and shoulders retain full control
// inside their corridor; the surrounding mesh rises into real, lit ridgelines.
export function mountainField(track) {
  const points = Array.from({ length: Math.ceil(track.len / 6) }, (_, i) =>
    track.at(i * 6),
  );
  const cx =
    (Math.min(...points.map((p) => p.x)) +
      Math.max(...points.map((p) => p.x))) /
    2;
  const cz =
    (Math.min(...points.map((p) => p.z)) +
      Math.max(...points.map((p) => p.z))) /
    2;
  const cold = track.id === 6;
  const radius = cold ? 690 : 635;
  const seed = cold ? 7.1 : 2.4;

  // Work with continuous road segments, rather than independent sample points.
  // A spatial index keeps terrain generation bounded without creating any
  // height discontinuity: a segment can only matter inside its influence radius.
  const influence = 280;
  const size = 56;
  const bins = new Map();
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const inv = 1 / Math.max(0.0001, dx * dx + dz * dz);
    const segment = { x: a.x, y: a.y, z: a.z, dx, dy: b.y - a.y, dz, inv };
    for (
      let bx = Math.floor((Math.min(a.x, b.x) - influence) / size);
      bx <= Math.floor((Math.max(a.x, b.x) + influence) / size);
      bx++
    )
      for (
        let bz = Math.floor((Math.min(a.z, b.z) - influence) / size);
        bz <= Math.floor((Math.max(a.z, b.z) + influence) / size);
        bz++
      ) {
        const key = bx * 4096 + bz;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(segment);
      }
  }
  let maxLinks = 0;
  for (const list of bins.values()) maxLinks = Math.max(maxLinks, list.length);
  const levels = new Float32Array(maxLinks),
    distances = new Float32Array(maxLinks);

  const height = (x, z) => {
    const dx = x - cx,
      dz = z - cz;
    const ridgeX = cold ? 0.78 : 0.56,
      ridgeZ = cold ? -0.56 : -0.82;
    const across = (dx * ridgeX + dz * ridgeZ) / 115;
    const along = (-dx * ridgeZ + dz * ridgeX) / 167;
    const face =
      0.48 +
      0.52 * Math.cos(across + noise.noise(dx / 205, dz / 242, seed) * 2.1);
    const fold = 1 - Math.abs(noise.noise(dx / 138, dz / 138, seed));
    const broken =
      noise.noise(dx / 51, dz / 47, seed + 2.75) * 18 +
      noise.noise(dx / 19, dz / 20, seed + 4.2) * 6 +
      noise.noise(dx / 9.7, dz / 8.1, seed + 1.3) * 2;
    const crest = Math.pow(Math.max(0, face), 1.33) * (cold ? 98 : 81);
    const cuts = 0.69 + 0.31 * Math.cos(along + seed);
    const border = Math.max(Math.abs(dx), Math.abs(dz));
    const taper = 1 - smoothstep(border, radius * 0.78, radius * 0.995);
    const massif =
      -19 + taper * ((crest + fold ** 3 * (cold ? 70 : 54)) * cuts + broken);

    const key = Math.floor(x / size) * 4096 + Math.floor(z / size);
    const candidates = bins.get(key);
    if (!candidates) return massif;
    let nearest = Infinity,
      cut = Infinity,
      used = 0;
    for (const s of candidates) {
      const px = x - s.x,
        pz = z - s.z;
      const u = clamp((px * s.dx + pz * s.dz) * s.inv, 0, 1);
      const d2 = (px - u * s.dx) ** 2 + (pz - u * s.dz) ** 2;
      if (d2 > influence * influence) continue;
      const d = Math.sqrt(d2),
        y = s.y + u * s.dy;
      nearest = Math.min(nearest, d);
      levels[used] = y;
      distances[used++] = d;
      // Separate lower envelope protects every road strand, even where
      // another loop at a different elevation falls inside the same valley.
      cut = Math.min(
        cut,
        y - 10.8 + 0.12 * d + 0.0034 * Math.max(0, d - 20) ** 2,
      );
    }

    const end = cold ? 218 : 186;
    if (nearest >= end) return Math.min(massif, cut);
    // Blend plausible adjacent elevations across switchbacks and saddles.
    // The wide foothill blend avoids the old Voronoi walls, without lowering
    // or modifying the authored drivable road itself.
    const width = lerp(11, 61, smoothstep(nearest, 9, 95));
    let ySum = 0,
      wSum = 0;
    for (let i = 0; i < used; i++) {
      const w = 1 - smoothstep(distances[i] - nearest, 0, width);
      ySum += w * w * levels[i];
      wSum += w * w;
    }
    const valley =
      ySum / Math.max(0.0001, wSum) -
      lerp(12.1, 8.3, smoothstep(nearest, 13, 44));
    return Math.min(cut, lerp(valley, massif, smoothstep(nearest, 34, end)));
  };
  return { height, cx, cz, radius, cold, seed };
}

export function mountainMesh(scene, track, quality, cellsOverride = null) {
  const f = mountainField(track);
  // Preserve the corridor's sampling density even on Very Low; saves more
  // geometry by not drawing the overlapping distant annulus (see nature.js).
  const cells = cellsOverride ?? ([78, 88, 102, 116, 132][quality] || 102);
  const geo = new T.PlaneGeometry(f.radius * 2, f.radius * 2, cells, cells);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + f.cx,
      z = p.getZ(i) + f.cz;
    p.setXYZ(i, x, f.height(x, z), z);
    uv.setXY(i, x / 21, z / 21);
  }
  // Cap remaining silhouette spikes at coarse LODs. The two directional
  // sweeps form a lower envelope: no road-safe point is ever raised.
  const row = cells + 1;
  const rise = ((f.radius * 2) / cells) * 1.58;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i);
    if (i % row) y = Math.min(y, p.getY(i - 1) + rise);
    if (i >= row) y = Math.min(y, p.getY(i - row) + rise);
    p.setY(i, y);
  }
  for (let i = p.count - 1; i >= 0; i--) {
    let y = p.getY(i);
    if ((i + 1) % row) y = Math.min(y, p.getY(i + 1) + rise);
    if (i + row < p.count) y = Math.min(y, p.getY(i + row) + rise);
    p.setY(i, y);
  }
  geo.computeVertexNormals();
  const col = [],
    norm = geo.attributes.normal;
  const moss = new T.Color(f.cold ? 0x4b5748 : 0x56664a);
  const deep = new T.Color(f.cold ? 0x333f3c : 0x3f4d36);
  const stone = new T.Color(f.cold ? 0x6d736f : 0x74766b);
  const frost = new T.Color(0xa0aba9);
  const c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const decomp = noise.noise(x / 38, z / 44, 11.1);
    const steep = 1 - norm.getY(i),
      band = 0.5 + 0.5 * Math.sin(y * 0.32 + x * 0.019 + z * 0.011);
    const rocky = smoothstep(
      steep + (band - 0.5) * 0.12 + decomp * 0.21,
      0.11,
      0.49,
    );
    const snow =
      smoothstep(y + decomp * 24, f.cold ? 88 : 106, f.cold ? 128 : 153) *
      (1 - smoothstep(steep, 0.23, 0.57));
    c.copy(deep)
      .lerp(moss, smoothstep(decomp, -0.42, 0.49))
      .lerp(stone, rocky)
      .lerp(frost, snow * 0.62);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    map: art.rock_face_03Diffuse || null,
  });
  mat.customProgramCacheKey = () => "vx3-mountains";
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #ifdef USE_MAP
        vec3 grit = texture2D(map,vMapUv).rgb;
        diffuseColor.rgb *= .75 + grit*.87;
      #endif
    `,
    );
  };
  const terrain = new T.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.name =
    track.id === 6 ? "Himalayan granite slopes" : "Alpine foothills";
  scene.add(terrain);
}

// The GLB supplies the actual ridge shape and low-frequency artist palette.
// This world-space material adds geological detail without another mesh or
// texture download. Low uses one existing texture tap; High uses three.
function mountainSurface(material, cold, quality) {
  const rock = art.vx_granite || art.rock_face_03Diffuse;
  if (!rock) return;
  const grass = art.sparse_grassDiffuse || rock;
  const detailed = quality >= 2;
  material.customProgramCacheKey = () =>
    "vx-mountain-surface-3:" + Number(cold) + ":" + Number(detailed);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.vxMountainRock = { value: rock };
    shader.uniforms.vxMountainGrass = { value: grass };
    shader.vertexShader =
      "varying vec3 vxTerrainP, vxTerrainN;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
        #include <begin_vertex>
        vxTerrainP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vxTerrainN = normalize(mat3(modelMatrix) * objectNormal);
      `,
      );
    shader.fragmentShader =
      "uniform sampler2D vxMountainRock, vxMountainGrass;\nvarying vec3 vxTerrainP, vxTerrainN;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
        #include <color_fragment>
        vec3 vxP = vxTerrainP;
        vec3 vxN = normalize(vxTerrainN);
        vec2 vxAxis = ${cold ? "vec2(.66, .75)" : "vec2(.83, -.56)"};
        vec2 vxAcross = vec2(-vxAxis.y, vxAxis.x);
        vec2 vxSlope = vec2(dot(vxP.xz, vxAxis), dot(vxP.xz, vxAcross));
        float vxSteep = 1.0 - clamp(vxN.y, 0.0, 1.0);
        float vxFar = smoothstep(30.0, 230.0, length(cameraPosition - vxP));
        float vxFold = .52 * sin(vxSlope.x * .037 + .82 * sin(vxSlope.y * .019))
                     + .30 * sin(vxSlope.y * .064 - vxSlope.x * .029)
                     + .18 * sin(vxP.x * .131 + vxP.z * .083 + vxP.y * .053);
        // Transverse scree fans open exposed patches even on shallow slopes.
        float vxFan = .54*sin(vxSlope.x*.086 + .7*sin(vxSlope.y*.044))
                    + .46*sin(vxSlope.x*.038-vxSlope.y*.032 + vxP.y*.14);
        float vxFoliage = 1.0-smoothstep(.11,.41,vxSteep+.16*vxFold+.18*vxFan);
        float vxSnow = smoothstep(${cold ? "112.0, 156.0" : "132.0, 171.0"},
          vxP.y + vxFold * 23.0 - vxSteep * 48.0);
        float vxDrain = sin(vxP.y*.29 + vxSlope.y*.075 + 1.42*sin(vxSlope.x*.074));
        float vxLayer = smoothstep(-.74, .91, vxDrain + vxFold*.42);
        vec2 vxRockUV = vxSlope*vec2(.057,.043)+vec2(vxP.y*.015,-vxP.y*.045);
        vec3 vxRock1 = texture2D(vxMountainRock, vxRockUV).rgb;
        float vxGrit = dot(vxRock1, vec3(.33,.45,.22));
        float vxGreenGrain = vxGrit;
        ${
          detailed
            ? `
        vec2 vxFine = vxSlope*vec2(.213,.188)+vec2(vxP.y*.052,-vxP.y*.076);
        vec3 vxRock2 = texture2D(vxMountainRock, vxFine).rgb;
        vec3 vxGrass = texture2D(vxMountainGrass, vxSlope * .125).rgb;
        vxGrit = mix(vxGrit, dot(vxRock2,vec3(.33,.45,.22)), .58);
        vxGreenGrain = dot(vxGrass,vec3(.32,.54,.14));
        `
            : ""
        }
        float vxRockNoise = mix(.42 + vxGrit * 2.66, 1.0, vxFar*.81);
        float vxGrassNoise = mix(.57 + vxGreenGrain * 2.28, 1.0, vxFar*.84);
        vec3 vxScree = ${cold ? "vec3(.089,.094,.107)" : "vec3(.107,.093,.076)"};
        vec3 vxStrata = ${cold ? "vec3(.186,.179,.175)" : "vec3(.198,.174,.131)"};
        vec3 vxMeadow = ${cold ? "vec3(.079,.108,.069)" : "vec3(.103,.144,.074)"};
        vec3 vxSoil = ${cold ? "vec3(.071,.069,.055)" : "vec3(.089,.074,.044)"};
        vec3 vxMinerals = mix(vxScree, vxStrata, clamp(vxLayer*.78 + vxFold*.26 + .08,0.0,1.0));
        vec3 vxGreen = mix(vxSoil, vxMeadow, smoothstep(-.49,.62,vxFold*.7+vxFan*.83));
        // Granite follows eroded seams rather than painting the whole hillside gray.
        vec3 vxGround = mix(vxMinerals*vxRockNoise, vxGreen*vxGrassNoise, vxFoliage*.92);
        vxGround *= .77+.26*smoothstep(-.58,.62,vxFan+.48*vxFold);
        // Medium-scale exposed slate plates and wandering shadow gullies. 
        // Values are fixed in world metres, not attached to the camera.
        float vxMeander = sin(vxSlope.y*.223 + .9*sin(vxSlope.x*.098));
        float vxPlate = sin(vxSlope.x*.242 + .96*vxMeander + vxP.y*.086);
        float vxPocket = sin(vxSlope.y*.389 + vxP.y*.117 + .78*vxPlate)
                       * sin(vxSlope.x*.202-vxSlope.y*.161+vxP.y*.076);
        float vxLedgePhase = vxP.y*.58+vxSlope.x*.115+vxSlope.y*.21+
                             .91*vxPlate+.55*vxPocket;
        float vxLedge = sin(vxLedgePhase);
        float vxRockCap = smoothstep(.04,.56,.72*vxPlate+.29*vxPocket+.42*vxFold);
        float vxOpenRock = smoothstep(.13,.74, vxRockCap*(.64 + .36*smoothstep(.0,.32,vxSteep))
                         + .26*vxLayer-.12*vxFoliage);
        float vxCrack = (1.0-smoothstep(.05,.24,abs(vxLedge+.11*vxPocket)))
                        * smoothstep(.20,.63,vxRockCap+.22*vxPocket);
        float vxLip = smoothstep(.28,.78,vxLedge)*vxRockCap;
        vec3 vxShelfColor = ${cold ? "vec3(.208,.208,.211)" : "vec3(.247,.214,.167)"};
        vec3 vxDampSoil = ${cold ? "vec3(.091,.078,.065)" : "vec3(.095,.068,.045)"};
        float vxStoneLift = (.64 + .44*vxLayer + .18*vxLip) * (.74 + vxGrit*.78);
        vec3 vxShelf = mix(vxMinerals, vxShelfColor, .72) * vxStoneLift;
        vec3 vxDampPocket = vxDampSoil * (.81 + vxGreenGrain*.94);
        float vxPocketMask = smoothstep(.20,.67,vxPocket-.28*vxPlate) *
                             (1.0-smoothstep(.32,.57,vxSteep))* .67;
        vxGround = mix(vxGround,vxDampPocket,vxPocketMask);
        vxGround = mix(vxGround,vxShelf,vxOpenRock*.79);
        vxGround *= 1.0 - vxCrack * (.35 + .18*vxSteep) * (1.0-vxFar*.62);
        float vxRelief = mix(vxGrit, vxGreenGrain, vxFoliage*.70)
                         + (vxLip*.21 - vxCrack*.30)*vxOpenRock;
        float vxBump = (vxRelief-.3) * (1.0-vxFar) * (.52 - .17*vxFoliage);
        // Swept, broken snow edges. Preserve exposed rock seams beneath snow,
        // and avoid the old solid white slabs on coarse terrain.
        vxSnow *= (1.0-smoothstep(.16,.50,vxSteep + vxFold*.11));
        vxSnow *= (.29 + .66*smoothstep(.02,.38,vxGrit + vxFold*.18 - vxFan*.06 +
                                          .17*vxPocket-.08*vxLip))
                  * (1.0 - vxCrack*.71);
        vec3 vxFrost = mix(vec3(.34,.42,.48), vec3(.59,.64,.65), vxLayer*.72);
        vxGround = mix(vxGround, vxFrost, vxSnow);
        diffuseColor.rgb = mix(diffuseColor.rgb*.67, vxGround, .92);
        // Geometry remains under existing scene fog: fade high-frequency
        // contrast before the photographed backdrop begins, not after.
        float vxAir = smoothstep(185.0, 390.0, length(cameraPosition-vxP));
        diffuseColor.rgb = mix(diffuseColor.rgb,
          diffuseColor.rgb * vec3(.89,.96,1.07) + vec3(.011,.013,.017), vxAir*.66);
      `,
        )
        .replace(
          "#include <normal_fragment_begin>",
          detailed
            ? `
        #include <normal_fragment_begin>
        // Re-use the color samples as sub-vertex relief for grazing light.
        // No extra texture sampling. Low skips this view-space calculation.
        vec3 vxDX = dFdx(-vViewPosition), vxDY = dFdy(-vViewPosition);
        vec3 vxR1 = cross(vxDY, normal), vxR2 = cross(normal, vxDX);
        float vxDet = dot(vxDX,vxR1);
        float vxHx = dFdx(vxBump), vxHy = dFdy(vxBump);
        if (abs(vxDet) > 1e-8) {
          normal = normalize(abs(vxDet)*normal-sign(vxDet)*
                     (vxHx*vxR1 + vxHy*vxR2));
        }
      `
            : "#include <normal_fragment_begin>",
        );
  };
}

export function mountainBlenderMesh(scene, track, quality = 3) {
  const name = track.id === 6 ? "himalaya" : "alpine";
  const key = "vx_mountain_" + name;
  const model =
    quality <= 1
      ? art[key + "_low"] || art[key]
      : art[key] || art[key + "_low"];
  let baked;
  model?.traverse((node) => {
    if (
      node.isMesh &&
      node.geometry?.getAttribute("normal") &&
      node.geometry?.getAttribute("color")
    )
      baked = node;
  });
  if (!baked) return false;
  const geometry = baked.geometry.clone().applyMatrix4(baked.matrixWorld);
  const material = baked.material.clone();
  material.roughness = 0.98;
  material.envMapIntensity = 0.21;
  mountainSurface(material, track.id === 6, quality);
  const terrain = new T.Mesh(geometry, material);
  terrain.name = "Blender " + name + " mountain";
  terrain.receiveShadow = true;
  scene.add(terrain);
  return true;
}
