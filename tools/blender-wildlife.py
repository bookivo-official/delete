import math
import random
from pathlib import Path

import bpy
from mathutils import Vector


OUT = Path(__file__).resolve().parents[1] / "public" / "art"
OUT.mkdir(parents=True, exist_ok=True)


def clear():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for action in bpy.data.actions:
        bpy.data.actions.remove(action)


def material(name, color, roughness=0.82):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    return mat


def empty(name, location=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    if parent:
        obj.parent = parent
    return obj


def parent_keep_world(obj, parent):
    bpy.context.view_layer.update()
    obj.parent = parent
    obj.matrix_parent_inverse = parent.matrix_world.inverted()


def ball(name, location, scale, mat, parent=None, segments=20, rings=12):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=1, location=location
    )
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    if parent:
        parent_keep_world(obj, parent)
    return obj


def bone(name, start, end, radius, mat, parent=None, vertices=10):
    a, b = Vector(start), Vector(end)
    delta = b - a
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices,
        radius1=radius,
        radius2=radius * 0.69,
        depth=delta.length,
        location=(a + b) * 0.5,
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = delta.to_track_quat("Z", "Y")
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    if parent:
        parent_keep_world(obj, parent)
    return obj


def feather(name, root, side, x, y, z, length, width, mat, tilt=0):
    obj = ball(
        name,
        (side * x, y, z),
        (width, length * 0.5, width * 0.48),
        mat,
        root,
        12,
        8,
    )
    obj.rotation_euler[1] = side * tilt
    return obj


def merge_static_parts():
    grouped = {}
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.parent is None:
            continue
        materials = tuple(slot.name for slot in obj.data.materials)
        grouped.setdefault((obj.parent, materials), []).append(obj)
    for (_, materials), objects in grouped.items():
        if len(objects) < 2:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        bpy.ops.object.join()
        bpy.context.object.name = "Parts_" + (materials[0] if materials else "unpainted")


def export(name):
    merge_static_parts()
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = bpy.context.selected_objects[0]
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / name),
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_materials="EXPORT",
        export_animations=True,
        export_apply=True,
        export_attributes=True,
    )
    print("EXPORTED", name, (OUT / name).stat().st_size, "bytes", flush=True)


def make_bird():
    clear()
    random.seed(1904)
    slate = material("Mountain jay | slate", (0.105, 0.16, 0.20))
    blue = material("Mountain jay | blue coverts", (0.22, 0.34, 0.38))
    rust = material("Mountain jay | warm flight feathers", (0.47, 0.24, 0.13))
    cream = material("Mountain jay | breast", (0.66, 0.58, 0.42))
    dark = material("Mountain jay | ink", (0.035, 0.047, 0.048))
    gold = material("Mountain jay | bill and feet", (0.55, 0.36, 0.15))
    ivory = material("Mountain jay | eye glint", (0.93, 0.85, 0.69))
    root = empty("BirdRoot")
    ball("Body", (0, 0, 0.22), (0.17, 0.28, 0.19), slate, root, 28, 18)
    ball("Breast", (0, -0.125, 0.18), (0.143, 0.19, 0.146), cream, root, 24, 16)
    ball("Head", (0, -0.22, 0.39), (0.128, 0.135, 0.125), slate, root, 24, 16)
    ball("Crown", (0, -0.205, 0.466), (0.093, 0.105, 0.047), blue, root, 20, 12)
    bone("Beak", (0, -0.314, 0.375), (0, -0.505, 0.35), 0.045, gold, root, 12)
    for side in (-1, 1):
        ball("Eye_Ring", (side * 0.087, -0.303, 0.414), (0.044, 0.029, 0.047), cream, root, 16, 10)
        ball("Eye", (side * 0.096, -0.326, 0.417), (0.026, 0.018, 0.029), dark, root, 16, 10)
        ball("Eye_Glint", (side * 0.101, -0.342, 0.427), (0.008, 0.007, 0.009), ivory, root, 12, 8)
        ball("Ear_Cover", (side * 0.121, -0.19, 0.35), (0.026, 0.052, 0.043), rust, root, 14, 8)
        pivot = empty("Wing_L" if side < 0 else "Wing_R", (side * 0.125, 0.01, 0.31), root)
        feather("Wing_Bone", pivot, side, 0.19, 0.015, 0.012, 0.34, 0.105, blue)
        for i in range(8):
            x = 0.18 + i * 0.047
            y = 0.11 + i * 0.018
            z = -0.018 - i * 0.006
            feather(
                "Primary_Feather",
                pivot,
                side,
                x,
                y,
                z,
                0.34 - i * 0.014,
                0.046,
                rust if i in (1, 2, 5) else slate,
                0.09 + i * 0.018,
            )
        for i in range(6):
            feather(
                "Cover_Feather",
                pivot,
                side,
                0.12 + i * 0.044,
                -0.03 + i * 0.023,
                0.048,
                0.18,
                0.052,
                blue if i % 2 else slate,
                0.08,
            )
        for leg in range(2):
            x = side * (0.06 + leg * 0.022)
            bone("Tarsus", (x, -0.01, 0.13), (x, -0.025, 0.035), 0.016, gold, root, 8)
            for toe in range(3):
                spread = (toe - 1) * 0.035
                bone(
                    "Toe",
                    (x, -0.025, 0.035),
                    (x + spread, -0.09 - (toe % 2) * 0.018, 0.022),
                    0.011,
                    gold,
                    root,
                    7,
                )
                bone(
                    "Claw",
                    (x + spread, -0.09, 0.022),
                    (x + spread, -0.115, 0.029),
                    0.006,
                    dark,
                    root,
                    6,
                )
    for i in range(7):
        feather(
            "Tail_Feather",
            root,
            -1 if i < 3 else 1,
            0.025 + (i % 4) * 0.028,
            0.15 + (i % 3) * 0.022,
            0.17 - abs(i - 3) * 0.008,
            0.36,
            0.043,
            rust if i in (2, 4) else slate,
        )
    for i in range(11):
        x = random.uniform(-0.12, 0.12)
        y = random.uniform(-0.16, 0.09)
        z = random.uniform(0.10, 0.30)
        feather("Breast_Feather", root, 1, abs(x), y, z, 0.105, 0.027, cream)
    wings = [bpy.data.objects["Wing_L"], bpy.data.objects["Wing_R"]]
    for frame, angle in ((1, -0.55), (7, 0.48), (13, -0.55)):
        for wing, side in zip(wings, (-1, 1)):
            wing.rotation_euler[1] = side * angle
            wing.keyframe_insert(data_path="rotation_euler", frame=frame, index=1)
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 12
    for action in bpy.data.actions:
        action.name = "Bird_Flap"
    export("vx_bird.glb")


def make_monkey():
    clear()
    random.seed(332)
    fur = material("Macaque | umber fur", (0.19, 0.115, 0.078))
    fur_light = material("Macaque | guard hairs", (0.31, 0.20, 0.135))
    fur_dark = material("Macaque | shadow fur", (0.11, 0.069, 0.052))
    face = material("Macaque | rose-brown skin", (0.40, 0.20, 0.16), 0.72)
    muzzle = material("Macaque | muzzle", (0.57, 0.33, 0.27), 0.72)
    eye = material("Macaque | dark eyes", (0.025, 0.018, 0.014), 0.26)
    glint = material("Macaque | eye reflection", (0.84, 0.68, 0.44), 0.3)
    root = empty("MonkeyRoot")
    ball("Torso", (0, 0, 0.67), (0.24, 0.23, 0.36), fur, root, 24, 16)
    ball("Shoulder_Mantle", (0, 0.005, 0.88), (0.29, 0.20, 0.19), fur_light, root, 22, 14)
    ball("Chest", (0, -0.17, 0.70), (0.17, 0.10, 0.24), fur_dark, root, 20, 14)
    ball("Head", (0, -0.08, 1.04), (0.19, 0.18, 0.21), fur, root, 24, 16)
    ball("Face_Mask", (0, -0.223, 1.005), (0.143, 0.057, 0.148), face, root, 24, 16)
    ball("Muzzle_Left", (-0.053, -0.263, 0.965), (0.076, 0.057, 0.060), muzzle, root, 18, 12)
    ball("Muzzle_Right", (0.053, -0.263, 0.965), (0.076, 0.057, 0.060), muzzle, root, 18, 12)
    ball("Nose", (0, -0.313, 1.005), (0.038, 0.027, 0.027), fur_dark, root, 16, 10)
    for side in (-1, 1):
        ball("Ear", (side * 0.19, -0.075, 1.095), (0.063, 0.052, 0.073), fur_light, root, 18, 12)
        ball("Ear_Inset", (side * 0.218, -0.116, 1.10), (0.031, 0.022, 0.042), face, root, 14, 8)
        ball("Brow", (side * 0.073, -0.262, 1.084), (0.071, 0.036, 0.037), fur_dark, root, 16, 10)
        ball("Eye", (side * 0.073, -0.292, 1.067), (0.029, 0.018, 0.024), eye, root, 16, 10)
        ball("Eye_Glint", (side * 0.081, -0.307, 1.076), (0.008, 0.006, 0.008), glint, root, 10, 6)
    bone("Mouth", (-0.042, -0.31, 0.93), (0.042, -0.31, 0.93), 0.006, fur_dark, root, 8)

    arms = []
    legs = []
    for side in (-1, 1):
        shoulder = (side * 0.245, 0.0, 0.87)
        arm = empty("Arm_L" if side < 0 else "Arm_R", shoulder, root)
        bone("Upper_Arm", shoulder, (side * 0.34, -0.015, 0.56), 0.082, fur, arm, 12)
        bone("Forearm", (side * 0.34, -0.015, 0.56), (side * 0.36, -0.10, 0.27), 0.061, fur_light, arm, 12)
        ball("Palm", (side * 0.36, -0.11, 0.25), (0.072, 0.072, 0.053), face, arm, 14, 8)
        for finger in range(4):
            x = side * (0.33 + finger * 0.02)
            bone("Finger", (side * 0.36, -0.14, 0.24), (x, -0.19, 0.20), 0.012, face, arm, 7)
        arms.append(arm)

        hip = (side * 0.115, 0.005, 0.45)
        leg = empty("Leg_L" if side < 0 else "Leg_R", hip, root)
        bone("Thigh", hip, (side * 0.16, -0.035, 0.23), 0.104, fur, leg, 12)
        bone("Shin", (side * 0.16, -0.035, 0.23), (side * 0.17, -0.14, 0.075), 0.062, fur_light, leg, 12)
        ball("Foot", (side * 0.17, -0.19, 0.06), (0.067, 0.13, 0.044), face, leg, 14, 8)
        for toe in range(4):
            x = side * (0.14 + toe * 0.018)
            bone("Toe", (x, -0.24, 0.055), (x, -0.32, 0.045), 0.012, face, leg, 7)
        legs.append(leg)

    curve = bpy.data.curves.new("Long expressive tail", "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 2
    curve.bevel_depth = 0.039
    curve.bevel_resolution = 2
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(5)
    for point, co in zip(
        spline.bezier_points,
        [
            (0, 0.12, 0.48),
            (-0.06, 0.32, 0.34),
            (-0.15, 0.56, 0.26),
            (-0.08, 0.80, 0.31),
            (0.02, 0.98, 0.46),
            (0.10, 1.11, 0.53),
        ],
    ):
        point.co = co
        point.handle_left_type = "AUTO"
        point.handle_right_type = "AUTO"
    tail = bpy.data.objects.new("Tail", curve)
    bpy.context.collection.objects.link(tail)
    tail.data.materials.append(fur_dark)
    parent_keep_world(tail, root)

    for i in range(64):
        theta = random.random() * math.tau
        z = random.uniform(0.48, 0.94)
        radius = math.sqrt(max(0.02, 1 - ((z - 0.67) / 0.40) ** 2))
        x = math.cos(theta) * 0.244 * radius
        y = math.sin(theta) * 0.233 * radius
        tufts = ball(
            "Layered_Guard_Hair",
            (x, y, z),
            (0.031, 0.046, random.uniform(0.036, 0.075)),
            fur_light if i % 4 == 0 else fur,
            root,
            10,
            6,
        )
        tufts.rotation_euler[1] = math.cos(theta) * 0.36

    for frame, amount in ((1, 0), (5, 0.5), (9, -0.34), (13, 0)):
        for side, arm in zip((-1, 1), arms):
            arm.rotation_euler[1] = side * amount
            arm.keyframe_insert(data_path="rotation_euler", frame=frame, index=1)
        for side, leg in zip((-1, 1), legs):
            leg.rotation_euler[1] = -side * amount * 0.55
            leg.keyframe_insert(data_path="rotation_euler", frame=frame, index=1)
    bpy.context.scene.frame_start = 1
    bpy.context.scene.frame_end = 12
    for action in bpy.data.actions:
        action.name = "Macaque_Leap"
    export("vx_monkey.glb")


def make_log():
    clear()
    random.seed(1109)
    bark = material("Stormfall | deeply furrowed bark", (0.19, 0.105, 0.052))
    endgrain = material("Stormfall | cut heartwood", (0.48, 0.29, 0.13))
    ringmat = material("Stormfall | annual rings", (0.28, 0.15, 0.071))
    moss = material("Stormfall | damp moss", (0.12, 0.19, 0.075))
    branches = []
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=32, radius=0.37, depth=4.45, location=(0, 0, 0.39), rotation=(math.pi / 2, 0, 0)
    )
    trunk = bpy.context.object
    trunk.name = "BarkMesh"
    trunk.data.materials.append(bark)
    for face in trunk.data.polygons:
        face.use_smooth = True
    for side in (-1, 1):
        start = (side * 0.19, side * 0.72, 0.48)
        end = (side * 0.63, side * 1.05, 0.71)
        bone("Broken limb", start, end, 0.13, bark, vertices=12)
    bark_meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    for i in range(12):
        angle = math.tau * i / 12
        x = math.cos(angle) * 0.365
        z = 0.39 + math.sin(angle) * 0.365
        bone(
            "Longitudinal_Bark_Groove",
            (x, -2.13, z),
            (x * 0.98, 2.13, z * 0.98),
            0.009,
            ringmat,
            vertices=6,
        )
    bark_meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bark_meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = trunk
    bpy.ops.object.join()
    trunk = bpy.context.object
    trunk.name = "BarkMesh"

    for side in (-1, 1):
        y = side * 2.235
        bpy.ops.mesh.primitive_circle_add(vertices=32, radius=0.365, fill_type="NGON", location=(0, y, 0.39), rotation=(math.pi / 2, 0, 0))
        disc = bpy.context.object
        disc.name = "Cutwood"
        disc.data.materials.append(endgrain)
        for i in range(3):
            bpy.ops.mesh.primitive_torus_add(
                major_segments=24,
                minor_segments=5,
                location=(0, y + side * (0.002 + i * 0.009), 0.39),
                rotation=(math.pi / 2, 0, 0),
                major_radius=0.11 + i * 0.075,
                minor_radius=0.006,
            )
            torus = bpy.context.object
            torus.name = "Heartwood_Ring"
            torus.data.materials.append(ringmat)
            branches.append(torus)
        branches.append(disc)
    for i in range(7):
        angle = -0.2 + i * 0.43
        x = math.cos(angle) * 0.34
        z = 0.39 + math.sin(angle) * 0.34
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=10,
            ring_count=6,
            radius=1,
            location=(x, random.uniform(-1.85, 1.85), z),
        )
        patch = bpy.context.object
        patch.name = "Moss_Patch"
        patch.scale = (0.12, random.uniform(0.11, 0.28), 0.038)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        patch.data.materials.append(moss)
        branches.append(patch)
    bpy.ops.object.select_all(action="DESELECT")
    for obj in branches:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = branches[0]
    bpy.ops.object.join()
    detail = bpy.context.object
    detail.name = "HeartwoodAndMoss"
    export("vx_log.glb")


def make_tree():
    clear()
    random.seed(7201)
    bark = material("Pine | weathered bark", (0.18, 0.105, 0.057))
    bark_light = material("Pine | exposed wood", (0.29, 0.17, 0.084))
    greens = [
        material("Pine | deep needles", (0.055, 0.15, 0.09)),
        material("Pine | blue-green needles", (0.085, 0.23, 0.145)),
        material("Pine | sunlit tips", (0.18, 0.32, 0.18)),
    ]
    root = empty("PineTreeRoot")
    vertices, faces = [], []
    levels = 18
    sides = 20
    for row in range(levels + 1):
        z = 11.8 * row / levels
        radius = 0.48 * (1 - row / (levels + 2)) ** 1.23 + 0.055
        for side in range(sides):
            angle = math.tau * side / sides
            rough = 1 + 0.035 * math.sin(angle * 7 + row * 0.71)
            vertices.append(
                (
                    radius * rough * math.cos(angle),
                    radius * rough * math.sin(angle),
                    z,
                )
            )
    for row in range(levels):
        for side in range(sides):
            a = row * sides + side
            b = row * sides + (side + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    mesh = bpy.data.meshes.new("Tapered weathered trunk")
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(bark)
    trunk = bpy.data.objects.new("TrunkMesh", mesh)
    bpy.context.collection.objects.link(trunk)
    parent_keep_world(trunk, root)
    for polygon in mesh.polygons:
        polygon.use_smooth = True

    for i in range(8):
        angle = math.tau * i / 8
        bone(
            "Flared_Root",
            (0.08 * math.cos(angle), 0.08 * math.sin(angle), 0.42),
            (0.82 * math.cos(angle), 0.82 * math.sin(angle), 0.12),
            0.14,
            bark_light,
            root,
            vertices=9,
        )
    for level, z in enumerate((2.1, 3.45, 4.8, 6.15, 7.5, 8.8, 10.0)):
        base_length = 2.35 * (1 - level * 0.105)
        count = 7 if level < 5 else 6
        for i in range(count):
            angle = math.tau * (i / count + (level % 2) * 0.06)
            start = (0.17 * math.cos(angle), 0.17 * math.sin(angle), z)
            tip = (
                base_length * math.cos(angle),
                base_length * math.sin(angle),
                z + base_length * 0.43,
            )
            bone("Primary_Branch", start, tip, 0.105 * (1 - level * 0.08), bark, root, 9)
            for fraction in (0.48, 0.74, 0.98):
                x = start[0] + (tip[0] - start[0]) * fraction
                y = start[1] + (tip[1] - start[1]) * fraction
                leaf_z = z + (tip[2] - z) * fraction
                size = 0.30 * (1 - level * 0.045)
                tuft = ball(
                    "Layered_Needle_Spray",
                    (x, y, leaf_z),
                    (size, size * 0.66, size * 0.49),
                    greens[(i + level + random.randrange(3)) % len(greens)],
                    root,
                    10,
                    6,
                )
                tuft.rotation_euler[2] = angle
            for fork in (-1, 1):
                fork_angle = angle + fork * 0.62
                fork_start = (
                    tip[0] * 0.68,
                    tip[1] * 0.68,
                    tip[2] - 0.12,
                )
                fork_end = (
                    tip[0] * 1.07 + 0.28 * math.cos(fork_angle),
                    tip[1] * 1.07 + 0.28 * math.sin(fork_angle),
                    tip[2] + 0.12,
                )
                bone("Fine_Twig", fork_start, fork_end, 0.034, bark_light, root, 7)
    export("vx_tree.glb")


def make_fallen_tree():
    clear()
    random.seed(4931)
    bark = material("Fallen pine | rough bark", (0.15, 0.087, 0.046))
    bark_light = material("Fallen pine | snapped limb", (0.34, 0.22, 0.115))
    moss = material("Fallen pine | moss and lichen", (0.14, 0.21, 0.082))
    root = empty("FallenTreeRoot")
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=28,
        radius=0.42,
        depth=8.4,
        location=(0, 0, 0.47),
        rotation=(math.pi / 2, 0, 0),
    )
    trunk = bpy.context.object
    trunk.name = "Fallen_Trunk"
    trunk.data.materials.append(bark)
    for face in trunk.data.polygons:
        face.use_smooth = True
    parent_keep_world(trunk, root)
    for i in range(14):
        angle = math.tau * i / 14
        x = math.cos(angle) * 0.414
        z = 0.47 + math.sin(angle) * 0.414
        bone(
            "Bark_Ridge",
            (x, -4.06, z),
            (x * 0.98, 4.06, z * 0.98),
            0.009,
            bark_light if i % 4 == 0 else bark,
            root,
            6,
        )
    ball("Root_Ball", (0, -4.0, 0.60), (0.76, 0.64, 0.77), bark, root, 16, 10)
    for i in range(9):
        angle = math.tau * i / 9
        bone(
            "Exposed_Root",
            (0.15 * math.cos(angle), -4.0, 0.58),
            (0.9 * math.cos(angle), -4.38 + random.random() * 0.24, 0.12),
            0.13,
            bark_light,
            root,
            8,
        )
    for i, y in enumerate((-3.25, -2.35, -1.35, -0.25, 0.8, 1.75, 2.6, 3.25)):
        angle = i * 2.399
        start = (0.11 * math.cos(angle), y, 0.55)
        reach = 0.82 + random.random() * 0.58
        end = (
            reach * math.cos(angle),
            y + (random.random() - 0.5) * 0.6,
            0.85 + random.random() * 0.42,
        )
        bone("Broken_Bough", start, end, 0.11, bark, root, 9)
        bone(
            "Splintered_Tip",
            end,
            (end[0] * 1.12, end[1] + 0.22, end[2] + 0.2),
            0.052,
            bark_light,
            root,
            7,
        )
    for i in range(5):
        angle = -0.4 + i * 0.57
        x = math.cos(angle) * 0.38
        z = 0.47 + math.sin(angle) * 0.38
        patch = ball(
            "Lichen",
            (x, random.uniform(-3.1, 3.1), z),
            (0.075, random.uniform(0.18, 0.38), 0.026),
            moss,
            root,
            10,
            6,
        )
        patch.rotation_euler[1] = angle
    export("vx_fallen_tree.glb")


make_tree()
make_fallen_tree()
make_bird()
make_monkey()
make_log()
