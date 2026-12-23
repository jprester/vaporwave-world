"""Builds the game's own models: door, chair, table, boombox, the two televisions
and the mall's doors.

Run through scripts/models/build.sh. Everything is modelled here from
scratch: no downloaded meshes, textures or fonts. Units are metres, z up; the
front of each model faces -y (+z in the game). Each model is fitted to SIZE,
because the worlds place plaques, tags and lights against those bounds.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index("--") + 1]
ONLY = sys.argv[sys.argv.index("--") + 2:]

# (x0, x1), (y0, y1), (z0, z1)
SIZE = {
    "door": ((-0.955, 0.955), (-0.275, 0.275), (0, 4.03)),
    "chair": ((-0.445, 0.445), (-0.421, 0.421), (0, 1.208)),
    "table": ((-1.0, 1.0), (-0.569, 0.569), (0, 0.908)),
    "boombox": ((-0.498, 0.498), (-0.162, 0.162), (0, 0.487)),
    "mall-door": ((-1.15, 1.15), (-0.135, 0.135), (0, 3.2)),
}


# ── Helpers ─────────────────────────────────────────────────────────────────

def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def material(name, color, rough=0.6, metal=0.0, alpha=1.0):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    m["color"], m["rough"], m["metal"] = color, rough, metal
    return m


def mesh(name, verts, faces, mat, smooth=40):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.validate()
    ob = link(bpy.data.objects.new(name, me))
    me.materials.append(mat)
    outward(ob)
    shade(ob, smooth)
    return ob


def outward(ob):
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def shade(ob, angle):
    ob.data.shade_smooth()
    ob.data.set_sharp_from_angle(angle=math.radians(angle))


def select(obs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]


def to_mesh(ob, mat, smooth=40):
    select([ob])
    bpy.ops.object.convert(target="MESH")
    ob = bpy.context.object
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    bpy.ops.object.transform_apply()
    shade(ob, smooth)
    return ob


def plate(name, loops, y0, y1, mat, bevel=0.0, segments=1):
    """A flat shape in the xz plane (first loop outer, the rest holes),
    from y0 (front) to y1 (back), with bevelled edges."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = (y1 - y0) / 2 - bevel
    cu.bevel_depth = bevel
    cu.bevel_resolution = segments - 1
    cu.offset = -bevel
    for loop in loops:
        sp = cu.splines.new("POLY")
        sp.points.add(len(loop) - 1)
        for p, (x, z) in zip(sp.points, loop):
            p.co = (x, z, 0, 1)
        sp.use_cyclic_u = True
    ob = link(bpy.data.objects.new(name, cu))
    ob.matrix_world = Matrix.Translation((0, (y0 + y1) / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    return to_mesh(ob, mat, 30)


def rect(x0, x1, z0, z1, r=0.0, n=4):
    if r <= 0:
        return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    out = []
    for cx, cz, a in ((x1 - r, z0 + r, -90), (x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            out.append((cx + r * math.cos(t), cz + r * math.sin(t)))
    return out


def circle(cx, cz, r, n=32):
    return [(cx + r * math.cos(2 * math.pi * i / n), cz + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def box(name, x, y, z, mat, bevel=0.0, segments=1):
    """x, y, z are (min, max) pairs."""
    vs = [(x[i], y[j], z[k]) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    fs = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    ob = mesh(name, vs, fs, mat)
    if bevel:
        mod = ob.modifiers.new("b", "BEVEL")
        mod.width, mod.segments, mod.limit_method = bevel, segments, "ANGLE"
        select([ob])
        bpy.ops.object.modifier_apply(modifier="b")
        shade(ob, 50)
    return ob


def loft(name, loops, mat, smooth=40, caps=(False, False)):
    """Skins between loops of points, all with the same count."""
    n = len(loops[0])
    vs = [p for loop in loops for p in loop]
    fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(loops) - 1) for j in range(n)]
    if caps[0]:
        fs.append(tuple(range(n)))
    if caps[1]:
        fs.append(tuple(range((len(loops) - 1) * n, len(loops) * n)))
    return mesh(name, vs, fs, mat, smooth)


def lathe(name, profile, mat, at=(0, 0, 0), axis="-Y", n=32, smooth=35):
    """Turns (radius, height) points round an axis; height runs along it."""
    vs, fs, rows = [], [], []
    for r, h in profile:
        if r < 1e-6:
            rows.append([len(vs)] * n)
            vs.append(Vector((0, 0, h)))
        else:
            rows.append(list(range(len(vs), len(vs) + n)))
            vs += [Vector((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), h)) for i in range(n)]
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            f = list(dict.fromkeys((a[i], a[j], b[j], b[i])))
            if len(f) > 2:
                fs.append(f)
    turn = {"Z": Matrix(), "-Y": Matrix.Rotation(math.pi / 2, 4, "X"), "Y": Matrix.Rotation(-math.pi / 2, 4, "X"),
            "X": Matrix.Rotation(math.pi / 2, 4, "Y")}[axis]
    m = Matrix.Translation(at) @ turn
    return mesh(name, [m @ v for v in vs], fs, mat, smooth)


def spline(keys, steps):
    """Catmull-Rom through keys (tuples of any length)."""
    out = []
    k = [keys[0], *keys, keys[-1]]
    for i in range(1, len(k) - 2):
        for s in range(steps):
            t = s / steps
            out.append(tuple(
                0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
                for a, b, c, d in zip(k[i - 1], k[i], k[i + 1], k[i + 2])))
    out.append(tuple(keys[-1]))
    return out


def sweep(name, path, section, mat, smooth=45):
    """Sweeps a closed section (across, out) along path entries of
    (x, y, z, nx, ny, nz, scale), n being the outward direction."""
    vs, fs = [], []
    pts = [Vector(p[:3]) for p in path]
    m = len(section)
    for i, p in enumerate(path):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector(p[3:6])
        n = (n - t * n.dot(t)).normalized()
        side = t.cross(n)
        vs += [pts[i] + side * a * p[6] + n * b for a, b in section]
    for i in range(len(path) - 1):
        for j in range(m):
            k = (j + 1) % m
            fs.append((i * m + j, i * m + k, (i + 1) * m + k, (i + 1) * m + j))
    fs.append(tuple(range(m)))
    fs.append(tuple(range((len(path) - 1) * m, len(path) * m)))
    return mesh(name, vs, fs, mat, smooth)


def join(name, obs):
    select(obs)
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = ob.data.name = name
    return ob


def fit(obs, size):
    pts = [o.matrix_world @ v.co for o in obs for v in o.data.vertices]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    s = [(b - a) / (h - l) for (a, b), l, h in zip(size, lo, hi)]
    print("FIT", [round(v, 3) for v in s])
    m = Matrix.Diagonal((*s, 1))
    m.translation = [a - l * k for (a, _), l, k in zip(size, lo, s)]
    for o in obs:
        o.data.transform(m)
        o.data.update()


def cycles(samples):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.cycles.seed = 1
    s.view_settings.view_transform = "Standard"


def weathered(ob, base, dirt, size, dirt_low):
    """Unwraps ob and bakes one colour map: the plastic, cloudy with age, darker
    in the corners (ambient occlusion) and dirtier towards the floor."""
    select([ob])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.006)
    bpy.ops.object.mode_set(mode="OBJECT")
    mat = ob.data.materials[0]
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    img = bpy.data.images.new(ob.name + "-color", size, size)
    tex = N.new("ShaderNodeTexImage")
    tex.image = img
    out = N["Material Output"]
    geo = N.new("ShaderNodeNewGeometry")

    def noise(scale, detail, lo, hi):
        n = N.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = detail
        L.new(geo.outputs["Position"], n.inputs["Vector"])
        r = N.new("ShaderNodeMapRange")
        r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = lo, hi
        L.new(n.outputs["Fac"], r.inputs["Value"])
        return r.outputs["Result"]

    def math_(op, a, b):
        m = N.new("ShaderNodeMath")
        m.operation = op
        m.use_clamp = True
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                L.new(v, m.inputs[i])
        return m.outputs[0]

    ao = N.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = 0.16
    corner = math_("SUBTRACT", 1.0, ao.outputs["AO"])
    xyz = N.new("ShaderNodeSeparateXYZ")
    L.new(geo.outputs["Position"], xyz.inputs[0])
    low = N.new("ShaderNodeMapRange")
    low.inputs["From Min"].default_value, low.inputs["From Max"].default_value = dirt_low, 0.0
    L.new(xyz.outputs["Z"], low.inputs["Value"])
    cloud = math_("MULTIPLY", noise(3.2, 7, 0.42, 0.66), 0.5)
    specks = math_("MULTIPLY", noise(26, 3, 0.6, 0.78), 0.18)
    floor = math_("MULTIPLY", low.outputs["Result"], math_("ADD", noise(9, 5, 0.3, 0.75), 0.25))
    grime = math_("ADD", math_("ADD", cloud, specks), math_("ADD", math_("MULTIPLY", floor, 0.95), math_("MULTIPLY", corner, 0.75)))
    mix = N.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    L.new(grime, mix.inputs["Factor"])
    mix.inputs["A"].default_value, mix.inputs["B"].default_value = (*base, 1), (*dirt, 1)
    em = N.new("ShaderNodeEmission")
    L.new(mix.outputs["Result"], em.inputs["Color"])
    L.new(em.outputs[0], out.inputs["Surface"])
    cycles(24)
    N.active = tex
    bpy.context.scene.render.bake.margin = 6
    bpy.ops.object.bake(type="EMIT")
    L.new(N["Principled BSDF"].outputs[0], out.inputs["Surface"])
    L.new(tex.outputs["Color"], N["Principled BSDF"].inputs["Base Color"])
    img.pack()


# ── Door ────────────────────────────────────────────────────────────────────

def door():
    """An arched pair of French doors in a deep frame, with a fanlight."""
    wood = material("Frame", (0.91, 0.9, 0.86), 0.62)
    metal = material("Hardware", (0.43, 0.42, 0.44), 0.42)
    glass = material("Glass", (0.8245, 0.8245, 0.8245), 0.84, 0, 0.5)
    spring = 3.075  # where the arch starts

    def arch(r, bottom, z=spring, n=28):
        return [(-r, bottom), (r, bottom)] + [
            (r * math.cos(math.pi * i / n), z + r * math.sin(math.pi * i / n)) for i in range(n + 1)]

    W, G, H = [], [], []
    # Frame, and a thinner moulding stepped in behind its face.
    W.append(plate("frame", [arch(0.955, 0), arch(0.878, 0.07)], -0.165, 0.275, wood, 0.008, 2))
    W.append(plate("stop", [arch(0.885, 0.06), arch(0.855, 0.095)], -0.105, -0.075, wood))
    # Transom between the doors and the fanlight, with a small ledge.
    W.append(box("transom", (-0.882, 0.882), (-0.15, -0.07), (2.985, 3.095), wood, 0.006))
    W.append(box("ledge", (-0.88, 0.88), (-0.163, -0.145), (3.02, 3.055), wood, 0.005))

    # Fanlight: a sash, a middle bar, and a half-round hub with rays.
    z0 = 3.095
    r = 0.876

    def segment(radius, bottom):
        a = math.asin((bottom - spring) / radius)
        return [(radius * math.cos(a + (math.pi - 2 * a) * i / 28), spring + radius * math.sin(a + (math.pi - 2 * a) * i / 28))
                for i in range(29)]
    W.append(plate("fan-sash", [segment(r, z0), segment(r - 0.075, z0 + 0.055)], -0.15, -0.095, wood, 0.006))
    W.append(plate("fan-bead", [segment(r - 0.07, z0 + 0.05), segment(r - 0.09, z0 + 0.07)], -0.137, -0.105, wood))
    W.append(box("fan-bar", (-0.042, 0.042), (-0.15, -0.095), (z0 + 0.04, spring + r - 0.06), wood, 0.006))
    hub = [(0.17 * math.cos(math.pi * i / 14), z0 + 0.05 + 0.17 * math.sin(math.pi * i / 14)) for i in range(15)]
    hub_in = [(0.145 * math.cos(math.pi * i / 14), z0 + 0.05 + 0.145 * math.sin(math.pi * i / 14)) for i in range(15)]
    W.append(plate("fan-hub", [hub, hub_in], -0.141, -0.1, wood, 0.003))
    for deg in (45, 135):
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        q = [(c * a - s * b, z0 + 0.05 + s * a + c * b) for a, b in ((0.155, -0.011), (0.79, -0.011), (0.79, 0.011), (0.155, 0.011))]
        W.append(plate("fan-ray", [q], -0.139, -0.105, wood, 0.003))
    G.append(mesh("fan-glass", [(x, -0.122, z) for x, z in segment(r - 0.06, z0 + 0.04)], [tuple(range(29))], glass))

    # The two leaves: three panes each, beaded, with a kick rail.
    for s in (-1, 1):
        def lr(a, b):
            return (min(s * a, s * b), max(s * a, s * b))
        x0, x1 = lr(0.003, 0.874)
        p0, p1 = lr(0.082, 0.792)
        z1, z2, rail = 0.074, 2.98, 0.2
        rows = [z1 + rail + (z2 - 0.085 - z1 - rail) * i / 3 for i in range(4)]
        W.append(plate("leaf", [rect(x0, x1, z1, z2), rect(p0, p1, rows[0], rows[3])], -0.15, -0.095, wood, 0.006))
        W.append(plate("bead", [rect(p0 - 0.004, p1 + 0.004, rows[0] - 0.004, rows[3] + 0.004),
                                rect(p0 + 0.016, p1 - 0.016, rows[0] + 0.016, rows[3] - 0.016)], -0.137, -0.105, wood))
        for z in rows[1:3]:
            W.append(box("muntin", (p0, p1), (-0.141, -0.103), (z - 0.013, z + 0.013), wood, 0.004))
        q0, q1 = p0 + 0.05, p1 - 0.05
        W.append(plate("kick", [rect(q0, q1, z1 + 0.055, z1 + rail - 0.045), rect(q0 + 0.014, q1 - 0.014, z1 + 0.069, z1 + rail - 0.059)],
                       -0.157, -0.147, wood, 0.003))
        G.append(mesh("glass", [(p0, -0.122, rows[0]), (p1, -0.122, rows[0]), (p1, -0.122, rows[3]), (p0, -0.122, rows[3])],
                      [(0, 1, 2, 3)], glass))
        # Hinges: a knuckle in three parts with ball ends.
        for z in (0.5, 1.55, 2.6):
            knuckle = [(0, -0.062), (0.007, -0.058), (0.007, -0.05), (0.012, -0.048), (0.012, -0.017), (0.0105, -0.016), (0.0105, -0.014),
                       (0.012, -0.013), (0.012, 0.013), (0.0105, 0.014), (0.0105, 0.016), (0.012, 0.017), (0.012, 0.048), (0.007, 0.05),
                       (0.007, 0.058), (0, 0.062)]
            H.append(lathe("hinge", knuckle, metal, (s * 0.876, -0.169, z), "Z", 10))
    # The cover strip over the meeting stiles, on the right-hand leaf.
    W.append(box("astragal", (-0.02, 0.026), (-0.161, -0.145), (0.08, 2.975), wood, 0.005))

    # A lever handle on each face: plate, rose, neck, hanging lever, keyhole.
    for face in (-1, 1):
        y = -0.15 if face < 0 else -0.095
        x = 0.043

        def yy(a, b):
            return tuple(sorted((y + face * a, y + face * b)))
        H.append(box("plate", (x - 0.021, x + 0.021), yy(-0.002, 0.012), (1.37, 1.63), metal, 0.004, 2))
        ax = "-Y" if face < 0 else "Y"
        H.append(lathe("rose", [(0.019, 0), (0.019, 0.02), (0.015, 0.026), (0.009, 0.03), (0.009, 0.1)], metal, (x, y, 1.565), ax, 16))
        path = spline([(x, y + face * 0.09, 1.578, 0, face, 0, 0.9), (x, y + face * 0.106, 1.56, 0, face, 0.3, 1),
                       (x, y + face * 0.11, 1.5, 0, face, 0, 1), (x, y + face * 0.112, 1.42, 0, face, 0, 1.1),
                       (x, y + face * 0.117, 1.375, 0, face, 0, 0.8)], 3)
        H.append(sweep("lever", path, [(0.012 * math.cos(math.pi * i / 4), 0.008 * math.sin(math.pi * i / 4)) for i in range(8)], metal, 60))
        H.append(lathe("key", [(0.011, 0.01), (0.011, 0.017), (0.006, 0.018), (0.005, 0.013), (0, 0.013)], metal, (x, y, 1.405), ax, 12))
    parts = [join("Frame", W), join("Glass", G), join("Hardware", H)]
    fit(parts, SIZE["door"])
    return parts


# ── Chair ───────────────────────────────────────────────────────────────────

def channel(w, lip, t):
    """An open box section, lips turned in behind the face (out = 0)."""
    c = 0.007
    return [(-w, -lip), (-w, -c), (-w + c, 0), (w - c, 0), (w, -c), (w, -lip), (w - t, -lip), (w - t, -t - 0.001), (-w + t, -t - 0.001),
            (-w + t, -lip)]


def chair():
    """A moulded one-piece garden chair."""
    mat = material("ChairPlastic", (0.86, 0.85, 0.84), 0.68)

    def top(x):  # height of the back's top edge
        return 1.0 + 0.2 * math.sqrt(max(0.0, 1 - (x / 0.42) ** 2))

    def lean(x, z):  # the back: leaning, and wrapped round the sitter
        return 0.165 + (z - 0.62) * 0.36 + (z - 0.62) ** 2 * 0.1 - 0.055 * (x / 0.3) ** 2

    # The shell: seat and back in one sheet, with slots where faces are left
    # out, its edges folded under.
    us = [0.035, 0.16, 0.235, 0.36, 0.43, 0.56, 0.625, 0.8, 0.96, 1.0]
    us = [-u for u in reversed(us)] + us
    seat = [(-0.402, 0.485, 0.372), (-0.398, 0.53, 0.376), (-0.375, 0.553, 0.378), (-0.33, 0.558, 0.376), (-0.25, 0.552, 0.368),
            (-0.12, 0.542, 0.352), (0.0, 0.538, 0.334), (0.06, 0.544, 0.324), (0.11, 0.565, 0.314), (0.145, 0.6, 0.304)]
    backs = [0.03, 0.12, 0.3, 0.5, 0.7, 0.86, 0.95, 1.0]
    rows = []
    for y, z, w in seat:
        dish = 0.02 * max(0.0, 1 - ((y + 0.1) / 0.28) ** 2)
        row = []
        for u in us:
            x = u * w
            p = Vector((x, y - 0.03 * max(0, (y - 0.02) / 0.125) * u * u, z - dish * (1 - u * u)))
            if abs(u) == 1:
                p.x = math.copysign(w * 0.97, u)
                p.z -= 0.045 if y < 0.1 else 0.03
            row.append(p)
        rows.append(row)
    for v in backs:
        row = []
        for u in us:
            w = 0.3 + 0.045 * v
            x = u * w
            z = 0.62 + (top(x) - 0.012 - 0.62) * v
            p = Vector((x, lean(x, z), z))
            if abs(u) == 1:
                p.x = math.copysign(w * 0.965, u)
                p.y += 0.028
            row.append(p)
        rows.append(row)
    nu = len(us)
    slots = {i for i in range(nu - 1) if us[i + 1] - us[i] < 0.08 and abs(us[i]) < 0.7 and abs(us[i + 1]) < 0.7}
    fs = []
    for r in range(len(rows) - 1):
        cut = 4 <= r < 6 or len(seat) + 1 <= r < len(seat) + 5
        for i in range(nu - 1):
            if not (cut and i in slots):
                a = r * nu + i
                fs.append((a, a + 1, a + nu + 1, a + nu))
    shell = mesh("shell", [p for row in rows for p in row], fs, mat, 60)
    if sum(p.normal.z for p in shell.data.polygons) < 0:
        shell.data.flip_normals()
    mod = shell.modifiers.new("s", "SOLIDIFY")
    mod.thickness, mod.offset = 0.009, -1
    select([shell])
    bpy.ops.object.modifier_apply(modifier="s")
    shade(shell, 50)

    # One moulding runs from foot to foot: front leg, arm, over the back.
    half = [(0, 1.0), (0.09, 1.0), (0.18, 1.0), (0.26, 1.0), (0.325, 1.0)]
    keys = [(x, lean(x, top(x)) - 0.006, top(x), 0.25 * x, -1, 0.25 + 0.5 * x, k) for x, k in half]
    keys += [(0.378, 0.235, 1.045, 0.25, -0.75, 0.75, 1.0), (0.412, 0.13, 0.94, 0.1, -0.5, 1, 1.0), (0.426, 0.03, 0.88, 0, -0.2, 1, 1.05),
             (0.43, -0.1, 0.862, 0, 0, 1, 1.1), (0.428, -0.235, 0.86, 0, -0.1, 1, 1.1), (0.424, -0.325, 0.838, 0, -0.7, 1, 1.05),
             (0.418, -0.374, 0.77, 0, -1, 0.35, 1.0), (0.41, -0.394, 0.66, 0, -1, 0.1, 0.98), (0.4, -0.404, 0.52, 0, -1, 0, 1.02),
             (0.396, -0.409, 0.27, 0, -1, 0, 0.86), (0.392, -0.414, 0.0, 0, -1, 0, 0.7)]
    right = spline(keys, 3)
    left = [(-x, y, z, -a, b, c, k) for x, y, z, a, b, c, k in right]
    parts = [shell, sweep("rim", left[::-1] + right[1:], channel(0.04, 0.026, 0.007), mat, 50)]
    # Back legs, splayed, with the same section.
    for s in (-1, 1):
        leg = spline([(s * 0.296, 0.128, 0.553, s * 0.35, 1, 0.2, 1.0), (s * 0.308, 0.158, 0.47, s * 0.35, 1, 0.2, 1.05),
                      (s * 0.335, 0.225, 0.27, s * 0.35, 1, 0.1, 0.88), (s * 0.36, 0.29, 0.0, s * 0.35, 1, 0.1, 0.7)], 3)
        parts.append(sweep("leg", leg, channel(0.04, 0.034, 0.008), mat, 50))
        # A web under the seat between the legs.
        parts.append(box("web", tuple(sorted((s * 0.325, s * 0.333))), (-0.39, 0.11), (0.475, 0.53), mat))
    # Ribs under the seat.
    for y in (-0.27, 0.03):
        parts.append(box("rib", (-0.325, 0.325), (y - 0.004, y + 0.004), (0.487, 0.52), mat))
    ob = join("Chair", parts)
    fit([ob], SIZE["chair"])
    weathered(ob, (0.72, 0.7, 0.7), (0.3, 0.27, 0.28), 512, 0.32)
    return [ob]


# ── Table ───────────────────────────────────────────────────────────────────

def table():
    """The table the chair was sold with."""
    mat = material("TablePlastic", (0.85, 0.84, 0.83), 0.55)
    parts = []

    def slab(name, w, d, r, z0, z1, bevel, holes=(), seg=1):
        ob = plate(name, [rect(-w, w, -d, d, r, 8), *holes], 0, z1 - z0, mat, bevel, seg)
        ob.data.transform(Matrix.Translation((0, 0, z1)) @ Matrix.Rotation(-math.pi / 2, 4, "X"))
        return ob
    parts.append(slab("top", 1.0, 0.569, 0.09, 0.872, 0.908, 0.012, (), 3))
    parts.append(slab("lip", 0.988, 0.557, 0.082, 0.852, 0.88, 0.004, [rect(-0.974, 0.974, -0.543, 0.543, 0.07, 8)]))
    parts.append(slab("apron", 0.9, 0.469, 0.05, 0.805, 0.875, 0.003, [rect(-0.886, 0.886, -0.455, 0.455, 0.04, 8)]))
    for x in (-0.45, 0, 0.45):
        parts.append(box("rib", (x - 0.006, x + 0.006), (-0.46, 0.46), (0.83, 0.875), mat))
    for sx in (-1, 1):
        for sy in (-1, 1):
            prof = [(0.0, 0.0), (0.024, 0.0), (0.0265, 0.004), (0.0265, 0.028), (0.0235, 0.034), (0.029, 0.3), (0.036, 0.62), (0.039, 0.755),
                    (0.046, 0.762), (0.048, 0.775), (0.048, 0.8), (0.055, 0.806), (0.055, 0.85), (0.045, 0.874)]
            leg = lathe("leg", prof, mat, (0, 0, 0), "Z", 18, 40)
            # Splayed: sheared, so the foot stays flat on the floor.
            for v in leg.data.vertices:
                k = 1 - v.co.z / 0.88
                v.co.x += sx * (0.89 + 0.055 * k)
                v.co.y += sy * (0.462 + 0.045 * k)
            leg.data.update()
            parts.append(leg)
    ob = join("Table", parts)
    fit([ob], SIZE["table"])
    weathered(ob, (0.7, 0.68, 0.68), (0.24, 0.2, 0.2), 512, 0.8)
    return [ob]


# ── Boombox ─────────────────────────────────────────────────────────────────

BOOMBOX_ATLAS = {  # x, y (from the bottom), w, h in pixels
    "size": (2048, 1024),
    "front": (0, 200, 2048, 824),
    "back": (4, 4, 480, 190),
    "top": (492, 4, 576, 190),
    "side": (1076, 4, 154, 190),
    "swatch": (1240, 4, 190, 190),  # one per material, left to right
}
TV_ATLAS = {
    "size": (2048, 1024),
    "front": (0, 14, 1346, 1006),
    "back": (1352, 500, 692, 518),
    "top": (1352, 190, 440, 300),
    "side": (1798, 190, 246, 282),
    "swatch": (1352, 4, 86, 180),
}


def boombox():
    """A stereo radio-cassette recorder: the Cove CS-88. Modelled with flat
    colours and printed lettering, then photographed square-on, unlit but with
    ambient occlusion, into one colour map and one roughness/metalness map."""
    shell = material("shell", (0.13, 0.13, 0.15), 0.5, 0.1)
    silver = material("silver", (0.4, 0.4, 0.44), 0.36, 0.5)
    chrome = material("chrome", (0.7, 0.7, 0.75), 0.2, 0.7)
    panel = material("panel", (0.045, 0.045, 0.058), 0.45, 0.1)
    black = material("black", (0.012, 0.012, 0.016), 0.7)
    rubber = material("rubber", (0.028, 0.028, 0.034), 0.85)
    cone = material("cone", (0.05, 0.05, 0.06), 0.9)
    ink = material("ink", (0.75, 0.74, 0.8), 0.5)
    pink = material("pink", (0.9, 0.16, 0.42), 0.45)
    teal = material("teal", (0.1, 0.66, 0.7), 0.45)
    dial = material("dial", (0.09, 0.2, 0.27), 0.3)
    paper = material("paper", (0.78, 0.66, 0.5), 0.5)
    red = material("red", (0.7, 0.04, 0.05), 0.4)
    F, BODY, PLAIN, PRINT, BACKPRINT = [], [], [], [], []

    def text(s, x, z, size, mat=ink, align="CENTER", y=-0.1395, back=False, shear=0.0):
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y, cu.shear = s, size, align, "CENTER", shear
        ob = link(bpy.data.objects.new("t", cu))
        ob.matrix_world = Matrix.Translation((x, y, z)) @ (Matrix.Rotation(math.pi, 4, "Z") if back else Matrix()) @ Matrix.Rotation(math.pi / 2, 4, "X")
        cu.materials.append(mat)
        (BACKPRINT if back else PRINT).append(ob)

    def printed(x, z, mat, y=-0.1393, back=False):
        (BACKPRINT if back else PRINT).append(
            mesh("print", [(x[0], y, z[0]), (x[1], y, z[0]), (x[1], y, z[1]), (x[0], y, z[1])], [(0, 1, 2, 3)], mat))

    # Cabinet: two speaker boxes and the deck between them.
    H = 0.398
    for x in ((-0.498, -0.2025), (-0.2, 0.2), (0.2025, 0.498)):
        BODY.append(box("cabinet", x, (-0.128, 0.162), (0.008, H), shell, 0.007, 2))
    # Speakers.
    for s in (-1, 1):
        cx, cz, R = s * 0.35, 0.166, 0.128
        F.append(plate("baffle", [rect(cx - 0.144, cx + 0.144, 0.014, 0.309, 0.012), circle(cx, cz, R - 0.006, 56)], -0.144, -0.127, silver, 0.003))
        F.append(lathe("woofer", [(R + 0.004, 0.012), (R + 0.004, 0.028), (R + 0.001, 0.034), (R - 0.007, 0.034), (R - 0.011, 0.029),
                                  (R - 0.012, 0.016)], chrome, (cx, -0.128, cz), "-Y", 56))
        F.append(lathe("surround", [(R - 0.011, 0.016), (R - 0.015, 0.022), (R - 0.022, 0.024), (R - 0.029, 0.021), (R - 0.032, 0.014)],
                       rubber, (cx, -0.128, cz), "-Y", 56, 80))
        F.append(lathe("cone", [(R - 0.032, 0.014), (0.08, 0.0), (0.06, -0.01), (0.04, -0.02)], cone, (cx, -0.128, cz), "-Y", 56, 80))
        F.append(lathe("cap", [(0.041, -0.02), (0.037, -0.009), (0.026, -0.002), (0.013, 0.002), (0, 0.003)], black, (cx, -0.128, cz), "-Y", 32, 80))
        F.append(lathe("trim", [(0.045, -0.018), (0.043, -0.015), (0.039, -0.018)], silver, (cx, -0.128, cz), "-Y", 32, 80))
        for k in range(4):
            a = math.radians(45 + 90 * k)
            F.append(lathe("screw", [(0.0055, 0.0), (0.0055, 0.018), (0.004, 0.019), (0, 0.0185)], chrome,
                           (cx + 0.178 * math.cos(a), -0.128, cz - 0.004 + 0.178 * math.sin(a)), "-Y", 7))
        # The tweeter strip.
        F.append(plate("strip", [rect(cx - 0.144, cx + 0.144, 0.315, 0.392, 0.01)], -0.139, -0.127, panel, 0.003))
        tx = cx + s * 0.092
        F.append(lathe("tweeter", [(0.032, 0.01), (0.032, 0.016), (0.029, 0.018), (0.027, 0.015), (0.012, 0.007), (0.011, 0.012), (0.007, 0.015),
                                   (0, 0.016)], chrome, (tx, -0.128, 0.3535), "-Y", 28))
        for i in range(7):
            z = 0.329 + i * 0.0082
            printed(sorted((cx - s * 0.125, cx + s * 0.045)), (z, z + 0.0034), black)
        text("2 WAY 4 SPEAKER", cx - s * 0.04, 0.3225, 0.0058)
        text("COVE", cx - 0.088, 0.0285, 0.0135, ink, "CENTER", -0.1445, shear=0.2)
    # Deck face.
    F.append(plate("deck", [rect(-0.196, 0.196, 0.014, 0.392, 0.008)], -0.139, -0.127, panel, 0.003))

    # Tuner.
    F.append(plate("tuner-frame", [rect(-0.19, 0.128, 0.322, 0.386, 0.005), rect(-0.184, 0.122, 0.328, 0.38, 0.003)], -0.144, -0.138, silver, 0.0015))
    printed((-0.186, 0.124), (0.326, 0.382), dial)
    for band, z, vals in (("FM", 0.369, "88 90 92 94 96 98 100 102 104 106 108"), ("AM", 0.354, "53 60 70 80 90 100 120 140 160"),
                          ("SW", 0.339, "2.3 3 4 5 6 7 8 9 10 12 14 18 22")):
        text(band, -0.174, z, 0.0085, pink)
        v = vals.split()
        for i, n in enumerate(v):
            text(n, -0.153 + 0.262 * i / (len(v) - 1), z, 0.0078)
    for z in (0.3465, 0.3615):
        printed((-0.16, 0.118), (z - 0.0004, z + 0.0004), teal)
        for i in range(56):
            x = -0.158 + 0.274 * i / 55
            printed((x - 0.0003, x + 0.0003), (z, z + (0.0032 if i % 5 == 0 else 0.0018)), teal)
    F.append(box("needle", (-0.0125, -0.0105), (-0.1425, -0.139), (0.33, 0.378), red))
    knob = [(0.026, 0.01), (0.026, 0.014), (0.0225, 0.015), (0.022, 0.03), (0.02, 0.0325), (0.017, 0.031), (0, 0.031)]
    F.append(lathe("tuning", knob, silver, (0.163, -0.128, 0.355), "-Y", 32))
    F.append(box("mark", (0.1622, 0.1638), (-0.1597, -0.158), (0.361, 0.375), pink))
    text("TUNING", 0.163, 0.3235, 0.006)

    # Equaliser: five sliders, then band and function switches.
    text("GRAPHIC EQUALIZER", -0.125, 0.3135, 0.0062)
    for i, (hz, k) in enumerate(zip(("100", "330", "1K", "3.3K", "10K"), (0.72, 0.55, 0.38, 0.56, 0.8))):
        x = -0.178 + i * 0.0265
        printed((x - 0.0018, x + 0.0018), (0.249, 0.304), black)
        for j in range(7):
            z = 0.251 + j * 0.0085
            for a in (-1, 1):
                printed(sorted((x + a * 0.0045, x + a * 0.0085)), (z - 0.0004, z + 0.0004), ink)
        z = 0.253 + 0.047 * k
        F.append(box("slider", (x - 0.007, x + 0.007), (-0.1515, -0.138), (z - 0.0045, z + 0.0045), silver, 0.0012))
        F.append(box("slider-line", (x - 0.007, x + 0.007), (-0.1522, -0.151), (z - 0.0007, z + 0.0007), pink))
        text(hz, x, 0.2425, 0.0062)
    small = [(0.0165, 0.01), (0.0165, 0.013), (0.0135, 0.014), (0.013, 0.026), (0.0115, 0.028), (0, 0.0275)]
    for x, s, a in ((-0.02, "BASS", 25), (0.024, "TREBLE", -30), (0.068, "BALANCE", 0)):
        F.append(lathe("knob", small, chrome, (x, -0.128, 0.279), "-Y", 20))
        m = box("mark", (-0.0009, 0.0009), (-0.1566, -0.1554), (0.003, 0.0115), black)
        m.data.transform(Matrix.Translation((x, 0, 0.279)) @ Matrix.Rotation(math.radians(a), 4, "Y"))
        F.append(m)
        text(s, x, 0.2545, 0.006)
        text("MIN      MAX" if s != "BALANCE" else "L          R", x, 0.3015, 0.0048)
    # Volume, the big one.
    F.append(lathe("volume", [(0.034, 0.01), (0.034, 0.014), (0.0295, 0.0155), (0.0285, 0.0315), (0.026, 0.034), (0.022, 0.032), (0, 0.032)],
                   chrome, (0.146, -0.128, 0.266), "-Y", 36))
    m = box("mark", (-0.001, 0.001), (-0.1605, -0.1597), (0.008, 0.021), pink)
    m.data.transform(Matrix.Translation((0.146, 0, 0.266)) @ Matrix.Rotation(math.radians(40), 4, "Y"))
    F.append(m)
    for i in range(11):
        a = math.radians(225 - 27 * i)
        text(str(i), 0.146 + 0.0405 * math.cos(a), 0.266 + 0.0405 * math.sin(a), 0.0062)
    text("VOLUME", 0.146, 0.2255, 0.0065)

    # Cassette deck: a door with a window onto a tape.
    F.append(plate("tape-door", [rect(-0.188, 0.05, 0.068, 0.232, 0.007), rect(-0.162, 0.024, 0.098, 0.196, 0.006)], -0.147, -0.138, shell, 0.002))
    printed((-0.165, 0.027), (0.095, 0.2), black)
    printed((-0.15, 0.012), (0.108, 0.188), shell, -0.1395)
    printed((-0.144, 0.006), (0.12, 0.183), paper, -0.1396)
    printed((-0.144, 0.006), (0.15, 0.156), pink, -0.1397)
    printed((-0.144, 0.006), (0.143, 0.1478), teal, -0.1397)
    text("SIDE A   POOLSIDE MIX '88", -0.069, 0.1715, 0.0095, black, y=-0.1398)
    printed((-0.112, -0.026), (0.124, 0.148), black, -0.1399)
    for x in (-0.096, -0.042):
        F.append(lathe("reel", [(0.0105, 0.0), (0.0105, 0.004), (0.0065, 0.004), (0.0065, 0.001), (0, 0.001)], ink, (x, -0.1395, 0.136), "-Y", 18))
    text("COVE", -0.069, 0.2165, 0.0125, ink, y=-0.1475, shear=0.2)
    text("AUTO STOP   STEREO CASSETTE DECK", -0.069, 0.081, 0.0062, y=-0.1475)
    # Right of it: two level meters, lamps and the badge.
    for i, ch in enumerate("LR"):
        z = 0.188 - i * 0.038
        F.append(plate("meter", [rect(0.066, 0.186, z - 0.016, z + 0.016, 0.003), rect(0.07, 0.182, z - 0.012, z + 0.012, 0.002)],
                       -0.1435, -0.138, silver, 0.0012))
        printed((0.068, 0.184), (z - 0.014, z + 0.014), black)
        text(ch, 0.0755, z + 0.003, 0.0085)
        for j in range(12):
            x = 0.083 + j * 0.008
            printed((x, x + 0.006), (z - 0.002, z + 0.008), teal if j < 8 else pink, -0.1395)
        text("-20   -10    -5     0    +3 dB", 0.13, z - 0.0075, 0.0052)
    for x, s, c in ((0.08, "POWER", red), (0.108, "FM ST", teal), (0.136, "BATT", pink)):
        F.append(lathe("lamp", [(0.0042, 0.008), (0.0042, 0.013), (0.0025, 0.0148), (0, 0.015)], c, (x, -0.128, 0.115), "-Y", 12, 80))
        text(s, x, 0.104, 0.0055)
    F.append(box("band", (0.154, 0.186), (-0.1405, -0.138), (0.109, 0.119), black))
    F.append(box("band-tab", (0.16, 0.17), (-0.147, -0.1395), (0.1105, 0.1175), silver, 0.001))
    text("FUNCTION", 0.17, 0.104, 0.0055)
    text("CS-88", 0.0675, 0.084, 0.0165, pink, "LEFT", shear=0.2)
    text("STEREO RADIO CASSETTE RECORDER", 0.0675, 0.0705, 0.0061, ink, "LEFT")

    # Piano keys.
    names = ("REC", "PLAY", "REW", "F.FWD", "STOP", "PAUSE")
    for i, s in enumerate(names):
        x = -0.186 + i * 0.0405
        F.append(box("key", (x, x + 0.0375), (-0.157, -0.128), (0.021, 0.0445), red if i == 0 else silver, 0.0025, 2))
        text(s, x + 0.0188, 0.0535, 0.0066)
    F.append(plate("jacks", [rect(0.066, 0.188, 0.02, 0.058, 0.004)], -0.1405, -0.138, black, 0.001))
    for x, s in ((0.084, "PHONES"), (0.112, "MIC L"), (0.14, "MIC R"), (0.168, "LINE")):
        F.append(lathe("jack", [(0.0075, 0.002), (0.0075, 0.006), (0.0045, 0.006), (0.0042, 0.0038), (0, 0.0038)], chrome, (x, -0.1375, 0.036), "-Y", 14))
        text(s, x, 0.0515, 0.0054, y=-0.141)

    # Top: a ridge the handle folds against, and the antenna along the back.
    BODY.append(box("ridge", (-0.13, 0.13), (-0.03, 0.05), (H - 0.002, H + 0.006), panel, 0.003))
    # Back: battery door, sockets, a rating plate (all but the plate in print).
    printed((-0.15, 0.15), (0.04, 0.19), panel, 0.1628, True)
    printed((-0.143, 0.143), (0.047, 0.183), shell, 0.163, True)
    text("BATTERIES  D x 8", 0, 0.07, 0.016, ink, y=0.1632, back=True)
    printed((-0.15, 0.15), (0.215, 0.265), black, 0.1628, True)
    for x, c in ((-0.11, red), (-0.08, ink), (-0.04, red), (-0.01, ink)):
        BACKPRINT.append(lathe("rca", [(0.009, 0), (0.009, 0.001), (0, 0.001)], c, (x, 0.163, 0.24), "Y", 16))
    text("COVE CS-88  DC 12V", 0, 0.3, 0.015, ink, y=0.1632, back=True)

    # Handle and antenna: plain colours, from the swatches.
    for s in (-1, 1):
        PLAIN.append(box("post", tuple(sorted((s * 0.168, s * 0.184))), (-0.012, 0.012), (0.375, 0.478), chrome, 0.003))
        PLAIN.append(lathe("pivot", [(0.017, 0), (0.017, 0.006), (0.013, 0.009), (0, 0.009)], silver, (s * 0.176, -0.012, H + 0.012), "-Y", 18))
    PLAIN.append(box("grip", (-0.19, 0.19), (-0.016, 0.016), (0.463, 0.487), silver, 0.006, 2))
    PLAIN.append(box("grip-pad", (-0.12, 0.12), (-0.0172, 0.0172), (0.461, 0.4815), rubber, 0.005, 2))
    PLAIN.append(lathe("antenna", [(0, 0), (0.0045, 0), (0.0045, 0.12), (0.0036, 0.121), (0.0036, 0.25), (0.0028, 0.251), (0.0028, 0.37), (0.0055, 0.371),
                                   (0.0055, 0.382), (0, 0.383)], chrome, (0.06, 0.125, H + 0.007), "X", 10))
    PLAIN.append(box("antenna-base", (0.045, 0.07), (0.113, 0.137), (H - 0.002, H + 0.013), panel, 0.003))
    PLAIN.append(box("antenna-clip", (0.36, 0.372), (0.117, 0.133), (H - 0.002, H + 0.006), panel))
    for x in (-0.42, 0.42):
        for y in (-0.09, 0.12):
            PLAIN.append(lathe("foot", [(0.014, 0), (0.016, 0.003), (0.016, 0.009)], rubber, (x, y, 0), "Z", 12))

    front, body, plain = join("Front", F), join("Cabinet", BODY), join("Plain", PLAIN)
    photograph("boombox", BOOMBOX_ATLAS, (0.996, 0.4, -0.162, 0.162), front, body, plain, PRINT, BACKPRINT)
    for o in PRINT + BACKPRINT:
        bpy.data.objects.remove(o)
    ob = join("Boombox", [front, body, plain])
    mat = atlas_material("Boombox", "boombox")
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    for p in ob.data.polygons:
        p.material_index = 0
    fit([ob], SIZE["boombox"])
    return [ob]


def atlas_material(name, images):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    N, L = mat.node_tree.nodes, mat.node_tree.links
    b = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images[images + "-color"]
    L.new(t.outputs["Color"], b.inputs["Base Color"])
    t = N.new("ShaderNodeTexImage")
    t.image = bpy.data.images[images + "-mr"]
    sep = N.new("ShaderNodeSeparateColor")
    L.new(t.outputs["Color"], sep.inputs[0])
    L.new(sep.outputs["Green"], b.inputs["Roughness"])
    L.new(sep.outputs["Blue"], b.inputs["Metallic"])
    return mat


def photograph(name, atlas_map, size, front, body, plain, prints, backprints, reach=0.035):
    """Takes the pictures and sets the UVs. size: width, height, y0, y1."""
    import numpy as np
    W, H, Y0, Y1 = size
    D, YC = Y1 - Y0, (Y0 + Y1) / 2
    ATLAS, FRONT, BACK, TOP, SIDE, SWATCH = (atlas_map[k] for k in ("size", "front", "back", "top", "side", "swatch"))
    s = bpy.context.scene
    cycles(48)
    s.render.film_transparent = False
    s.render.filter_size = 1.0
    s.world = s.world or bpy.data.worlds.new("w")
    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.03, 0.03, 0.035, 1)
    cam = link(bpy.data.objects.new("cam", bpy.data.cameras.new("cam")))
    cam.data.type = "ORTHO"
    s.camera = cam
    mats = [m for m in bpy.data.materials if "color" in m]

    def paint(kind):
        for m in mats:
            nt = m.node_tree
            for n in [n for n in nt.nodes if n.type in ("EMISSION", "AMBIENT_OCCLUSION", "MIX")]:
                nt.nodes.remove(n)
            em = nt.nodes.new("ShaderNodeEmission")
            if kind == "color":
                ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
                ao.inputs["Distance"].default_value = reach
                ao.samples = 8
                mix = nt.nodes.new("ShaderNodeMix")
                mix.data_type = "RGBA"
                c = m["color"]
                mix.inputs["A"].default_value = (*[v * 0.25 for v in c], 1)
                mix.inputs["B"].default_value = (*c, 1)
                nt.links.new(ao.outputs["AO"], mix.inputs["Factor"])
                nt.links.new(mix.outputs["Result"], em.inputs["Color"])
            else:
                em.inputs["Color"].default_value = (1, m["rough"], m["metal"], 1)
            nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs["Surface"])

    views = {  # region: (camera position, looking along, width in metres, objects shown)
        FRONT: ((0, -3, H / 2), (math.pi / 2, 0, 0), W, [front, body, *prints]),
        BACK: ((0, 3, H / 2), (math.pi / 2, 0, math.pi), W, [body, *backprints]),
        TOP: ((0, YC, 3), (0, 0, 0), W, [body]),
        SIDE: ((3, YC, H / 2), (math.pi / 2, 0, math.pi / 2), D, [body]),
    }
    everything = [front, body, plain, *prints, *backprints]
    for kind in ("color", "mr"):
        paint(kind)
        s.view_settings.view_transform = "Standard" if kind == "color" else "Raw"
        s.cycles.samples = 48 if kind == "color" else 8
        atlas = np.zeros((ATLAS[1], ATLAS[0], 4), np.float32)
        atlas[..., 3] = 1
        for (x, y, w, h), (pos, rot, width, show) in views.items():
            for o in everything:
                o.hide_render = o not in show
            cam.location, cam.rotation_euler = pos, rot
            cam.data.ortho_scale = width if w >= h else width * h / w
            s.render.resolution_x, s.render.resolution_y = w, h
            s.render.filepath = os.path.join(OUT, f"tmp-{name}-{kind}.png")
            bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(s.render.filepath, check_existing=False)
            im.colorspace_settings.name = "Non-Color"
            atlas[y:y + h, x:x + w] = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
            bpy.data.images.remove(im)
            os.remove(s.render.filepath)
        x, y, w, h = SWATCH
        for i, m in enumerate(plain.data.materials):
            c = m["color"] if kind == "color" else (1, m["rough"], m["metal"])
            if kind == "color":
                c = [1.055 * v ** (1 / 2.4) - 0.055 if v > 0.0031308 else v * 12.92 for v in c]
            atlas[y:y + h, x + i * w:x + (i + 1) * w, :3] = c
        img = bpy.data.images.new(f"{name}-{kind}", *ATLAS)
        if kind == "mr":
            img.colorspace_settings.name = "Non-Color"
        img.pixels[:] = atlas.ravel()
        if kind == "mr":
            img.scale(ATLAS[0] // 2, ATLAS[1] // 2)
        img.filepath_raw = os.path.join(OUT, f"{name}-{kind}.png")
        img.file_format = "PNG"
        img.save()
        img.pack()
    bpy.data.objects.remove(cam)
    for m in mats:
        nt = m.node_tree
        nt.links.new(nt.nodes["Principled BSDF"].outputs[0], nt.nodes["Material Output"].inputs["Surface"])

    # UVs: the front by projection (knob sides stretch their rims' colours),
    # the cabinet by whichever way each face looks, the rest from swatches.
    def put(ob, rule):
        uv = ob.data.uv_layers.new(name="UVMap") if not ob.data.uv_layers else ob.data.uv_layers[0]
        uv.name = "UVMap"
        for p in ob.data.polygons:
            for li in p.loop_indices:
                (x, y, w, h), a, b = rule(p, ob.data.vertices[ob.data.loops[li].vertex_index].co)
                a, b = min(max(a, 0.004), 0.996), min(max(b, 0.004), 0.996)
                uv.data[li].uv = ((x + a * w) / ATLAS[0], (y + b * h) / ATLAS[1])

    def scale(region, width):
        return width * region[3] / region[2]

    def cabinet(p, v):
        n = p.normal
        if abs(n.x) > 0.6:
            return SIDE, 0.5 + (v.y - YC) / D, 0.5 + (v.z - H / 2) / scale(SIDE, D)
        if n.z > 0.5:
            return TOP, 0.5 + v.x / W, 0.5 + (v.y - YC) / scale(TOP, W)
        if n.y > 0.5:
            return BACK, 0.5 - v.x / W, 0.5 + (v.z - H / 2) / scale(BACK, W)
        return FRONT, 0.5 + v.x / W, 0.5 + (v.z - H / 2) / scale(FRONT, W)
    put(front, lambda p, v: (FRONT, 0.5 + v.x / W, 0.5 + (v.z - H / 2) / scale(FRONT, W)))
    put(body, cabinet)
    x, y, w, h = SWATCH
    put(plain, lambda p, v: ((x + p.material_index * w, y, w, h), 0.5, 0.5))


# ── Televisions ─────────────────────────────────────────────────────────────

def tv(design):
    """A television, 1.5 m wide (the worlds scale it). "dial": a seventies set
    with channel dials and a speaker beside the tube. "button": an eighties one
    with the tube in the middle and push buttons under it.

    Exported as Body (tinted in the game), Trim, Screen (the game puts the
    picture on it; its UVs run 0 to 1), Lamp and Antenna (carts only)."""
    body = material("body", (0.82, 0.82, 0.82), 0.55)
    dark = material("dark", (0.03, 0.03, 0.036), 0.5)
    mask = material("mask", (0.008, 0.008, 0.01), 0.6)
    chrome = material("chrome", (0.62, 0.61, 0.63), 0.25, 0.6)
    silver = material("silver", (0.33, 0.33, 0.36), 0.4, 0.4)
    ink = material("ink", (0.72, 0.7, 0.72), 0.5)
    pink = material("pink", (0.9, 0.16, 0.42), 0.45)
    teal = material("teal", (0.1, 0.66, 0.7), 0.45)
    amber = material("amber", (0.95, 0.42, 0.1), 0.45)
    F, C, PRINT, BACKPRINT = [], [], [], []

    def text(s, x, z, size, mat=ink, align="CENTER", y=-0.33, back=False, shear=0.0):
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y, cu.shear = s, size, align, "CENTER", shear
        ob = link(bpy.data.objects.new("t", cu))
        ob.matrix_world = Matrix.Translation((x, y, z)) @ (Matrix.Rotation(math.pi, 4, "Z") if back else Matrix()) @ Matrix.Rotation(math.pi / 2, 4, "X")
        cu.materials.append(mat)
        (BACKPRINT if back else PRINT).append(ob)

    def at(loop, y):
        return [(x, y, z) for x, z in loop]

    dial = design == "dial"
    # The tube's opening: centre, half width, half height, corner radius.
    cx, cz, hw, hh, r = (-0.15, 0.6, 0.53, 0.415, 0.09) if dial else (0, 0.63, 0.555, 0.425, 0.075)

    def tube(inset, bow=0.012, n=8):
        """The opening's outline, its sides bowed a little like a real tube."""
        w, h = hw - inset, hh - inset
        out = []
        for a, b in rect(-w, w, -h, h, max(r - inset, 0.03), n):
            out.append((a, b))
        # Split the straight sides, so that they can bow.
        dense = []
        for (a, b), (c, d) in zip(out, out[1:] + out[:1]):
            k = 8 if math.hypot(c - a, d - b) > 0.2 else 1
            dense += [(a + (c - a) * i / k, b + (d - b) * i / k) for i in range(k)]
        return [(cx + a * (1 + bow * (1 - (b / h) ** 2)), cz + b * (1 + bow * (1 - (a / w) ** 2))) for a, b in dense]

    # Cabinet, then the back: a moulded hump tapering over the neck.
    C.append(box("cabinet", (-0.75, 0.75), (-0.27, 0.3), (0.018, 1.12), body, 0.035, 3))
    hump = [(0.29, 0.69, 0.06, 1.06), (0.34, 0.675, 0.075, 1.045), (0.36, 0.62, 0.1, 1.0), (0.52, 0.5, 0.14, 0.9), (0.56, 0.44, 0.17, 0.86),
            (0.645, 0.4, 0.2, 0.82), (0.661, 0.37, 0.225, 0.795)]
    C.append(loft("hump", [at(rect(-w, w, a, b, 0.06, 4), y) for y, w, a, b in hump], body, 50, (False, True)))
    for i in range(9):  # vents, down the hump's shoulders and across its top
        y = 0.385 + i * 0.0155
        k = (y - 0.36) / 0.16
        w, a, b = 0.62 - 0.12 * k, 0.1 + 0.04 * k, 1.0 - 0.1 * k
        for s in (-1, 1):
            C.append(box("vent", tuple(sorted((s * (w - 0.004), s * (w + 0.0035)))), (y - 0.0035, y + 0.0035), (a + 0.14, b - 0.14), dark))
        C.append(box("vent", (-w + 0.12, w - 0.12), (y - 0.0035, y + 0.0035), (b - 0.004, b + 0.0035), dark))
    for i in range(12):
        BACKPRINT.append(box("vent", (-0.26, 0.26), (0.661, 0.6625), (0.55 + i * 0.017, 0.558 + i * 0.017), dark))
    BACKPRINT.append(box("plate", (-0.3, -0.02), (0.661, 0.6625), (0.27, 0.42), silver))
    text("COVE ELECTRIC", -0.16, 0.39, 0.024, dark, y=0.664, back=True)
    text("MODEL " + ("CT-74" if dial else "CT-86"), -0.16, 0.345, 0.02, dark, y=0.664, back=True)
    text("MADE BY THE SEA", -0.16, 0.302, 0.016, dark, y=0.664, back=True)
    for x in (0.1, 0.17, 0.24):
        BACKPRINT.append(lathe("socket", [(0.022, 0), (0.022, 0.002), (0.013, 0.002), (0, 0.002)], chrome, (x, 0.662, 0.34), "Y", 20))
    for x in (-0.6, 0.6):
        for y in (-0.2, 0.22):
            C.append(lathe("foot", [(0, 0), (0.035, 0), (0.04, 0.006), (0.04, 0.03)], dark, (x, y, 0), "Z", 14))

    # The front moulding, open for the tube, and the tube's surround: a bright
    # bead, then a black mask stepping down to the glass.
    F.append(plate("front", [rect(-0.735, 0.735, 0.032, 1.106, 0.045, 5), tube(-0.02, 0.01)], -0.32, -0.262, body, 0.012, 3))
    F.append(loft("bead", [at(tube(-0.022), -0.317), at(tube(-0.017), -0.3255), at(tube(-0.009), -0.3255), at(tube(-0.004), -0.314)], chrome, 60))
    F.append(loft("mask", [at(tube(-0.006), -0.317), at(tube(0.004), -0.31), at(tube(0.022), -0.284), at(tube(0.026), -0.282), at(tube(0.042), -0.262)],
                  mask, 50))
    # The glass, bulging out towards the viewer.
    edge = tube(0.034)
    w, h = max(x for x, _ in edge) - cx, max(z for _, z in edge) - cz
    rings = 9
    vs, fs, n = [], [], len(edge)
    for k in range(rings):
        t = 1 - k / rings
        for x, z in edge:
            a, b = (x - cx) * t, (z - cz) * t
            vs.append((cx + a, -0.268 - 0.04 * (1 - 0.5 * ((a / w) ** 2 + (b / h) ** 2)), cz + b))
    vs.append((cx, -0.308, cz))
    for k in range(rings - 1):
        fs += [(k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j) for j in range(n)]
    fs += [((rings - 1) * n + j, (rings - 1) * n + (j + 1) % n, rings * n) for j in range(n)]
    screen = mesh("Screen", vs, fs, material("Screen", (0.01, 0.01, 0.012), 0.1), 80)
    if screen.data.polygons[0].normal.y > 0:
        screen.data.flip_normals()
    uv = screen.data.uv_layers.new(name="UVMap")
    for li, loop in enumerate(screen.data.loops):
        x, _, z = screen.data.vertices[loop.vertex_index].co
        # Upside down, because glTF's v runs down and the game's picture's up.
        uv.data[li].uv = (0.5 + (x - cx) / (2 * w), 0.5 - (z - cz) / (2 * h))

    def knob(x, z, R, mat, depth=0.03, angle=0, mark=pink, n=28):
        F.append(lathe("knob", [(R * 1.18, 0), (R * 1.18, 0.006), (R * 1.02, 0.009), (R, depth * 0.85), (R * 0.93, depth), (R * 0.8, depth * 0.93),
                                (0, depth * 0.93)], mat, (x, -0.328, z), "-Y", n))
        m = box("mark", (-R * 0.05, R * 0.05), (-0.328 - depth * 0.99, -0.328 - depth * 0.9), (R * 0.3, R * 0.88), mark)
        m.data.transform(Matrix.Translation((x, 0, z)) @ Matrix.Rotation(math.radians(angle), 4, "Y"))
        F.append(m)

    if dial:
        # A dark control panel in a bright edge.
        x0, x1, mid = 0.44, 0.7, 0.57
        F.append(plate("panel-edge", [rect(x0 - 0.008, x1 + 0.008, 0.112, 1.04, 0.022, 4), rect(x0, x1, 0.12, 1.032, 0.016, 4)], -0.328, -0.31, chrome, 0.002))
        F.append(plate("panel", [rect(x0 - 0.002, x1 + 0.002, 0.118, 1.034, 0.016, 4)], -0.3245, -0.31, dark))
        y = -0.3255
        for z, name, vals, tuned in ((0.905, "VHF", "2 3 4 5 6 7 8 9 10 11 12 13", 1), (0.675, "UHF", "14 20 26 32 38 44 50 56 62 68 74 83", 10)):
            v = vals.split()
            turn = 360 * tuned / len(v)
            for i, t in enumerate(v):
                a = math.radians(90 - 360 * i / len(v))
                text(t, mid + 0.0925 * math.cos(a), z + 0.0925 * math.sin(a), 0.017, pink if i == tuned else ink, y=y)
            knob(mid, z, 0.062, silver, 0.034, turn)
            # A finger bar across the dial.
            m = box("bar", (-0.011, 0.011), (-0.379, -0.355), (-0.05, 0.05), chrome, 0.004, 2)
            m.data.transform(Matrix.Translation((mid, 0, z)) @ Matrix.Rotation(math.radians(turn), 4, "Y"))
            F.append(m)
            text(name, x0 + 0.033, z + 0.108, 0.017, teal, y=y)
        for x, t, a in ((0.485, "VOL", 40), (0.57, "BRIGHT", -20), (0.655, "COLOR", 10)):
            knob(x, 0.505, 0.022, chrome, 0.022, a, pink, 18)
            text(t, x, 0.463, 0.0135, y=y)
        for i in range(13):  # speaker
            z = 0.185 + i * 0.0195
            F.append(box("slat", (x0 + 0.018, x1 - 0.018), (-0.3335, -0.32), (z, z + 0.0085), silver, 0.0015))
        lamp = (0.665, 0.1475)
        text("POWER", 0.615, 0.1475, 0.0135, y=y)
        F.append(box("switch", (0.47, 0.53), (-0.336, -0.32), (0.1365, 0.1585), chrome, 0.003))
        text("COVE", -0.6, 0.104, 0.044, dark, "LEFT", -0.3215, shear=0.2)
        text("SOLID STATE COLOR", 0.31, 0.1, 0.02, dark, "RIGHT", -0.3215)
        for i, m in enumerate((pink, amber, teal)):
            PRINT.append(box("stripe", (-0.45, -0.3), (-0.3215, -0.319), (0.112 - i * 0.012, 0.12 - i * 0.012), m))
    else:
        # Speakers down both sides, and a strip of buttons along the bottom.
        for s in (-1, 1):
            for i in range(27):
                z = 0.215 + i * 0.031
                F.append(box("slot", tuple(sorted((s * 0.612, s * 0.7))), (-0.3215, -0.315), (z, z + 0.013), dark, 0.0012))
        F.append(plate("strip-edge", [rect(-0.706, 0.706, 0.052, 0.158, 0.016, 4), rect(-0.7, 0.7, 0.058, 0.152, 0.011, 4)], -0.327, -0.31, chrome, 0.0015))
        F.append(plate("strip", [rect(-0.702, 0.702, 0.056, 0.154, 0.012, 4)], -0.324, -0.31, dark))
        y = -0.325
        text("COVE", -0.67, 0.112, 0.042, ink, "LEFT", y, shear=0.2)
        text("STEREO MONITOR", -0.668, 0.077, 0.0145, ink, "LEFT", y)
        PRINT.append(box("display", (-0.42, -0.29), (y, -0.323), (0.074, 0.138), mask))
        text("CH 88", -0.355, 0.106, 0.034, amber, y=y - 0.001)
        for i in range(8):
            x = -0.245 + i * 0.056
            F.append(box("button", (x, x + 0.045), (-0.337, -0.32), (0.094, 0.134), silver, 0.004, 2))
            text(str(i + 1), x + 0.0225, 0.0775, 0.0155, y=y)
        for x, t in ((0.232, "VOL -"), (0.288, "VOL +")):
            F.append(box("button", (x, x + 0.045), (-0.337, -0.32), (0.094, 0.134), chrome, 0.004, 2))
            text(t, x + 0.0225, 0.0775, 0.0135, y=y)
        for x, m in ((0.388, amber), (0.424, ink), (0.46, pink)):
            F.append(lathe("jack", [(0.0135, 0), (0.0135, 0.004), (0.008, 0.004), (0.0075, 0.001), (0, 0.001)], m, (x, -0.324, 0.114), "-Y", 18))
        text("VIDEO  AUDIO", 0.424, 0.0775, 0.0135, y=y)
        F.append(lathe("power", [(0.03, 0), (0.03, 0.005), (0.025, 0.006), (0.0245, 0.017), (0.022, 0.02), (0, 0.019)], chrome, (0.64, -0.324, 0.107), "-Y", 28))
        lamp = (0.578, 0.114)
        text("POWER", 0.578, 0.0775, 0.0135, y=y)

    glow = lathe("Lamp", [(0.012, 0), (0.012, 0.005), (0.008, 0.009), (0, 0.0105)], material("Lamp", (0.9, 0.1, 0.06), 0.4),
                 (lamp[0], -0.3235, lamp[1]), "-Y", 16, 80)

    # Rabbit ears, for a set that stands on its own.
    metal, base = material("AntennaMetal", (0.62, 0.61, 0.63), 0.25, 0.6), material("AntennaBase", (0.03, 0.03, 0.036), 0.5)
    A = [lathe("base", [(0, 0), (0.12, 0), (0.12, 0.012), (0.095, 0.034), (0.05, 0.048), (0, 0.05)], base, (0.05, 0.1, 1.118), "Z", 28)]
    for s, lean, back, length in ((-1, 34, 8, 0.8), (1, 27, -5, 0.88)):
        rod = lathe("rod", [(0, 0), (0.0085, 0), (0.0085, length * 0.42), (0.0065, length * 0.425), (0.0065, length * 0.74), (0.0045, length * 0.745),
                            (0.0045, length), (0.011, length + 0.004), (0.011, length + 0.02), (0, length + 0.026)], metal, (0, 0, 0), "Z", 10)
        rod.data.transform(Matrix.Translation((0.05 + s * 0.03, 0.1, 1.155)) @ Matrix.Rotation(math.radians(s * lean), 4, "Y")
                           @ Matrix.Rotation(math.radians(back), 4, "X"))
        A += [rod, lathe("ball", [(0, -0.019), (0.013, -0.013), (0.019, 0), (0.013, 0.013), (0, 0.019)], metal, (0.05 + s * 0.03, 0.1, 1.16), "Z", 14, 80)]
    antenna = join("Antenna", A)

    front, cabinet = join("Front", F), join("Cabinet", C)
    empty = box("Plain", (0, 0.001), (0, 0.001), (0.5, 0.501), body)
    for o in (screen, glow, antenna):
        o.hide_render = True
    name = "tv-" + design
    photograph(name, TV_ATLAS, (1.5, 1.12, -0.32, 0.661), front, cabinet, empty, PRINT, BACKPRINT, 0.06)
    for o in [*PRINT, *BACKPRINT, empty]:
        bpy.data.objects.remove(o)
    ob = join("Set", [front, cabinet])
    paint = atlas_material("Set", name)
    slots = [m.name for m in ob.data.materials]
    isbody = [slots[p.material_index] == "body" for p in ob.data.polygons]
    ob.data.materials.clear()
    for part in ("Body", "Trim"):  # told apart by material only to split them
        ob.data.materials.append(bpy.data.materials.new(part))
    for p, b in zip(ob.data.polygons, isbody):
        p.material_index = 0 if b else 1
    select([ob])
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="MATERIAL")
    bpy.ops.object.mode_set(mode="OBJECT")
    out = [screen, glow, antenna]
    for o in bpy.context.selected_objects:
        o.name = o.data.name = next(o.data.materials[p.material_index].name for p in o.data.polygons)
        o.data.materials.clear()
        o.data.materials.append(paint)
        out.append(o)
    return out


# ── The Agora's doors ───────────────────────────────────────────────────────

def mall_door():
    """The mall's entrance: bronze double doors under a transom light, with
    brass inlays, reeded kick plates and, for pull handles, the two halves of
    a setting sun. The same from both sides."""
    bronze = material("Bronze", (0.1, 0.07, 0.05), 0.4, 0.4)
    brass = material("Brass", (0.65, 0.42, 0.18), 0.3, 0.5)
    seal = material("Seal", (0.012, 0.012, 0.014), 0.8)
    glass = material("Glass", (0.6, 0.75, 0.83), 0.05, 0, 0.2)
    B, M, S, G = [], [], [], []
    T = 2.5  # the transom's middle

    # Outer frame in three steps, with a brass inlay on each face.
    B.append(plate("frame", [rect(-1.15, 1.15, 0, 3.2), rect(-1.072, 1.072, 0.02, 3.122)], -0.1, 0.1, bronze, 0.01, 3))
    B.append(plate("step", [rect(-1.08, 1.08, 0.01, 3.13), rect(-1.052, 1.052, 0.03, 3.102)], -0.075, 0.075, bronze, 0.006, 2))
    for f in (-1, 1):
        y = tuple(sorted((f * 0.096, f * 0.1035)))
        M.append(plate("inlay", [rect(-1.116, 1.116, 0.034, 3.166), rect(-1.108, 1.108, 0.042, 3.158)], *y, brass, 0.0015))
        # Corner blocks: a square boss with a round one on it.
        for x in (-1.112, 1.112):
            z = 3.162
            M.append(box("boss", (x - 0.03, x + 0.03), tuple(sorted((f * 0.09, f * 0.109))), (z - 0.03, z + 0.03), brass, 0.004, 2))
            M.append(lathe("stud", [(0.02, 0), (0.019, 0.005), (0.012, 0.009), (0, 0.0105)], brass, (x, f * 0.1085, z), "-Y" if f < 0 else "Y", 20, 60))
    # Transom bar, reeded like the kick plates.
    B.append(box("bar", (-1.06, 1.06), (-0.082, 0.082), (T - 0.05, T + 0.05), bronze, 0.008, 2))
    for f in (-1, 1):
        for i in range(3):
            z = T - 0.022 + i * 0.022
            M.append(box("reed", (-1.05, 1.05), tuple(sorted((f * 0.078, f * 0.089))), (z - 0.006, z + 0.006), brass, 0.0045, 2))
    # Transom light: a slim sash.
    B.append(plate("sash", [rect(-1.055, 1.055, T + 0.045, 3.105), rect(-1.022, 1.022, T + 0.078, 3.072)], -0.04, 0.04, bronze, 0.006, 2))
    S.append(plate("gasket", [rect(-1.026, 1.026, T + 0.074, 3.076), rect(-1.016, 1.016, T + 0.084, 3.066)], -0.03, 0.03, seal))
    # Threshold.
    M.append(box("sill", (-1.07, 1.07), (-0.1, 0.1), (0, 0.016), brass, 0.005))
    for i in range(7):
        y = -0.066 + i * 0.022
        M.append(box("rib", (-1.05, 1.05), (y - 0.004, y + 0.004), (0.012, 0.021), brass, 0.002))

    sun_z, R = 1.06, 0.265
    for s in (-1, 1):
        def x(a, b):
            return tuple(sorted((s * a, s * b)))
        a0, a1 = x(0.004, 1.048)
        g0, g1 = x(0.078, 0.978)
        # Leaf: stiles and rails, gasket, brass bead.
        B.append(plate("leaf", [rect(a0, a1, 0.026, T - 0.054), rect(g0, g1, 0.31, T - 0.14)], -0.036, 0.036, bronze, 0.007, 2))
        S.append(plate("gasket", [rect(g0 - 0.004, g1 + 0.004, 0.306, T - 0.136), rect(g0 + 0.009, g1 - 0.009, 0.319, T - 0.149)], -0.028, 0.028, seal))
        S.append(box("brush", x(0.0005, 0.006), (-0.02, 0.02), (0.03, T - 0.06), seal))
        for f in (-1, 1):
            def y(a, b):
                return tuple(sorted((f * a, f * b)))
            ax = "-Y" if f < 0 else "Y"
            M.append(plate("bead", [rect(g0 - 0.018, g1 + 0.018, 0.292, T - 0.122), rect(g0 - 0.011, g1 + 0.011, 0.299, T - 0.129)], *y(0.033, 0.0395), brass, 0.0015))
            # Kick plate: brass, reeded, with a screw in each corner.
            k0, k1 = x(0.06, 0.995)
            M.append(plate("kick", [rect(k0, k1, 0.05, 0.272, 0.006, 2)], *y(0.034, 0.041), brass, 0.002))
            for i in range(6):
                z = 0.091 + i * 0.028
                M.append(box("reed", (k0 + 0.045, k1 - 0.045), y(0.038, 0.0505), (z - 0.0085, z + 0.0085), brass, 0.006, 2))
            for px in (k0 + 0.022, k1 - 0.022):
                for pz in (0.072, 0.25):
                    M.append(lathe("screw", [(0.007, 0), (0.0065, 0.002), (0, 0.003)], bronze, (px, f * 0.041, pz), ax, 10))
            # Pull handle: half a sun. A rim, and bands that thicken downwards.
            def arc(r):
                return [(s * (0.016 + r * math.sin(math.pi * i / 20)), sun_z - r * math.cos(math.pi * i / 20)) for i in range(21)]
            M.append(plate("sun-rim", [arc(R) + arc(R - 0.026)[::-1]], *y(0.105, 0.13), brass, 0.006, 3))
            M.append(box("sun-edge", x(0.016, 0.04), y(0.105, 0.13), (sun_z - R + 0.003, sun_z + R - 0.003), brass, 0.006, 3))
            z = sun_z + R - 0.052
            for i in range(9):
                t = 0.011 + i * 0.0032
                top, bot = z, z - t
                far = max(abs(top - sun_z), abs(bot - sun_z))
                reach = math.sqrt(max(0, (R - 0.02) ** 2 - far ** 2))
                if reach > 0.03:
                    M.append(box("ray", x(0.03, 0.016 + reach), y(0.11, 0.125), (bot, top), brass, 0.003, 2))
                z = bot - (0.031 - i * 0.0012)
            for pz in (sun_z - R * 0.8, sun_z + R * 0.8):
                M.append(lathe("post", [(0.019, 0), (0.019, 0.006), (0.0115, 0.011), (0.0105, 0.082)], brass, (s * 0.041, f * 0.034, pz), ax, 16))
            # Lock, above the sun; pivots at the outer corners.
            if s > 0:
                M.append(lathe("lock", [(0.02, 0), (0.02, 0.006), (0.016, 0.009), (0.007, 0.009), (0.006, 0.005), (0, 0.005)], brass, (0.041, f * 0.036, 1.43), ax, 20))
            for pz in ((0.03, 0.12), (T - 0.15, T - 0.06)):
                M.append(box("pivot", x(1.0, 1.05), y(0.034, 0.05), pz, brass, 0.005, 2))
            G.append(mesh("glass", [(g0, f * 0.02, 0.31), (g1, f * 0.02, 0.31), (g1, f * 0.02, T - 0.14), (g0, f * 0.02, T - 0.14)], [(0, 1, 2, 3)], glass))
    for f in (-1, 1):
        G.append(mesh("glass", [(-1.022, f * 0.02, T + 0.078), (1.022, f * 0.02, T + 0.078), (1.022, f * 0.02, 3.072), (-1.022, f * 0.02, 3.072)], [(0, 1, 2, 3)], glass))
    parts = [join("Bronze", B), join("Brass", M), join("Seal", S), join("Glass", G)]
    for p, m in zip(parts, (bronze, brass, seal, glass)):
        p.data.materials.clear()
        p.data.materials.append(m)
    fit(parts, SIZE["mall-door"])
    return parts


# ── Export ──────────────────────────────────────────────────────────────────

for name, build in (("door", door), ("chair", chair), ("table", table), ("boombox", boombox),
                    ("tv-dial", lambda: tv("dial")), ("tv-button", lambda: tv("button")), ("mall-door", mall_door)):
    if ONLY and name not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obs = build()
    print("TRIS", name, sum(len(p.vertices) - 2 for o in obs for p in o.data.polygons))
    select(obs)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f"{name}.glb"), use_selection=True, export_yup=True,
                              export_image_format="AUTO", export_apply=True)
