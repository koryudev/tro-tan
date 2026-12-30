# Blender chạy nền: gắn mô hình Mint vào bộ xương (tên khớp theo Mesh2Motion), trọng số tự động, xuất GLB.
# blender -b --factory-startup --python tools/rig/rig.py -- <thư mục thô> <thư mục ra> <characters.json> [tên...]
import bpy, bmesh, sys, os, json, re, math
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

def paint_face(me, name, f):
    """Bản nhìn gần: chiếu thẳng ảnh mặt vẽ nét (tools/rig/face) lên ảnh vân. f = [x tâm, z tâm, cạnh] theo chiều cao thân; chỉ sơn điểm nhìn thấy từ phía trước, mờ dần ra mép."""
    import numpy as np
    d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'face'); src, ref = (os.path.join(d, name + e) for e in ('.png', '_ref.png'))
    if not os.path.exists(src): print('  RIG thieu anh mat', name); return
    def px(im): w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)
    P, Q = px(bpy.data.images.load(src)), px(bpy.data.images.load(ref)); n = P.shape[0]
    mat = me.materials[0]; tx = next(l.from_node for l in mat.node_tree.links if l.to_socket.name == 'Base Color'); tx = tx if tx.type == 'TEX_IMAGE' else next(x for x in mat.node_tree.nodes if x.type == 'TEX_IMAGE'); im = tx.image
    if im.size[0] < 2048: im.scale(2048, 2048)
    T = px(im); H, W = T.shape[:2]; uv = me.uv_layers.active.data; tree = BVHTree.FromPolygons([v.co for v in me.vertices], [p.vertices[:] for p in me.polygons]); me.calc_loop_triangles(); cnt = 0
    for t in me.loop_triangles:
        vs = [me.vertices[i].co for i in t.vertices]
        if t.normal.y > -.12 or not all(abs(v.x - f[0]) < f[2] / 2 and abs(v.z - f[1]) < f[2] / 2 for v in vs): continue
        c = sum(vs, Vector()) / 3; h = tree.ray_cast(Vector((c.x, -5, c.z)), Vector((0, 1, 0)))
        if h[0] is None or h[0].y < c.y - .004: continue
        a, b, g = [np.array(uv[l].uv) * (W, H) - .5 for l in t.loops]; lo = np.floor(np.minimum(np.minimum(a, b), g)).astype(int) - 1; hi = np.ceil(np.maximum(np.maximum(a, b), g)).astype(int) + 2
        X, Y = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); D = (b[0] - a[0]) * (g[1] - a[1]) - (g[0] - a[0]) * (b[1] - a[1])
        if abs(D) < 1e-6: continue
        w1 = ((X - a[0]) * (g[1] - a[1]) - (g[0] - a[0]) * (Y - a[1])) / D; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; w0 = 1 - w1 - w2; e = 1.2 / max(1, abs(D) ** .5); m = (w0 >= -e) & (w1 >= -e) & (w2 >= -e)
        if not m.any(): continue
        x = w0 * vs[0].x + w1 * vs[1].x + w2 * vs[2].x; z = w0 * vs[0].z + w1 * vs[1].z + w2 * vs[2].z; u = ((x - f[0]) / f[2] + .5)[m]; v = ((z - f[1]) / f[2] + .5)[m]
        i = np.clip((u * n).astype(int), 0, n - 1); j = np.clip((v * n).astype(int), 0, n - 1); new = P[j, i, :3]; old = Q[j, i, :3]
        r = np.hypot((u - .5 - c_[name][0]) / c_[name][2], (v - .5 - c_[name][1]) / c_[name][3]); k = np.clip((1 - r) / .22, 0, 1) * min(1, (-t.normal.y - .12) / .25); k = (k * (old.max(1) > .004))[:, None]
        yy, xx = Y[m] % H, X[m] % W; T[yy, xx, :3] = T[yy, xx, :3] * (1 - k) + new * k; cnt += len(k)
    im.pixels.foreach_set(T.ravel()); im.update(); im.pack(); print('  RIG ve mat', name, cnt)
# vùng mặt trong ảnh: tâm x, tâm y (từ giữa ảnh), nửa rộng, nửa cao
c_ = {'priestess': (.02, .0, .31, .34), 'storm': (.0, .1, .36, .5), 'frost': (-.02, .1, .27, .4)}

for name, c in CFG.items():
    if only and name not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, c['src'].replace('gen/', '../gen/' + ('hi/' if os.environ.get('HI') else 'lo/')) + '.glb'))
    ob = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if ob.parent: bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = ob.data; V = [v.co for v in me.vertices]
    lo = Vector([min(v[i] for v in V) for i in range(3)]); hi = Vector([max(v[i] for v in V) for i in range(3)]); h = hi.z - lo.z
    for v in me.vertices: v.co = Vector(((v.co.x - (lo.x + hi.x) / 2) / h, (v.co.y - (lo.y + hi.y) / 2) / h, (v.co.z - lo.z) / h))
    if os.environ.get('HI') and c.get('face'): paint_face(me, name, c['face'])
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    if c.get('cut'):
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, c['cut']), plane_no=(0, 0, 1), clear_inner=True)
    def inbox(p, b): return all(b.get(a, [-9, 9])[0] <= p[i] <= b.get(a, [-9, 9])[1] for i, a in enumerate('xyz'))
    def seg(p, a, b):  # (phần dọc trục 0..1, điểm gần nhất trên trục)
        a, b = Vector(a), Vector(b); t = (p - a).dot(b - a) / (b - a).length_squared; return t, a + (b - a) * t
    def hit(p, b):  # hộp, hoặc ống {a, to, r}
        if 'r' not in b: return inbox(p, b)
        t, q = seg(p, b['a'], b['to']); return 0 <= t <= 1 and (p - q).length < b['r']
    if c.get('del'): bmesh.ops.delete(bm, geom=[v for v in bm.verts if any(hit(v.co, b) for b in c['del'])], context='VERTS')
    if c.get('mirrorArm'):  # chép tay phải sang trái: xóa vùng tay trái rồi lật vùng tay phải qua tâm
        b = c['mirrorArm']; cx = c['c']; m = {**b, 'x': [2 * cx - b['x'][1], 2 * cx - b['x'][0]]}
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if (any(inbox(v.co, q) for q in b['cut']) if 'cut' in b else inbox(v.co, m))], context='VERTS')  # cut: vùng xóa riêng, để không khoét vào đùi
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
    for k in c.get('del2', []): bmesh.ops.delete(bm, geom=[v for v in bm.verts if hit(v.co, k)], context='VERTS')
    for k in c.get('curl', []):  # cuộn ngón tay quanh cán: p khớp ngón, d hướng ngón, n phía lòng bàn tay, ang góc cuộn cả ngón
        if k['p'][1] is None:  # cổ tay ở sâu bao nhiêu: lấy giữa bàn tay
            ys = [v.co.y for v in bm.verts if abs(v.co.x - k['p'][0]) < .02 and abs(v.co.z - k['p'][2]) < .02]; k['p'][1] = (min(ys) + max(ys)) / 2
        P, d, n = Vector(k['p']), Vector(k['d']).normalized(), Vector(k['n']); n = (n - d * n.dot(d)).normalized(); w = d.cross(n); L = k['len']; cnt = 0
        for v in bm.verts:
            q = v.co - P; s, u, t = q.dot(d), q.dot(n), q.dot(w)
            if s <= 0 or s > L * 1.5 or abs(t) > k['w'] or abs(u) > .035 or any(inbox(v.co, e) for e in k.get('ex', [])): continue
            th = k['ang'] * min(1, s / L); R = L / k['ang']; ov = max(0, s - L); f = d * math.cos(th) + n * math.sin(th); g = n * math.cos(th) - d * math.sin(th)
            v.co = P + n * (R * (1 - math.cos(th))) + d * (R * math.sin(th)) + f * ov + g * u + w * t; cnt += 1
        print('  RIG cuon ngon', name, cnt)
    if c.get('stock'):  # báng nỏ dài thò sau tay và dính vào áo: cắt bỏ, rồi vá cả đầu báng lẫn lỗ trên áo bằng màu của viền
        k = c['stock']; bm.normal_update(); A0, B0 = Vector(k['a']), Vector(k['b']); C0 = A0 + (B0 - A0) * k['cut']; dead = []
        for v in bm.verts:
            t, q = seg(v.co, A0, B0); r = v.co - q
            if t < k['cut'] and (r.length < k['r'] and v.normal.dot(r.normalized()) > -.35 or t < k.get('free', 0) and r.length < .09): dead.append(v)
        bmesh.ops.delete(bm, geom=dead, context='VERTS'); near = lambda v: (lambda t: -.6 < t[0] < k['cut'] + .25 and (v.co - t[1]).length < k['r'] * 2)(seg(v.co, A0, B0))
        ed_ = [e for e in bm.edges if e.is_boundary and all(near(v) for v in e.verts)]; uv = bm.loops.layers.uv.active; nf = bmesh.ops.holes_fill(bm, edges=ed_, sides=0)['faces']; bad_ = len(nf)
        nf = bmesh.ops.triangulate(bm, faces=nf)['faces'] if nf else []; S = set(nf)
        for f in nf:
            f.smooth = True; o = next((x[uv].uv.copy() for l in f.loops for x in l.vert.link_loops if x.face not in S), None)
            for l in f.loops:
                if o: l[uv].uv = o
        print('  RIG cat bang no', name, len(dead), 'va', bad_, 'canh con ho', sum(1 for e in ed_ if e.is_valid and e.is_boundary))
    if c.get('warp'):
        for v in bm.verts: v.co = warp(c['warp'], v.co)
    tree = BVHTree.FromBMesh(bm); bm.to_mesh(me); bm.free()
    tris = 10 ** 9 if os.environ.get('HI') else c.get('tris', 6000)  # HI=1: bản nhìn gần, không giảm lưới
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
    if c['src'].startswith('gen/'):  # chiều sâu khớp: tâm tiết diện tay chân, bỏ qua vải; tia dò (mid) nhầm lớp vì tà áo, tóc, giáp chồng nhau
        at_ = me.attributes.get('_top') or me.attributes.get('_TOP'); P_ = [v.co.copy() for v in me.vertices if not at_ or at_.data[v.index].value < .01]
        def core(p, r, dz=.018):
            ys = sorted(v.y for v in P_ if abs(v.z - p[2]) < dz and abs(v.x - p[0]) < r)
            return (ys[int(len(ys) * .04)] + ys[int(len(ys) * .96) - 1]) / 2 if len(ys) > 8 else None
        def both(k, r, dz=0): a = [core([J[k + s_][0], 0, J[k + s_][2] + dz], r) for s_ in ('_l', '_r')]; a = [q for q in a if q is not None]; return sum(a) / len(a)
        sh_, el_, ha_ = both('upperarm', .02, -.02), both('lowerarm', .025), both('hand', .02); hp_, kn_, an_ = both('thigh', .03, -.05), both('calf', .03), both('foot', .025, .02)
        el_ = min(max(el_, (sh_ + ha_) / 2 + .006), (sh_ + ha_) / 2 + .02); kn_ = max(min(kn_, (hp_ + an_) / 2 - .006), (hp_ + an_) / 2 - .02)  # khuỷu hơi ra sau, gối hơi ra trước: khớp chỉ gập một chiều
        for s_ in ('_l', '_r'):
            for k, y_ in (('upperarm', sh_), ('lowerarm', el_), ('hand', ha_), ('thigh', hp_), ('calf', kn_), ('foot', an_), ('clavicle', sh_)): J[k + s_][1] = y_
        for k, t_, o_ in (('pelvis', 0, 0), ('spine_02', .3, .004), ('spine_03', .7, .008), ('neck_01', 1, 0), ('head', 1, -.012)): J[k][1] = hp_ + (sh_ - hp_) * t_ + o_
        print('  RIG sau khop', name, dict(vai=round(sh_, 3), khuyu=round(el_, 3), co_tay=round(ha_, 3), hong=round(hp_, 3), goi=round(kn_, 3), co_chan=round(an_, 3)))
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
    KB = [b.name for b in arm.bones if re.match(r'k(f|b)?[lr]_\d', b.name) or c.get('hair') and b.name.startswith('cape_')]
    for n in KB: arm.bones[n].use_deform = False  # xương vạt vải tự chia trọng số ở dưới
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
    if str(c.get('src', '')).startswith('gen/'):  # lưới có chỗ cắt vải nên trọng số tự động rò sang xương khác (đùi bám ống chân, bàn chân, bàn tay): chân tính thẳng theo vị trí khớp
        sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a)))); hp_, kn_, an_, ha_ = (J[k + '_l'] for k in ('thigh', 'calf', 'foot', 'hand')); cnt = 0
        for v in ob.data.vertices:
            x, _, z = v.co; t_ = min(1, max(0, (hp_[2] - z) / (hp_[2] - an_[2])))
            if z > hp_[2] - .03 or abs(x) > min(hp_[0] + (an_[0] - hp_[0]) * t_ + .085, ha_[0] - .045 if z > ha_[2] - .14 else 1): continue
            k = 1 - sm(hp_[2] - .085, hp_[2] - .03, z); th = sm(kn_[2] - .035, kn_[2] + .035, z); ft = 1 - sm(an_[2] - .01, an_[2] + .03, z); lf = sm(-.012, .012, x); old = [(g.group, g.weight) for g in v.groups]; tb = 0
            if ft: tb = sum(q for g, q in old if ob.vertex_groups[g].name.startswith('ball')) / (sum(q for _, q in old) or 1)
            tot = sum(q for _, q in old) or 1; W = {}
            for g, q in old: W[g] = q / tot * (1 - k)
            for s_, u in (('_l', lf), ('_r', 1 - lf)):
                for n_, q in (('thigh', th), ('calf', (1 - th) * (1 - ft)), ('foot', (1 - th) * ft * (1 - tb)), ('ball', (1 - th) * ft * tb)):
                    if q * u * k > .002: g = ob.vertex_groups[n_ + s_].index; W[g] = W.get(g, 0) + q * u * k
            for g, _ in old: ob.vertex_groups[g].remove([v.index])
            for g, q in W.items():
                if q > .002: ob.vertex_groups[g].add([v.index], q, 'REPLACE')
            cnt += 1
        for v in ob.data.vertices:  # bụng không đi theo đùi
            up = sm(hp_[2] + .03, hp_[2] + .08, v.co.z); q = 0
            if not up: continue
            for g in list(v.groups):
                if ob.vertex_groups[g.group].name in ('thigh_l', 'thigh_r', 'calf_l', 'calf_r'): q += g.weight * up; ob.vertex_groups[g.group].add([v.index], g.weight * (1 - up), 'REPLACE')
            if q > .002: t_ = sm(J['pelvis'][2], J['spine_02'][2] + .02, v.co.z); ob.vertex_groups['spine_02'].add([v.index], q * t_, 'ADD'); ob.vertex_groups['pelvis'].add([v.index], q * (1 - t_), 'ADD')
        print('  RIG chan', name, cnt)
    for b in c.get('rigid', []):
        g = ob.vertex_groups[b['b']]
        ids = [v.index for v in ob.data.vertices if hit(v.co, b)]
        for og in ob.vertex_groups: og.remove(ids)
        g.add(ids, 1, 'REPLACE')
    if c.get('hair'):  # xương tóc chỉ kéo tóc: nhận tóc theo màu và phải là lớp ngoài cùng nhìn từ sau; phần dưới bám một nửa vào lưng để không hở lưng
        import numpy as np
        for n in KB:
            if n.startswith('cape_'): arm.bones[n].use_deform = True
        for n in ('cape_1', 'cape_2'): n in ob.vertex_groups or ob.vertex_groups.new(name=n)
        me = ob.data; im = next(n for n in me.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].links[0].from_node.image; w_, h_ = im.size; px = np.empty(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4); uv = me.uv_layers.active.data; col = np.zeros((len(me.vertices), 3)); num = np.zeros(len(me.vertices))
        for p_ in me.polygons:
            m_ = sum((uv[l].uv for l in p_.loop_indices), Vector((0, 0))) / len(p_.loop_indices)
            for l in p_.loop_indices: q_ = uv[l].uv * .8 + m_ * .2; col[me.loops[l].vertex_index] += px[int(q_.y * h_) % h_, int(q_.x * w_) % w_, :3]; num[me.loops[l].vertex_index] += 1
        col /= np.maximum(num, 1)[:, None]; P_ = np.array([v.co[:] for v in me.vertices]); (y0, h0), (y1, h1), (y2, h2) = c['hair']; ref = np.median(col[(P_[:, 2] > h0) & (P_[:, 1] > y0 - .03)], 0); ys = J['upperarm_l'][1]; cr = lambda q: q / (q.sum(-1, keepdims=True) + .15); near = (np.abs(cr(col) - cr(ref)).sum(1) < .16) & (np.abs(col - ref).mean(1) < .3); hair = near & (P_[:, 1] > ys - .01) & (P_[:, 2] < h0) & (P_[:, 2] > h2 - .06) & (np.abs(P_[:, 0]) < .1); th_ = BVHTree.FromPolygons([v.co for v in me.vertices], [q_.vertices[:] for q_ in me.polygons])
        for i in np.nonzero(hair & (P_[:, 2] < c['nec'] - .01))[0]:
            a_ = th_.ray_cast(Vector((P_[i, 0], 3, P_[i, 2])), Vector((0, -1, 0))); hair[i] = a_[0] is not None and a_[0].y - P_[i, 1] < .02
        nb = [[] for _ in P_]; [(nb[e.vertices[0]].append(e.vertices[1]), nb[e.vertices[1]].append(e.vertices[0])) for e in me.edges]; same = {}; [same.setdefault(tuple(np.round(q_ * 2e4)), []).append(i) for i, q_ in enumerate(P_)]
        f_ = hair.astype(float)
        for _ in range(4):  # viền mềm, và các đỉnh trùng chỗ (đường nối UV) phải cùng trọng số
            f_ = np.array([(f_[i] + sum(f_[j] for j in nb[i])) / (1 + len(nb[i])) for i in range(len(P_))])
            for g_ in same.values():
                if len(g_) > 1: f_[g_] = f_[g_].mean()
        f_ = np.clip((f_ - .25) / .5, 0, 1); f_[(P_[:, 1] < ys - .02) | (P_[:, 2] > h0)] = 0; cnt = 0
        for i in np.nonzero(f_ > .01)[0]:
            z = P_[i, 2]; dn = min(1, max(0, (h0 - z) / (h0 - h1))); dn = dn * dn * (3 - 2 * dn); lo_ = min(1, max(0, (h1 + .03 - z) / .08)); k = float(f_[i]); v = me.vertices[i]; old = [(g.group, g.weight) for g in v.groups]; tot = sum(q for _, q in old) or 1
            for gi, q in old: ob.vertex_groups[gi].add([int(i)], q / tot * (1 - k), 'REPLACE')
            for n_, q in (('head', 1 - dn), ('spine_03', dn * .45), ('cape_1', dn * .55 * (1 - lo_)), ('cape_2', dn * .55 * lo_)):
                if q * k > .002: ob.vertex_groups[n_].add([int(i)], q * k, 'ADD')
            cnt += 1
        print('  RIG toc', name, cnt)
    if c.get('kilt'):  # vạt vải: các mảng lưới dưới hông không chạm đất và không phải bàn tay
        K = c['kilt']; vs = ob.data.vertices; E = [[] for _ in vs]; key = {}; rep = list(range(len(vs)))
        for v in vs: rep[v.index] = key.setdefault(tuple(round(q * 2e4) for q in v.co), v.index)
        for e in ob.data.edges: a_, b_ = rep[e.vertices[0]], rep[e.vertices[1]]; E[a_].append(b_); E[b_].append(a_)
        top = {}; at_ = ob.data.attributes.get('_top') or ob.data.attributes.get('_TOP')  # gen.py đã ghi sẵn mức cắt của từng đỉnh vải
        if at_: top = {rep[i]: d.value for i, d in enumerate(at_.data) if d.value > .01}
        for zc in ([] if at_ else K['cut']):
            seen = set()
            for i in set(rep):
                if i in seen or vs[i].co.z >= zc: continue
                st = [i]; seen.add(i); g = []
                while st:
                    a_ = st.pop(); g.append(a_)
                    for b_ in E[a_]:
                        if b_ not in seen and vs[b_].co.z < zc: seen.add(b_); st.append(b_)
                P_ = [vs[a_].co for a_ in g]
                if min(p.z for p in P_) < .05 or min(abs(p.x) for p in P_) > .15 or len(g) < 12: continue
                if min(p.z for p in P_) < K['hem'] - .13: continue  # mảnh giáp ống chân
                for a_ in g: top[a_] = max(top.get(a_, 0), zc)
        COL = [('kfl', 35), ('kl', 90), ('kbl', 145), ('kbr', 215), ('kr', 270), ('kfr', 325)]; G_ = {n: ob.vertex_groups.new(name=n) for n in [k_ + t for k_, _ in COL for t in ('_1', '_2')]}; nm = {g.index: g.name for g in ob.vertex_groups}
        for n in KB: arm.bones[n].use_deform = True
        zt = J['kfl_1'][2]; zm = J['kfl_2'][2]; cnt = 0
        for v in vs:
            t = top.get(rep[v.index])
            if t is None: continue
            w = min(1, max(0, (t + .01 - v.co.z) / .07)); w = w * w * (3 - 2 * w)
            if w <= 0: continue
            old = [(g.group, g.weight) for g in v.groups]; tot = sum(q for _, q in old) or 1
            for gi, q in old: ob.vertex_groups[gi].remove([v.index]) if w > .995 or re.match('hand|lowerarm', nm[gi]) else ob.vertex_groups[gi].add([v.index], q / tot * (1 - w), 'REPLACE')
            th = math.degrees(math.atan2(v.co.x, -v.co.y)) % 360; s2 = min(1, max(0, (zm + .04 - v.co.z) / .08)); s2 = s2 * s2 * (3 - 2 * s2)
            for q in range(6):
                (na, aa), (nb_, ab_) = COL[q], COL[(q + 1) % 6]; span = (ab_ - aa) % 360; u = (th - aa) % 360
                if u < span:
                    u /= span
                    for n_, wu in ((na, 1 - u), (nb_, u)):
                        for t_, ws_ in (('_1', 1 - s2), ('_2', s2)):
                            if wu * ws_ * w > .002: G_[n_ + t_].add([v.index], wu * ws_ * w, 'ADD')
                    break
            cnt += 1
        print('  RIG vat vai', name, cnt, '/', len(vs))
    if c.get('unweb'):  # cắt màng lưới nối tay (khiên) với chân, vốn dính nhau trong mô hình gốc
        gn = {g.index: g.name for g in ob.vertex_groups}
        if c['unweb'] < 1:  # vải ở xa cẳng tay hơn chừng này thì trả về hông, không đi theo tay
            for sd_ in ('_l', '_r'):
                a0, a1 = Vector(J['lowerarm' + sd_]), Vector(J['hand' + sd_]); a2 = a1 + (a1 - a0).normalized() * .09; ab = a2 - a0; G2 = [ob.vertex_groups['lowerarm' + sd_], ob.vertex_groups['hand' + sd_]]
                far = [v.index for v in ob.data.vertices if (v.co - (a0 + ab * max(0, min(1, (v.co - a0).dot(ab) / ab.length_squared)))).length > c['unweb'] and any(g.group in (G2[0].index, G2[1].index) and g.weight > .02 for g in v.groups) and v.co.z < a0.z]
                for g in G2: g.remove(far)
                ob.vertex_groups['pelvis'].add([i for i in far if sum(g.weight for g in ob.data.vertices[i].groups) < .3], 1, 'REPLACE'); print('  RIG tra vai ve hong', name, sd_, len(far))
            snap = 0  # đỉnh nửa theo cẳng tay nửa theo thân sẽ bị kéo thành gai nhọn: dồn hẳn về một bên
            for v in ob.data.vertices:
                gs = {gn[g.group]: g.weight for g in v.groups}; A_ = {n: w for n, w in gs.items() if re.match('lowerarm|hand', n)}; B_ = {n: w for n, w in gs.items() if re.match('pelvis|spine|thigh', n)}
                if sum(A_.values()) > .04 and sum(B_.values()) > .04:
                    for n in (B_ if sum(A_.values()) > sum(B_.values()) else A_): ob.vertex_groups[n].remove([v.index])
                    snap += 1
            print('  RIG don trong so', name, snap)
        def side(v):
            if not v.groups: return 0
            n = gn[max(v.groups, key=lambda g: g.weight).group]
            return 1 if re.match('lowerarm|hand', n) else 2 if re.match('thigh|calf|foot|pelvis|spine_02' + ('|spine_03' if c['unweb'] < 1 else ''), n) else 0
        sd = [side(v) for v in ob.data.vertices]
        bm = bmesh.new(); bm.from_mesh(ob.data)
        web = [f for f in bm.faces if {1, 2} <= {sd[v.index] for v in f.verts}]
        bmesh.ops.delete(bm, geom=web, context='FACES'); uv = bm.loops.layers.uv.active
        for f in bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary and all(sd[v.index] != 1 for v in e.verts)], sides=16)['faces']:  # vá lỗ nhỏ trên thân sau khi cắt, lấy màu của mặt bên cạnh
            f.smooth = True
            for l in f.loops:
                o = next((x for x in l.vert.link_loops if x.face != f), None)
                if o and uv: l[uv].uv = o[uv].uv
        bm.to_mesh(ob.data); bm.free(); print('  RIG cat mang', name, len(web))
    if os.environ.get('HI') and not c['src'].startswith('gen/'):  # chia nhỏ mặt và bo cong theo pháp tuyến để viền ngoài không còn góc cạnh; đỉnh gốc giữ nguyên chỗ
        bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update(); bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .004], cuts=1, use_grid_fill=True, smooth=float(os.environ.get('HI_SMOOTH', '.6'))); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.to_mesh(ob.data); bm.free()
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    ob.data.shade_smooth(); ob.name = 'body'; ao.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '.glb'), export_format='GLB', use_selection=True, export_animations=False, export_yup=True, export_image_format='AUTO')
    print('RIG', name, 'tris', len(ob.data.polygons), 'ho', round(bad, 4), how)
