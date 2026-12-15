"""Ship compact glTF WebP textures while preserving Blender meshes and alpha."""
from io import BytesIO
import json
from pathlib import Path
import struct
import sys
from PIL import Image

src, dst = [Path(x) for x in sys.argv[1:]]
raw = src.read_bytes()
part_len, gltf_type = struct.unpack_from("<II", raw, 12)
g = json.loads(raw[20:20 + part_len])
payload = raw[28 + part_len:]
assert len(g["buffers"]) == 1
images = {}
for im in g["images"]:
    if im["mimeType"] != "image/png":
        continue
    images[im["bufferView"]] = im
new_data = bytearray()
for idx, bv in enumerate(g["bufferViews"]):
    assert bv["buffer"] == 0
    offset = bv.get("byteOffset", 0)
    data = payload[offset:offset + bv["byteLength"]]
    if idx in images:
        orig = Image.open(BytesIO(data)).convert("RGBA")
        out = BytesIO()
        orig.save(out, "WEBP", quality=91, method=6, alpha_quality=100, exact=True)
        data = out.getvalue()
        check = Image.open(BytesIO(data)).convert("RGBA")
        assert check.size == orig.size
        assert abs(sum(check.getchannel("A").tobytes()) - sum(orig.getchannel("A").tobytes())) < 1
        assert check.getchannel("A").tobytes() == orig.getchannel("A").tobytes()
        images[idx]["mimeType"] = "image/webp"
    bv["byteOffset"] = len(new_data)
    bv["byteLength"] = len(data)
    new_data += data
    new_data += b"\0" * (-len(new_data) % 4)
for tex in g["textures"]:
    source = tex.get("source")
    if source is not None and g["images"][source]["mimeType"] == "image/webp":
        tex.setdefault("extensions", {})["EXT_texture_webp"] = {"source": tex.pop("source")}
for key in ("extensionsUsed", "extensionsRequired"):
    if "EXT_texture_webp" not in g.setdefault(key, []):
        g[key].append("EXT_texture_webp")
g["buffers"][0]["byteLength"] = len(new_data)
header = json.dumps(g, separators=(",", ":")).encode()
header += b" " * (-len(header) % 4)
part = struct.pack("<II", len(header), gltf_type) + header
part += struct.pack("<II", len(new_data), 0x004E4942) + new_data
dst.write_bytes(struct.pack("<4sII", b"glTF", 2, len(part) + 12) + part)
print(f"{len(raw):,} bytes -> {dst.stat().st_size:,} bytes; all alpha bytes identical")
