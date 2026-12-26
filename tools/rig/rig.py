# Blender chạy nền: gắn mô hình Mint vào bộ xương (tên khớp theo Mesh2Motion), trọng số tự động, xuất GLB.
# blender -b --factory-startup --python tools/rig/rig.py -- <thư mục thô> <thư mục ra> <characters.json> [tên...]
import bpy, bmesh, sys, os, json
from mathutils import Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, CFG, only = A[0], A[1], json.load(open(A[2])), A[3:]

def chain(*n): return [(n[i], n[i - 1] if i else None) for i in range(len(n))]
def sides(l): return [(a + s, (b + s) if b and not b.startswith('!') else (b[1:] if b else None)) for s in ('_l', '_r') for a, b in l]
RIG = {
  'human': chain('pelvis', 'spine_02', 'spine_03', 'neck_01', 'head') + sides([('clavicle', '!spine_03'), ('upperarm', 'clavicle'), ('lowerarm', 'upperarm'), ('hand', 'lowerarm'), ('thigh', '!pelvis'), ('calf', 'thigh'), ('foot', 'calf')]),
  'kaiju': chain('hips', 'spine_1', 'spine_3', 'spine_5', 'head') + sides([('front_leg_upper', '!spine_3'), ('front_leg_lower', 'front_leg_upper'), ('hand', 'front_leg_lower'), ('back_leg_upper', '!hips'), ('back_leg_lower', 'back_leg_upper'), ('back_leg_ankle', 'back_leg_lower'), ('back_leg_foot', 'back_leg_ankle')]),
  'fox': chain('hips', 'spine_2', 'spine_4', 'head') + sides([('front_leg_upper', '!spine_2'), ('front_leg_lower', 'front_leg_upper'), ('front_leg_ankle', 'front_leg_lower'), ('back_leg_upper', '!hips'), ('back_leg_lower', 'back_leg_upper'), ('back_leg_ankle', 'back_leg_lower'), ('back_leg_foot', 'back_leg_ankle')]),
  'spider': chain('hips', 'spine_1', 'head') + sides([(f'leg_{k}_{i}', '!spine_1' if i == 1 else f'leg_{k}_{i-1}') for k in 'abcd' for i in (1, 2, 3)]),
}
FWD = {'head': (0, -.09, .04), 'hand': (0, 0, -.08), 'foot': (0, -.1, -.03), 'back_leg_foot': (0, -.08, -.03), 'front_leg_ankle': (0, -.05, -.06)}

def body(c):
    """Khai báo gọn cho dáng người: x tính từ tâm c, trả về tọa độ khớp [x, y|None, z]."""
    cx = c.get('c', 0); J = {}
    def y(k): return c.get('y', {}).get(k)
    for k, n in (('pel', 'pelvis'), ('spi', 'spine_02'), ('che', 'spine_03'), ('nec', 'neck_01'), ('hea', 'head')): J[n] = [cx, y(k), c[k]]
    for s, g in (('_r', -1), ('_l', 1)):
        def p(k):
            v = c.get(k + s[1].upper()) or c[k]; return [cx + g * v[0], v[2] if len(v) > 2 else y(k), v[1]]
        if 'sh' in c:
            J['upperarm' + s] = p('sh'); J['lowerarm' + s] = p('el'); J['hand' + s] = p('ha')
            J['clavicle' + s] = [cx + g * .025, y('che'), c['sh'][1] + .005]
        J['thigh' + s] = p('hip'); J['calf' + s] = p('kn'); J['foot' + s] = p('an')
    return J

def lerp(k, z):
    for (a, p), (b, q) in zip(k, k[1:]):
        if z <= b: return p + (q - p) * (z - a) / (b - a)
    return k[-1][1]
def warp(w, v):
    """Kéo lại tỉ lệ thân: z theo bảng, x theo bề ngang từng tầng, đầu thu nhỏ quanh cổ, vật cầm tay chỉ kéo thẳng."""
    x, y, z = v; r = w.get('rod'); rod = r and x < r[0] and y < r[1]; Z = lerp(w['z'], z); k = r[2] if rod else lerp(w['x'], z); hz, hs, hw = w['head']
    if rod: return Vector((x * k, y, Z))
    if z > hz and abs(x) < hw: Z = lerp(w['z'], hz) + (Z - lerp(w['z'], hz)) * hs; t = min(1, (z - hz) / .05); k = k + (hs - k) * t; y = y * (1 + (hs - 1) * t)
    return Vector((x * k, y * (1 if z > hz else w.get('y', 1)), Z))

for name, c in CFG.items():
    if only and name not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, c['src'] + '.glb'))
    ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if ob.parent: bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data; V = [v.co for v in me.vertices]
    lo = Vector([min(v[i] for v in V) for i in range(3)]); hi = Vector([max(v[i] for v in V) for i in range(3)]); h = hi.z - lo.z
    for v in me.vertices: v.co = Vector(((v.co.x - (lo.x + hi.x) / 2) / h, (v.co.y - (lo.y + hi.y) / 2) / h, (v.co.z - lo.z) / h))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if c.get('cut'):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, c['cut']), plane_no=(0, 0, 1), clear_inner=True)
    def inbox(p, b): return all(b.get(a, [-9, 9])[0] <= p[i] <= b.get(a, [-9, 9])[1] for i, a in enumerate('xyz'))
    if c.get('del'): bmesh.ops.delete(bm, geom=[v for v in bm.verts if any(inbox(v.co, b) for b in c['del'])], context='VERTS')
    if c.get('mirrorArm'):  # chép tay phải sang trái: xóa vùng tay trái rồi lật vùng tay phải qua tâm
        b = c['mirrorArm']; cx = c['c']; m = {**b, 'x': [2 * cx - b['x'][1], 2 * cx - b['x'][0]]}
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if inbox(v.co, m)], context='VERTS')
        vs = [v for v in bm.verts if inbox(v.co, b)]; S = set(vs)
        fs = [f for f in bm.faces if all(v in S for v in f.verts)]
        d = bmesh.ops.duplicate(bm, geom=vs + [e for e in bm.edges if all(v in S for v in e.verts)] + fs)
        nf = [g for g in d['geom'] if isinstance(g, bmesh.types.BMFace)]
        for g in d['geom']:
            if isinstance(g, bmesh.types.BMVert): g.co.x = 2 * cx - g.co.x
        bmesh.ops.reverse_faces(bm, faces=nf)
    loose = [v for v in bm.verts if not v.link_faces]; bmesh.ops.delete(bm, geom=loose, context='VERTS')
    # bỏ mảnh rời nhỏ sau khi cắt
    seen = set(); isl = []
    for v in bm.verts:
        if v in seen: continue
        st = [v]; seen.add(v); g = []
        while st:
            x = st.pop(); g.append(x)
            for e in x.link_edges:
                w = e.other_vert(x)
                if w not in seen: seen.add(w); st.append(w)
        isl.append(g)
    isl.sort(key=len, reverse=True)
    for g in isl[1:]:
        if len(g) < len(isl[0]) * .04 and not c.get('keep'): bmesh.ops.delete(bm, geom=g, context='VERTS')
    if c.get('warp'):
        for v in bm.verts: v.co = warp(c['warp'], v.co)
    tree = BVHTree.FromBMesh(bm); bm.to_mesh(me); bm.free()
    tris = c.get('tris', 6000)
    if len(me.polygons) > tris:
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(me.polygons); bpy.ops.object.modifier_apply(modifier='d')
    J = c['joints'] if 'joints' in c else body(c)
    if c.get('warp'):
        for k, p in J.items():
            q = warp(c['warp'], (p[0], p[1] if p[1] is not None else 0, p[2])); J[k] = [q.x, q.y if p[1] is not None else None, q.z]
    def mid(x, z, want=None):
        p = Vector((x, -5, z)); segs = []
        for _ in range(40):
            a = tree.ray_cast(p, Vector((0, 1, 0)))
            if a[0] is None: break
            b = tree.ray_cast(a[0] + Vector((0, 1e-4, 0)), Vector((0, 1, 0)))
            if b[0] is None: break
            segs.append((a[0].y, b[0].y)); p = b[0] + Vector((0, 1e-4, 0))
        if not segs: return None
        s = max(segs, key=lambda s: s[1] - s[0]); return (s[0] + s[1]) / 2
    for k, p in J.items():
        if p[1] is None:
            for rr in (0, .015, .03, .045):
                for ax, az in ((0, 0), (-1, 0), (1, 0), (0, 1), (0, -1), (-1, -1), (1, 1)):
                    if p[1] is None: p[1] = mid(p[0] + ax * rr, p[2] + az * rr)
    fall = [p[1] for k, p in J.items() if p[1] is not None]; avg = sum(fall) / len(fall)
    for k, p in J.items():
        if p[1] is None: print('  khong thay luoi tai', name, k, p); p[1] = avg
    tree_def = [t for t in RIG[c.get('rig', 'human')] if t[0] in J]
    for ex in c.get('extra', []): tree_def.append((ex[0], ex[1])); J[ex[0]] = ex[2]
    arm = bpy.data.armatures.new('rig'); ao = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(ao)
    bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
    kids = {}
    for n, p in tree_def:
        if p: kids.setdefault(p, []).append(n)
    MAIN = {'pelvis': 'spine_02', 'spine_03': 'neck_01', 'hips': kids.get('hips', [None])[0], 'spine_3': 'spine_5', 'spine_2': 'spine_4', 'spine_1': 'head' if c.get('rig') == 'spider' else 'spine_3'}
    for n, p in tree_def:
        b = arm.edit_bones.new(n); H = Vector(J[n]); b.head = H
        ch = MAIN.get(n) or (kids.get(n) or [None])[0]
        base = n.replace('_l', '').replace('_r', '') if n[-2:] in ('_l', '_r') else n
        ends = {e[0]: e[3] for e in c.get('extra', []) if len(e) > 3}
        if n in c.get('tips', {}): T = Vector(c['tips'][n])
        elif n in ends: T = Vector(ends[n])
        elif ch and ch in J: T = Vector(J[ch])
        elif base == 'hand' and p: d = (H - Vector(J[p])).normalized(); T = H + d * .07
        elif base in FWD: T = H + Vector(FWD[base])
        elif p: d = (H - Vector(J[p])); T = H + d * .8
        else: T = H + Vector((0, 0, .05))
        if (T - H).length < .01: T = H + Vector((0, 0, .03))
        b.tail = T
        if p: b.parent = arm.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    def auto(o):
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); ao.select_set(True); bpy.context.view_layer.objects.active = ao
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
        return sum(1 for v in o.data.vertices if sum(g.weight for g in v.groups) < .01) / len(o.data.vertices)
    bad = auto(ob); how = 'truc tiep'
    if bad > .01:
        how = 'qua luoi kin'
        ob.vertex_groups.clear(); [ob.modifiers.remove(m) for m in list(ob.modifiers)]
        px = ob.copy(); px.data = ob.data.copy(); bpy.context.scene.collection.objects.link(px)
        bpy.context.view_layer.objects.active = px; px.data.remesh_voxel_size = .012
        bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); bpy.ops.object.voxel_remesh()
        b2 = auto(px)
        for g in px.vertex_groups: ob.vertex_groups.new(name=g.name)
        bpy.context.view_layer.objects.active = ob
        m = ob.modifiers.new('t', 'DATA_TRANSFER'); m.object = px; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}; m.vert_mapping = 'POLYINTERP_NEAREST'
        bpy.ops.object.modifier_apply(modifier='t'); bpy.data.objects.remove(px)
        ob.modifiers.new('Armature', 'ARMATURE').object = ao
        bad = b2
    for b in c.get('rigid', []):
        g = ob.vertex_groups[b['b']]
        ids = [v.index for v in ob.data.vertices if inbox(v.co, b)]
        for og in ob.vertex_groups: og.remove(ids)
        g.add(ids, 1, 'REPLACE')
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    ob.data.shade_smooth(); ob.name = 'body'; ao.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_image_format='AUTO')
    print('RIG', name, 'tris', len(ob.data.polygons), 'ho', round(bad, 4), how)
