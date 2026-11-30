"""PRIME 3D — builds every 3D asset of the game with Blender (bpy).
Run:  python build_assets.py <out_dir>      (needs `pip install bpy`)
Outputs: arena.glb, card.glb, preview_arena.png
All art is procedural/original (no third-party or card-publisher artwork)."""
import bpy, bmesh, sys, os, math, random
from mathutils import Vector

OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else "../assets")
os.makedirs(OUT, exist_ok=True)
random.seed(7)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def emissive(name, rgb, strength=4.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    n = m.node_tree.nodes; n.clear()
    out = n.new("ShaderNodeOutputMaterial"); em = n.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*rgb, 1); em.inputs["Strength"].default_value = strength
    m.node_tree.links.new(em.outputs[0], out.inputs[0]); return m

def pbr(name, rgb, metal=0.0, rough=0.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    return m

def add(obj, mat, name, parent=None):
    obj.name = name
    obj.data.materials.clear(); obj.data.materials.append(mat)
    if parent: obj.parent = parent
    return obj

def box(name, size, loc, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object; o.scale = size; return add(o, mat, name)

def build_arena():
    reset()
    dark = pbr("steel", (0.04, 0.05, 0.07), 0.9, 0.35)
    tableM = pbr("table", (0.09, 0.12, 0.17), 0.5, 0.3)
    cyan = emissive("neon_cyan", (0.05, 0.75, 1.0), 2.2)
    mag = emissive("neon_magenta", (1.0, 0.05, 0.5), 2.2)
    amber = emissive("neon_amber", (1.0, 0.55, 0.05), 2.0)
    # floor + table (7 x 4.4 play surface, matching a 2-row board per side)
    bpy.ops.mesh.primitive_cylinder_add(radius=22, depth=0.2, location=(0, 0, -0.6), vertices=64)
    add(bpy.context.active_object, dark, "Floor")
    box("Table", (8.4, 5.6, 0.3), (0, 0, -0.15), tableM)
    # neon rim + centre line + two player zones
    for sx, mat in ((1, cyan), (-1, mag)):
        box(f"Rim_{'p' if sx>0 else 'e'}", (8.5, 0.06, 0.06), (0, sx * -2.82, 0.02), mat)
    box("Rim_l", (0.06, 5.7, 0.06), (-4.22, 0, 0.02), cyan); box("Rim_r", (0.06, 5.7, 0.06), (4.22, 0, 0.02), mag)
    box("CentreLine", (8.0, 0.03, 0.01), (0, 0, 0.005), amber)
    for i, (z, mat) in enumerate(((-1.35, cyan), (1.35, mag))):   # field zones
        box(f"Zone{i}", (7.4, 0.02, 0.012), (0, z + (1.1 if z < 0 else -1.1), 0.006), mat)
    # skyline: emissive-window towers around the arena
    wins = [emissive(f"win{i}", c, 1.3) for i, c in enumerate([(0.1, 0.8, 1), (1, 0.15, 0.6), (1, 0.6, 0.1)])]
    for k in range(80):
        a = random.uniform(math.radians(200), math.radians(340)) if k < 52 else random.uniform(0, math.tau); r = random.uniform(9, 15) if k < 52 else random.uniform(14, 22)
        h = random.uniform(5, 20); w = random.uniform(1.2, 2.8)
        box(f"Tower{k}", (w, w, h), (math.cos(a) * r, math.sin(a) * r, h / 2 - 0.6), dark)
        for j in range(random.randint(4, 9)):    # lit window bands
            box(f"Band{k}_{j}", (w * 1.02, w * 1.02, 0.12), (math.cos(a) * r, math.sin(a) * r, random.uniform(0.5, h - 1)), random.choice(wins))
    # lighting
    for name, loc, col, e in (("L_cyan", (-6, -5, 6), (0.2, 0.8, 1), 900), ("L_mag", (6, 5, 6), (1, 0.2, 0.6), 900), ("L_top", (0, 0, 9), (1, 0.95, 0.9), 700)):
        bpy.ops.object.light_add(type="POINT", location=loc); l = bpy.context.active_object
        l.name = name; l.data.color = col; l.data.energy = e
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "arena.glb"), export_format="GLB", export_lights=True, export_apply=True)

def build_card():
    reset()
    W, H, T, R = 0.63, 0.88, 0.012, 0.045
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= W; v.co.y *= H; v.co.z *= T
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if abs((e.verts[0].co - e.verts[1].co).z) > T * 0.5], offset=R, segments=3, affect="EDGES")
    me = bpy.data.meshes.new("Card"); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new("Card", me); bpy.context.collection.objects.link(o)
    # slot 0 = front (overridden in the game with the live card face), slot 1 = back, slot 2 = edge
    o.data.materials.append(pbr("CardFront", (0.1, 0.12, 0.16), 0.0, 0.45))
    o.data.materials.append(emissive("CardBack", (0.05, 0.45, 0.8), 1.2))
    o.data.materials.append(emissive("CardEdge", (0.1, 0.9, 1.0), 3))
    for p in o.data.polygons:
        n = p.normal
        p.material_index = 0 if n.z > 0.9 else 1 if n.z < -0.9 else 2
    # planar UV on the faces so a texture maps edge-to-edge
    uv = me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (c.x / W + 0.5, c.y / H + 0.5)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "card.glb"), export_format="GLB", export_apply=True)


def build_dice():
    """Gig dice: D4 tetrahedron, D6 cube, D8/D10/D12 bipyramids (2n faces). One glb, nodes named D4..D12."""
    reset()
    mat = pbr("die", (0.9, 0.95, 1.0), 0.2, 0.25)
    def mesh_from(name, verts, faces):
        me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        for p in me.polygons: p.use_smooth = False
        o.data.materials.append(mat); return o
    r = 0.22
    mesh_from("D4", [(r,r,r),(r,-r,-r),(-r,r,-r),(-r,-r,r)], [(0,1,2),(0,3,1),(0,2,3),(1,3,2)])
    c = r * 0.8; cube = [(x*c,y*c,z*c) for x in (-1,1) for y in (-1,1) for z in (-1,1)]
    mesh_from("D6", cube, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    for n, name in ((4, "D8"), (5, "D10"), (6, "D12")):
        ring = [(math.cos(k*math.tau/n)*r*1.05, math.sin(k*math.tau/n)*r*1.05, 0) for k in range(n)]
        v = ring + [(0, 0, r*1.15), (0, 0, -r*1.15)]
        f = [(k, (k+1) % n, n) for k in range(n)] + [((k+1) % n, k, n+1) for k in range(n)]
        mesh_from(name, v, f)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "dice.glb"), export_format="GLB", export_apply=True)

def render_preview():
    reset(); build_arena_scene_only()

def build_arena_scene_only():
    pass

if __name__ == "__main__":
    build_arena()
    arena_path = os.path.join(OUT, "arena.glb")
    build_card()
    build_dice()
    # preview render of the arena (Cycles CPU, small)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=arena_path)
    bpy.ops.object.camera_add(location=(0, -9, 7), rotation=(math.radians(58), 0, 0)); bpy.context.scene.camera = bpy.context.active_object
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.device = "CPU"
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.world = bpy.data.worlds.new("w"); sc.world.color = (0.005, 0.01, 0.02)
    sc.render.filepath = os.path.join(OUT, "preview_arena.png"); bpy.ops.render.render(write_still=True)
    print("OK", os.listdir(OUT))
