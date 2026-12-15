"""Audit the indexed UVs of each real Blender foliage primitive."""
from pathlib import Path
import json
import struct
import sys

body = Path(sys.argv[1] if len(sys.argv) > 1 else "public/art/vx_forest_detail.glb").read_bytes()
assert body[:4] == b"glTF"
size, = struct.unpack_from("<I", body, 12)
gltf = json.loads(body[20:20 + size])
assert "Blender" in gltf["asset"]["generator"]
assert len(gltf["images"]) == 2 and all("bufferView" in img for img in gltf["images"])
assert len(gltf["meshes"]) == 8
start = size + 28
types = {5126: "f", 5123: "H", 5125: "I", 5121: "B"}

def accessor(index, components):
    a = gltf["accessors"][index]
    v = gltf["bufferViews"][a["bufferView"]]
    t = types[a["componentType"]]
    row = struct.Struct("<" + t * components)
    offset = start + v.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = v.get("byteStride", row.size)
    return [row.unpack_from(body, offset + i * stride) for i in range(a["count"])]

for i, mesh in enumerate(gltf["meshes"]):
    assert len(mesh["primitives"]) == 2
    plant = next(x for x in mesh["primitives"]
                 if gltf["materials"][x["material"]].get("alphaMode") == "MASK")
    tint = gltf["materials"][plant["material"]]
    assert 0.30 <= tint["alphaCutoff"] <= 0.5
    assert "baseColorTexture" in tint["pbrMetallicRoughness"]
    indices = accessor(plant["indices"], 1)
    coords = accessor(plant["attributes"]["TEXCOORD_0"], 2)
    uv = [coords[j] for j, in indices]
    min_u, max_u = i % 4 / 4, i % 4 / 4 + .25
    min_v = .5 * (1 - i // 4)
    assert all(min_u < u < max_u and min_v < v < min_v + .5 for u, v in uv), (i, uv[:12])
    tris = sum(gltf["accessors"][m["indices"]]["count"] // 3 for m in mesh["primitives"])
    assert tris < 3000, (i, tris)
    print(f"Tree_{i}: own atlas cell (no species bleed), {tris} triangles")
