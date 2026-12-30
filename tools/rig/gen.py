# Dọn lưới Pixal3D thành mô hình thô cho rig.py: bỏ mảnh rác, giảm mặt, trải UV mới (mặt người được nhiều điểm ảnh hơn),
# nướng normal/độ nhám/kim loại từ lưới dày, rồi chiếu bốn ảnh gốc và ảnh cận mặt lên ảnh màu.
# blender -b --factory-startup -P tools/rig/gen.py -- <raw.glb> <views2048> <face.png> <face_crop x0,y0,cạnh theo điểm ảnh 2048> <ra.glb> [tam giác] [đầu.glb dựng riêng: thay nguyên phần đầu, cắt ở cổ] [chỗ cắt, tính từ đỉnh đầu, phần chiều cao = .142]
import bpy, bmesh, sys, os, json, math, time
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]; RAW, VD, FACE, FC, OUT = A[0], A[1], A[2], [float(x) for x in A[3].split(',')], A[4]; TRIS = int(A[5]) if len(A) > 5 else 80000; HEAD = A[6] if len(A) > 6 and os.path.exists(A[6]) else None; ZC = float(A[7]) if len(A) > 7 else .142; HF = float(A[8]) if len(A) > 8 else .17; ZB = float(A[9]) if len(A) > 9 else ZC  # ZB: chỗ cắt phía sau lưng, thấp hơn để giấu mối nối tóc
def zcut(p, top, HH, yf): t = np.clip((p[:, 1] - yf - .075 * HH) / (.03 * HH), 0, 1) * np.clip((.074 * HH - np.abs(p[:, 0])) / (.008 * HH), 0, 1); return top - (ZC + (ZB - ZC) * t) * HH
SZ = int(os.environ.get('SZ', 2048)); t0 = time.time(); log = lambda *a: print('GEN', round(time.time() - t0, 1), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=RAW); hi = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
def only(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
only(hi); bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM') if hi.parent else None; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); hi.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
bm = bmesh.new(); bm.from_mesh(hi.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); seen = set(); isl = []
for v in bm.verts:
    if v in seen: continue
    st = [v]; seen.add(v); g = []
    while st:
        x = st.pop(); g.append(x)
        for e in x.link_edges:
            y = e.other_vert(x)
            if y not in seen: seen.add(y); st.append(y)
    isl.append(g)
big = max(len(g) for g in isl); dead = []
def ext(g): c = np.array([v.co[:] for v in g]); return np.sort(np.ptp(c, 0))
for g in isl:
    if len(g) == big: continue
    d = ext(g)
    if len(g) < big * .002 or (d[0] < .012 and d[1] < .012 and d[2] > .03) or d[0] < .0025: dead += g  # vụn, hoặc que và tấm mỏng lơ lửng
bmesh.ops.delete(bm, geom=list(set(dead)), context='VERTS'); bm.to_mesh(hi.data); bm.free(); log('mảnh', len(isl), 'bỏ đỉnh', len(dead), 'còn', len(hi.data.polygons))
def verts(o): a = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(np.float64)
def tris(o): o.data.calc_loop_triangles(); a = np.empty(len(o.data.loop_triangles) * 3, np.int32); o.data.loop_triangles.foreach_get('vertices', a); return a.reshape(-1, 3)
def cast(tr, x, z): h = tr.ray_cast(Vector((x, -3, z)), Vector((0, 1, 0)))[0]; return h.y if h else np.nan
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from shell import shell, cloth
K_ = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'characters.json'))).get(os.path.basename(OUT)[:-4], {}).get('kilt')
if K_: at = cloth(hi, verts(hi), K_['cut'], K_['hem']); log('nhận vải')
if HEAD:
    from mathutils.kdtree import KDTree
    old = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=HEAD); hd = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o not in old][0]; only(hd)
    if hd.parent: bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); hd.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
    V = verts(hi); Q = verts(hd); top = V[:, 2].max(); HH = top - V[:, 2].min(); sc_ = HF * HH / np.ptp(Q[:, 2]); Q *= sc_; bt = V[V[:, 2] > top - .08 * HH]; mid = lambda a: (a.min(0) + a.max(0)) / 2; qt = Q[Q[:, 2] > Q[:, 2].max() - .08 * HH]; Q += np.r_[(mid(bt) - mid(qt))[:2], top - Q[:, 2].max()]
    xc = bt[:, 0].mean() * 0 + mid(bt)[0]; T_ = tris(hi); near = np.nonzero((V[T_[:, 0], 2] > top - .15 * HH))[0]; tb = BVHTree.FromPolygons(V.tolist(), T_[near].tolist())
    pts = np.array([(x, cast(tb, x, z), z) for x in np.linspace(xc - .03 * HH, xc + .03 * HH, 40) for z in np.linspace(top - .118 * HH, top - .045 * HH, 50)]); pts = pts[~np.isnan(pts[:, 1])]
    ix = np.nonzero((np.abs(Q[:, 0] - xc) < .05 * HH) & (Q[:, 1] < np.median(pts[:, 1]) + .06 * HH))[0]; ix = np.random.default_rng(2).permutation(ix)[:60000]
    for it in range(25):  # khớp mặt vào mặt: co giãn, xoay, dời; bỏ 30% điểm lệch nhất
        kd = KDTree(len(ix)); [kd.insert(Q[i], int(i)) for i in ix]; kd.balance(); m_ = [kd.find(p) for p in pts]; d = np.array([a[2] for a in m_]); k = d <= np.quantile(d, .7); a = Q[[m_[i][1] for i in np.nonzero(k)[0]]]; b = pts[k]
        ma, mb = a.mean(0), b.mean(0); U, Sg, Vt = np.linalg.svd((b - mb).T @ (a - ma)); D = np.diag([1, 1, np.sign(np.linalg.det(U @ Vt))]); Ro = U @ D @ Vt; sk = float(np.clip((Sg * np.diag(D)).sum() / ((a - ma) ** 2).sum(), .97, 1.03)); Q = (Q - ma) @ Ro.T * sk + mb; sc_ *= sk
    log('khớp đầu, lệch giữa', round(float(np.median(d)) / HH * 1000, 2), 'phần nghìn chiều cao, co', round(sc_ * np.ptp(verts(hd)[:, 2]) / HH, 4))
    yf = float(np.nanmin(pts[:, 1])); Th = tris(hd); c = V[T_].mean(1); kill = c[:, 2] > zcut(c, top, HH, yf); c = Q[Th].mean(1); keep = c[:, 2] > zcut(c, top, HH, yf) - .005 * HH
    dz = (Q[:, 2] - zcut(Q, top, HH, yf)) / HH; n_ = np.nonzero((dz > -.006) & (dz < .025))[0]; w = 1 - np.clip(dz[n_] / .025, 0, 1); w = w * w * (3 - 2 * w); sub = np.nonzero((V[T_].mean(1)[:, 2] < top - (ZC - .05) * HH) & (V[T_].mean(1)[:, 2] > top - (ZB + .05) * HH))[0]; tz = BVHTree.FromPolygons(V.tolist(), T_[sub].tolist()); mv = np.zeros((len(n_), 3))
    for j, i in enumerate(n_):  # quanh chỗ cắt kéo da và tóc của đầu về sát mặt lưới thân
        h = tz.find_nearest(Vector(Q[i]), .012 * HH)
        if h[0]: mv[j] = np.array(h[0]) - Q[i]
    Q[n_] += mv * w[:, None]; hd.data.vertices.foreach_set('co', Q.astype(np.float32).ravel())
    for o, bad in ((hi, kill), (hd, ~keep)):
        bm = bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); assert len(bm.faces) == len(bad); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(bad)[0]], context='FACES'); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(o.data); bm.free()
    log('đầu mới', int(keep.sum()), 'thay', int(kill.sum())); hd.data.uv_layers[0].name = hi.data.uv_layers[0].name; hi.select_set(True); hd.select_set(True); bpy.context.view_layer.objects.active = hi; bpy.ops.object.join()
V = verts(hi); F_ = tris(hi); vx = np.ptp(V[:, 2]) / 800
lo = shell(V, F_, vx)
only(lo); log('vỏ kín', len(lo.data.polygons), 'mặt')
# mặt người giữ dày hơn: nhóm đỉnh giảm ảnh hưởng của việc giảm lưới
Z = np.empty(len(lo.data.vertices) * 3, np.float32); lo.data.vertices.foreach_get('co', Z); Z = Z.reshape(-1, 3); z0, z1 = Z[:, 2].min(), Z[:, 2].max(); H = z1 - z0; hz = z1 - .15 * H
m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, max(240000, TRIS * 3) / len(lo.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
Z = np.empty(len(lo.data.vertices) * 3, np.float32); lo.data.vertices.foreach_get('co', Z); Z = Z.reshape(-1, 3)
m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = TRIS / len(lo.data.polygons); vg = lo.vertex_groups.new(name='k'); vg.add([int(i) for i in np.nonzero(~((Z[:, 2] > hz) & (Z[:, 2] < z1 - .03 * H) & (Z[:, 1] < 0) & (np.abs(Z[:, 0]) < .04 * H)))[0]], 1, 'REPLACE'); m.vertex_group = 'k' if TRIS > 50000 else ''; m.vertex_group_factor = 1.0; bpy.ops.object.modifier_apply(modifier='d'); lo.vertex_groups.clear(); log('giảm còn', len(lo.data.polygons))
if len(lo.data.polygons) > TRIS * 1.15: m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = TRIS / len(lo.data.polygons); bpy.ops.object.modifier_apply(modifier='d')
if K_:  # nhãn vải theo đỉnh cho rig.py; chỗ vỏ bọc làm vải dính vào chân thì cắt ra
    me = lo.data; P = verts(lo); Nn = np.empty(len(P) * 3, np.float32); me.vertices.foreach_get('normal', Nn); N3 = Nn.reshape(-1, 3); top_ = at(P, N3); T_ = tris(lo); zn = (P[:, 2] - z0) / H
    for _ in range(3):  # bỏ nhãn lẻ: theo đa số đỉnh kề
        c1 = np.zeros(len(P)); c2 = np.zeros(len(P)); mx = np.zeros(len(P))
        for a_, b_ in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)): np.add.at(c1, T_[:, a_], top_[T_[:, b_]] > 0); np.add.at(c2, T_[:, a_], 1); np.maximum.at(mx, T_[:, a_], top_[T_[:, b_]])
        r_ = c1 / np.maximum(c2, 1); top_ = np.where(r_ > .7, np.maximum(top_, mx), np.where(r_ < .3, 0, top_))
    tl = BVHTree.FromPolygons(P.tolist(), T_.tolist()); O_ = lambda t, z: tl.ray_cast(Vector((2 * math.sin(t), -2 * math.cos(t), z0 + z * H)), Vector((-math.sin(t), math.cos(t), 0)))  # cột nào phía dưới là vải thì mặt ngoài phía trên, tới thắt lưng, cũng là vải
    CT = sorted(K_['cut']); start = np.full(72, 9.)
    for c_ in range(0 if K_.get('solid') else 72):
        for zc in CT:
            hs = [O_(math.radians(c_ * 5), z) for z in np.arange(zc - .04, zc, .008)]; hs = [np.median(top_[T_[h[2]]]) > 0 for h in hs if h[0] and abs(h[0].x) < .15 * H]
            if hs and np.mean(hs) > .6: start[c_] = zc - .04; break
    th_ = np.degrees(np.arctan2(P[:, 0], -P[:, 1])) % 360; n0_ = int((top_ > 0).sum()); at0_ = top_.copy()
    for i in np.nonzero((zn > min(CT) - .04) & (zn < CT[-1] + .01) & (np.abs(P[:, 0]) < .15 * H) & (zn > start[np.round(th_ / 5).astype(int) % 72]))[0]:
        h = O_(math.radians(th_[i]), zn[i])
        if h[0] and np.hypot(h[0].x, h[0].y) - np.hypot(P[i, 0], P[i, 1]) < (.003 if N3[i] @ [math.sin(math.radians(th_[i])), -math.cos(math.radians(th_[i])), 0] > 0 else .012) * H: top_[i] = CT[-1]  # mặt ngoài của vải, hoặc mặt trong quay vào chân
    im = next(n for n in hi.data.materials[0].node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].links[0].from_node.image; w_, h_ = im.size; px = np.empty(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4); hm = hi.data; F1 = np.empty(len(hm.loops), np.int32); hm.loops.foreach_get('vertex_index', F1); F1 = F1.reshape(-1, 3); uv_ = np.empty(len(hm.loops) * 2, np.float32); hm.uv_layers[0].data.foreach_get('uv', uv_); uv_ = uv_.reshape(-1, 3, 2).mean(1); V1 = verts(hi); kk = np.nonzero(V1[F1[:, 0], 2] < z0 + (CT[-1] + .04) * H)[0]; th = BVHTree.FromPolygons(V1.tolist(), F1[kk].tolist())
    def leg(i): u_ = uv_[kk[th.find_nearest(Vector(P[i] + N3[i] * .004 * H))[2]]]; r3 = px[int(u_[1] * h_) % h_, int(u_[0] * w_) % w_]; return r3[0] > .5 and r3[0] > r3[1] * 1.1 and r3[1] > r3[0] * .5 and r3[2] > r3[1] * .66
    for i in np.nonzero((top_ > 0) & (at0_ == 0))[0]:  # da đùi lộ ở khe xẻ không phải vải
        if leg(i): top_[i] = 0
    if K_.get('bare'):
        for i in np.nonzero((top_ == 0) & (zn > K_['bare'][0]) & (zn < K_['bare'][1]) & (np.abs(P[:, 0]) < .15 * H))[0]:
            if not leg(i): top_[i] = CT[-1]
    log('vải thêm phần trên', int((top_ > 0).sum()) - n0_)
    q_ = top_[T_]; cut_ = (not K_.get('solid')) & (q_.max(1) > 0) & (q_.min(1) == 0) & (zn[T_].max(1) < q_.max(1) - .03); at_ = me.attributes.new('_top', 'FLOAT', 'POINT'); at_.data.foreach_set('value', top_.astype(np.float32)); bm = bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[bm.faces[i] for i in np.nonzero(cut_)[0]], context='FACES'); seen = set(); dead = []
    for f in bm.faces:  # vỏ vốn liền một khối, nên mảnh nhỏ rời ra ở đây chỉ là vụn của chỗ cắt
        if f in seen: continue
        st = [f]; seen.add(f); g = []
        while st:
            x = st.pop(); g.append(x)
            for e in x.edges:
                for y in e.link_faces:
                    if y not in seen: seen.add(y); st.append(y)
        if len(g) < TRIS * .006: dead += g
    log('vải: vụn', len(dead)); bmesh.ops.delete(bm, geom=dead, context='FACES'); bm.to_mesh(me); bm.free(); log('vải: đỉnh', int((top_ > 0).sum()), 'cắt chỗ dính', int(cut_.sum()))
me = lo.data; bm = bmesh.new(); bm.from_mesh(me)  # hốc mắt và mi dựng lởm chởm: làm phẳng, mắt sẽ do ảnh vẽ
ex = lambda v: abs(v.co.x) < .042 * H and z1 - .098 * H < v.co.z < z1 - .066 * H and v.co.y < 0
for _ in range(0 if HEAD else 40): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if ex(v)], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(me); bm.free(); me.shade_smooth()
# UV: mặt người một mảng chiếu thẳng ở dải bên phải; phần còn lại trải bằng xatlas vào ô vuông còn lại
for u in list(me.uv_layers): me.uv_layers.remove(u)
me.uv_layers.new(name='UVMap'); BODY = .81
P = np.array([v.co[:] for v in me.vertices]); fc = np.array([p.center[:] for p in me.polygons]); fn = np.array([p.normal[:] for p in me.polygons]); vi = np.array([p.vertices[:] for p in me.polygons])
q = P[vi]; cx = P[P[:, 2] > hz][:, 0].mean(); tree = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(int(x) for x in f) for f in vi]); face = (fc[:, 2] > z1 - .135 * H) & (np.abs(fc[:, 0] - cx) < .043 * H) & (fn[:, 1] < -.22)
for i in np.nonzero(face)[0]:  # chỉ nhận mặt thấy trọn từ phía trước, nếu không hai mặt sẽ đè lên nhau trong mảng UV chiếu thẳng
    for p in (fc[i], *(fc[i] * .15 + q[i] * .85)):
        if tree.ray_cast(Vector((p[0], -3, p[2])), Vector((0, 1, 0)))[2] != i: face[i] = False; break
import subprocess, tempfile
td = tempfile.mkdtemp(); np.savez(td + '/a.npz', v=P.astype(np.float32), f=vi[~face].astype(np.uint32))
subprocess.run(['uv', 'run', '-q', '--with', 'xatlas', '--with', 'numpy', 'python', '-c', """import xatlas, numpy as np, sys
d = np.load(sys.argv[1] + '/a.npz'); a = xatlas.Atlas(); a.add_mesh(d['v'], d['f']); c = xatlas.ChartOptions(); c.max_iterations = 2; p = xatlas.PackOptions(); p.resolution = int(sys.argv[2]); p.padding = max(4, p.resolution // 330); p.bilinear = True; a.generate(c, p); m, i, u = a[0]; print('GEN xatlas', a.chart_count, 'mảng, lấp', a.utilization, a.width, a.height, 'tấm', a.atlas_count)
np.savez(sys.argv[1] + '/b.npz', u=u[i], w=a.width, h=a.height)""", td, str(int(SZ * BODY))], check=True)
B = np.load(td + '/b.npz'); assert len(B['u']) == int((~face).sum()); uv = np.zeros((len(vi), 3, 2)); g = B['u'].astype(np.float64); g = g * [float(B['w']), float(B['h'])] / max(float(B['w']), float(B['h'])) if g.max() <= 1.001 else g / max(float(B['w']), float(B['h'])); uv[~face] = g * BODY
fq = q[face][:, :, [0, 2]]; f0 = fq.min((0, 1)); fk = min((1 - BODY - .01) / np.ptp(fq[..., 0]), .98 / np.ptp(fq[..., 1])); uv[face] = (fq - f0) * fk + [BODY + .005, .01]; me.uv_layers[0].data.foreach_set('uv', uv.ravel()); log('uv xong, mặt', int(face.sum()), 'mặt rộng', int(np.ptp(fq[..., 0]) * fk * SZ), 'điểm ảnh')
# nướng từ lưới dày
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 1; MS = []
mat = bpy.data.materials.new('body'); mat.use_nodes = True; me.materials.clear(); me.materials.append(mat); n2 = mat.node_tree; tn = n2.nodes.new('ShaderNodeTexImage'); n2.nodes.active = tn
me.polygons.foreach_set('material_index', [0] * len(me.polygons)); hi.hide_render = False
for hm in hi.data.materials: nt = hm.node_tree; MS.append((nt, next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'), nt.nodes.new('ShaderNodeEmission')))
def bake(name, sock=None, normal=False):
    im = bpy.data.images.new(name, SZ, SZ, alpha=False, float_buffer=False); im.colorspace_settings.name = 'Non-Color' if name != 'color' else 'sRGB'; tn.image = im
    for nt, bs, mo, em in MS:
        if normal: nt.links.new(bs.outputs[0], mo.inputs['Surface']); continue
        for l in list(em.inputs['Color'].links): nt.links.remove(l)
        s = bs.inputs[sock]
        if s.is_linked: nt.links.new(s.links[0].from_socket, em.inputs['Color'])
        else: v = s.default_value; em.inputs['Color'].default_value = (v, v, v, 1) if isinstance(v, float) else v
        nt.links.new(em.outputs[0], mo.inputs['Surface'])
    bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    bpy.ops.object.bake(type='NORMAL' if normal else 'EMIT', use_selected_to_active=True, cage_extrusion=.006, max_ray_distance=.014, margin=SZ // 128); a = np.empty(SZ * SZ * 4, np.float32); im.pixels.foreach_get(a); log('nướng', name); return im, a.reshape(SZ, SZ, 4)
ci, C = bake('color', 'Base Color'); ri, Rg = bake('rough', 'Roughness'); mi, Mt = bake('metal', 'Metallic'); ni, _ = bake('normal', normal=True)
# vị trí và pháp tuyến từng điểm ảnh của ảnh vân
vn = np.array([v.normal[:] for v in me.vertices]); pos = np.zeros((SZ, SZ, 3), np.float32); nrm = np.zeros((SZ, SZ, 3), np.float32); mask = np.zeros((SZ, SZ), bool); isf = np.zeros((SZ, SZ), bool); T = uv * SZ - .5
for f in range(len(vi)):
    a, b, c = T[f]; x0, y0 = np.floor(T[f].min(0)).astype(int) - 1; x1, y1 = np.ceil(T[f].max(0)).astype(int) + 2; x0 = max(x0, 0); y0 = max(y0, 0); X, Y = np.meshgrid(np.arange(x0, min(x1, SZ)), np.arange(y0, min(y1, SZ))); D = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(D) < 1e-9: continue
    w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / D; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / D; w0 = 1 - w1 - w2; e = min(.6, 1 / max(.5, abs(D) ** .5)); g = (w0 > -e) & (w1 > -e) & (w2 > -e) & (~mask[Y, X] | ((w0 >= 0) & (w1 >= 0) & (w2 >= 0)))
    W = np.stack([w0[g], w1[g], w2[g]], 1); yy, xx = Y[g], X[g]; pos[yy, xx] = W @ P[vi[f]]; nrm[yy, xx] = W @ vn[vi[f]]; mask[yy, xx] = True; isf[yy, xx] = face[f]
yy, xx = np.nonzero(mask); X = pos[yy, xx].astype(np.float64); N = nrm[yy, xx].astype(np.float64); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9; log('điểm ảnh', len(X))
def smooth3(v, w, size, n=8, X=None):
    """Trung bình có trọng số theo ô không gian, chồng n lưới lệch nhau cho hết vệt ô; trả về (giá trị, tổng trọng số)."""
    X = globals()['X'] if X is None else X; v = v.reshape(len(v), -1); num = np.zeros(v.shape); den = np.zeros(len(v)); g = np.random.default_rng(5)
    for _ in range(n):
        q = np.floor(X / size + g.random(3)).astype(np.int64); k = (q[:, 0] + 4096) + (q[:, 1] + 4096) * 8192 + (q[:, 2] + 4096) * 67108864; _, inv = np.unique(k, return_inverse=True); d = np.bincount(inv, w); den += d[inv]
        for c in range(v.shape[1]): num[:, c] += np.bincount(inv, w * v[:, c])[inv]
    return num / np.maximum(den, 1e-9)[:, None], den / n
def spread(im, m):
    """Lấp nền giữa các mảng UV bằng màu gần nhất (tháp ảnh thu nhỏ dần) để ảnh thu nhỏ không lẫn nền."""
    h = im.shape[0]
    if h <= 2 or m.all(): return im
    a = (im * m[..., None]).reshape(h // 2, 2, h // 2, 2, -1).sum((1, 3)); c = m.reshape(h // 2, 2, h // 2, 2).sum((1, 3)); lo_ = spread(np.where(c[..., None] > 0, a / np.maximum(c, 1)[..., None], 0), c > 0) if (h // 2) % 2 == 0 else a / np.maximum(c, 1)[..., None]
    return np.where(m[..., None], im, np.repeat(np.repeat(lo_, 2, 0), 2, 1))
def load(p): im = bpy.data.images.load(p); w, h = im.size; a = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1]
def erode(a, n):
    for _ in range(n): b = a.copy(); b[1:] &= a[:-1]; b[:-1] &= a[1:]; b[:, 1:] &= a[:, :-1]; b[:, :-1] &= a[:, 1:]; a = b
    return a
def samp(im, px, py): h, w = im.shape[:2]; x = np.clip(px, 0, w - 1.01); y = np.clip(py, 0, h - 1.01); i = x.astype(int); j = y.astype(int); u = (x - i)[:, None]; v = (y - j)[:, None]; return im[j, i] * (1 - u) * (1 - v) + im[j, i + 1] * u * (1 - v) + im[j + 1, i] * (1 - u) * v + im[j + 1, i + 1] * u * v
S = np.empty(len(hi.data.vertices) * 3, np.float32); hi.data.vertices.foreach_get('co', S); S = S.reshape(-1, 3).astype(np.float64); tf = json.load(open(VD + '/transforms.json')); acc = np.zeros((len(X), 3)); ws = np.zeros(len(X)); G = 1024; fo = .5 / math.tan(tf.get('camera_angle_x', math.radians(20)) / 2)
def skl(c): return (c[..., 0] > .4) & (c[..., 0] > c[..., 1] * 1.08) & (c[..., 1] > c[..., 0] * .5) & (c[..., 2] > c[..., 0] * .5) & (c[..., 1] >= c[..., 2] * .87)
miss = (Rg[yy, xx, 0] < .004) & (C[yy, xx, :3].max(1) < .012)  # tia nướng trượt: lấp bằng vùng quanh
if miss.any():
    val = np.concatenate([C[yy, xx, :3], Rg[yy, xx, :1], Mt[yy, xx, :1]], 1).astype(np.float64); todo = miss.copy()
    for q_ in (.004, .01, .03):
        fv, fd = smooth3(val, (~miss).astype(float), q_ * H); g = todo & (fd > .5); val[g] = fv[g]; todo &= ~g
    C[yy, xx, :3] = val[:, :3]; Rg[yy, xx, 0] = val[:, 3]; Mt[yy, xx, 0] = val[:, 4]; log('lấp chỗ nướng trượt', int(miss.sum()))
C0 = C[yy, xx, :3].copy(); skin = (C0[:, 0] > .4) & (C0[:, 0] > C0[:, 1] * 1.1) & (C0[:, 1] > C0[:, 0] * .5) & (C0[:, 1] >= C0[:, 2] * .87) & (Mt[yy, xx, 0] < np.where(C0[:, 2] > C0[:, 1] * .68, .65, .4)); hd_ = X[:, 2] > z1 - .19 * H
frac = smooth3(skin.astype(float), np.ones(len(X)), .022 * H)[0][:, 0]; skin &= frac > .5  # chỉ vàng, nâu xen kẽ trên áo không phải da
near_ = smooth3(skin.astype(float), np.ones(len(X)), .012 * H)[0][:, 0]; mark = ~skin & ((C0[:, 1] >= C0[:, 2] * .85) | (near_ > .82)) & (near_ > np.where(X[:, 2] > z1 - .24 * H, .56, .72)) & (X[:, 2] < z1 - .15 * H)
skin |= mark  # vệt tối nhỏ lọt giữa da
inface = (X[:, 2] > z1 - .15 * H) & (X[:, 2] < z1 - .035 * H) & (np.abs(X[:, 0] - cx) < .04 * H) & (N[:, 1] < -.3)
isH = np.clip((X[:, 2] - zcut(X, z1, H, yf)) / ((.012 + .05 * np.clip((X[:, 1] - yf - .08 * H) / (.03 * H), 0, 1)) * H), 0, 1) if HEAD else np.zeros(len(X)); G_ = []; W0 = []
for vi_, fr in enumerate(tf['frames']):
    M = np.array(fr['transform_matrix']); R = M[:3, :3]; cam = M[:3, 3]; im = load(VD + '/' + fr['file_path']); W_ = im.shape[0]; al = erode(im[..., 3] > .9, 4)
    def proj(Q): d = Q - cam; z = -(d @ R[:, 2]); return .5 + fo * (d @ R[:, 0]) / z, .5 - fo * (d @ R[:, 1]) / z, z
    x, y, z = proj(S); zb = np.full((G, G), 1e3); np.minimum.at(zb, (np.clip((y * G).astype(int), 0, G - 1), np.clip((x * G).astype(int), 0, G - 1)), z)
    e = zb.copy()
    for _ in range(4):  # nở vật che thêm 4 điểm ảnh: ảnh vẽ không trùng khít lưới, tránh màu tay, tóc in lên da phía sau
        for ax in (0, 1): e = np.minimum(e, np.minimum(np.roll(e, 1, ax), np.roll(e, -1, ax)))
    x, y, z = proj(X); ok = z <= e[np.clip((y * G).astype(int), 0, G - 1), np.clip((x * G).astype(int), 0, G - 1)] + .008; ok &= al[np.clip((y * W_).astype(int), 0, W_ - 1), np.clip((x * W_).astype(int), 0, W_ - 1)]
    d = cam - X; d /= np.linalg.norm(d, axis=1, keepdims=True); w = np.clip((N * d).sum(1), 0, 1) ** 4 * ok; sm = samp(im[..., :3], x * W_ - .5, y * W_ - .5)
    if vi_ == 0:
        ms = erode(skl(im[..., :3]), 14).astype(np.float32)
        for ax in (0, 1):  # mép mềm 11 điểm ảnh
            ms = np.mean([np.roll(ms, k, ax) for k in range(-5, 6)], 0)
        rimok = np.maximum(np.clip((.027 * H - np.abs(X[:, 0] - cx)) / (.005 * H), 0, 1), ms[np.clip((y * W_).astype(int), 0, W_ - 1), np.clip((x * W_).astype(int), 0, W_ - 1)])
    G_.append((sm, (N * d).sum(1) * ok)); w00 = w.copy(); far = np.clip((.42 - np.linalg.norm(sm - C0, axis=1)) / .12, 0, 1); w = np.where((skin | skl(sm)) & (skin != skl(sm)), w * far, w)
    w = np.where((C0.max(1) < .22) & (sm.min(1) > .4), 0, w)  # chỗ tối mà ảnh trắng là viền nền lọt vào
    acc += sm * w[:, None]; ws += w; W0.append(w00 * ~((C0.max(1) < .22) & (sm.min(1) > .4)))
    if vi_ == 0: fx, fy, fok, fw = x * W_, y * W_, ok, np.clip((N * d).sum(1), 0, 1)
no_ = np.zeros(len(X)); tt_ = np.zeros(len(X))  # cả mảng bị coi là da mà ảnh vẽ thấy rõ là áo: tin ảnh vẽ
for sm, wq in G_: g = skin & (wq > .45) & (X[:, 2] < z1 - .17 * H); no_ += g * ~skl(sm); tt_ += g
cf_, cd_ = smooth3((no_ / np.maximum(tt_, 1)), (tt_ > 0).astype(float), .012 * H); wrong = skin & (cf_[:, 0] > .65) & (cd_ > 20) & (X[:, 2] < z1 - .17 * H); skin &= ~wrong; mark &= ~wrong; log('da nhận nhầm', int(wrong.sum()))
if wrong.any(): acc[wrong] = sum(sm * w[:, None] for (sm, _), w in zip(G_, W0))[wrong]; ws[wrong] = sum(W0)[wrong]
b = np.clip(ws / .3, 0, 1)[:, None]; b = b * b * (3 - 2 * b); base = C0.copy()
if HEAD:  # đầu giữ vân của bản dựng riêng (sạch hơn ảnh chiếu), chỉ chỉnh tông da và tóc cho bằng ảnh vẽ
    for nm_, sel in (('da', skin), ('tóc', ~skin & (Mt[yy, xx, 0] < .5) & (np.abs(X[:, 0] - cx) > .02 * H))):
        a_ = []; o_ = []
        for sm, wq in G_: g = sel & (isH > .9) & (wq > .75) & (skl(sm) == skin); a_.append(sm[g]); o_.append(C0[g])
        a_ = np.concatenate(a_); o_ = np.concatenate(o_)
        if len(a_) < 500: continue
        gn = np.clip(np.median(a_, 0) / np.maximum(np.median(o_, 0), .01), .6, 1.9); like = np.linalg.norm(C0 - np.median(o_, 0), axis=1) < .3; base = np.where((sel & like & (isH > 0))[:, None], np.clip(C0 * gn, 0, 1), base); log('tông', nm_, gn.round(2), len(a_))
    from mathutils.kdtree import KDTree  # mẩu tối lẻ nằm giữa da: lấy màu da quanh nó
    hz_ = np.nonzero(isH > 0)[0]; pk = np.random.default_rng(1).permutation(hz_)[:50000]; kd = KDTree(len(pk)); [kd.insert(X[i], n) for n, i in enumerate(pk)]; kd.balance(); bad = np.nonzero(~skin & (isH > 0) & (np.abs(X[:, 0] - cx) < .05 * H) & (X[:, 2] < z1 - .05 * H) & ((np.abs(X[:, 0] - cx) > .026 * H) | (X[:, 2] < z1 - .115 * H)))[0]; n_ = 0
    if len(bad):
        _, first, inv = np.unique(np.round(X[bad] / (.001 * H)).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); fx_ = np.full((len(first), 3), np.nan)
        for j, i in enumerate(first):
            nb = pk[[a[1] for a in kd.find_n(X[bad[i]], 40)]]; g = skin[nb]
            if g.mean() > .55: fx_[j] = np.median(base[nb[g]], 0)
        v_ = fx_[inv]; g = ~np.isnan(v_[:, 0]); base[bad[g]] = v_[g]; n_ = int(g.sum())
    log('vá mẩu tối', n_); b = b * (1 - isH[:, None])
# màu dựng ở chỗ ảnh không chiếu tới: kéo tông về màu ảnh vẽ của vùng cùng màu gần đó
ph = acc / np.maximum(ws, 1e-9)[:, None]; cov = (b[:, 0] > .9).astype(float); lab = np.concatenate([np.round(np.log2(base + .03) / 1.6), ], 1); ku = np.unique(lab, axis=0, return_inverse=True)[1].ravel(); fix = base.copy()
for u in np.unique(ku):
    m_ = ku == u
    if (cov * m_).sum() < 400: continue
    n1, d1 = smooth3(ph, cov * m_, .06 * H, 4); n0, _ = smooth3(base, cov * m_, .06 * H, 4); gA = (np.median(ph[m_ & (cov > 0)], 0) + .05) / (np.median(base[m_ & (cov > 0)], 0) + .05); gL = (n1 + .05) / (n0 + .05); t_ = np.clip(d1 / 40, 0, 1)[:, None]; fix[m_] = np.clip(base * np.clip(gL * t_ + gA * (1 - t_), .5, 2), 0, 1)[m_]
l1, _ = smooth3(fix, np.ones(len(X)), .01 * H, 4); var = np.sqrt(np.maximum(smooth3((fix - l1) ** 2, np.ones(len(X)), .01 * H, 4)[0], 0).sum(1)); cw = ((b[:, 0] > .6) & ~skin).astype(float); g1, gd = smooth3(ph, cw, .07 * H, 6)
for sz_ in (.07, .05): g1, gd = smooth3(ph, cw * np.exp(-((ph - g1) ** 2).sum(1) / .02), sz_ * H, 6)  # màu chủ đạo quanh đó, bỏ hoa văn
hue = lambda c: (c + .06) / (c + .06).sum(1, keepdims=True); odd = np.maximum(np.clip((np.linalg.norm(hue(l1) - hue(g1), axis=1) - .07) / .05, 0, 1), np.clip((np.abs(l1 - g1).mean(1) - .2) / .08, 0, 1)) * np.clip((.09 - var) / .03, 0, 1) * (gd > 30) * ~skin * (1 - b[:, 0])  # mảng phẳng lạc màu ở chỗ ảnh vẽ không thấy: lấy màu vùng đã vẽ quanh nó
qb = np.round(l1 / .16).astype(int); ub, ib = np.unique(qb, axis=0, return_inverse=True); ib = ib.ravel(); _, td = smooth3(ph[:, :1], cw, .07 * H, 3)
for q in range(len(ub)):  # màu này vốn có nhiều ở vùng đã vẽ gần đó (vải xanh cạnh giáp bạc) thì không phải lạc
    m_ = (ib == q) & (odd > .05)
    if m_.sum() > 50: _, nd = smooth3(ph[:, :1], cw * (np.linalg.norm(ph - ub[q] * .16, axis=1) < .17), .07 * H, 3); odd[m_] *= np.clip((.16 - nd[m_] / np.maximum(td[m_], 1)) / .08, 0, 1)
blk = np.clip((.5 - (l1.mean(1) + .01) / (g1.mean(1) + .01)) / .12, 0, 1) * (g1.mean(1) < .35) * np.clip((.06 - var) / .02, 0, 1) * (gd > 30) * ~skin * (1 - b[:, 0]); odd = np.maximum(odd, blk)  # đồ tối bị dựng thành đen kịt ở chỗ ảnh vẽ không thấy
if json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'characters.json'))).get(os.path.basename(OUT)[:-4], {}).get('dark'):  # áo tối toàn thân: gom cả mảng đen nhỏ, viền gắt
    l2, _ = smooth3(fix, np.ones(len(X)), .004 * H, 4); odd = np.maximum(odd, np.clip((.62 - (l2.mean(1) + .01) / (g1.mean(1) + .01)) / .15, 0, 1) * (g1.mean(1) < .35) * (gd > 30) * ~skin * (1 - b[:, 0]))
fix = fix * (1 - odd[:, None]) + (g1 + (fix - l1) * .6) * odd[:, None]; log('mảng lạc màu', int((odd > .5).sum())); base = base * isH[:, None] + fix * (1 - isH[:, None])
col = base * (1 - b) + acc / np.maximum(ws, 1e-9)[:, None] * b
if HEAD:  # tóc quanh chỗ nối sau lưng: hai bản đè nhau nên lốm đốm; kéo màu dọc theo lọn từ trên và dưới vào
    dc = np.abs(X[:, 2] - zcut(X, z1, H, yf)) / H; cr = col / (col.sum(1, keepdims=True) + .05); ht = ~skin & (Mt[yy, xx, 0] < .5) & (X[:, 1] > yf + .06 * H) & (X[:, 2] > z1 - .1 * H); hr = ~skin & (Mt[yy, xx, 0] < .5) & (X[:, 1] > yf + .06 * H) & (np.linalg.norm(cr - np.median(cr[ht], 0), axis=1) < .16); hv, hd2 = smooth3(col, (hr & (dc > .009) & (dc < .05)).astype(float), .005 * H, 8, X * [1, 1, .1]); t_ = np.clip((.02 - dc) / .01, 0, 1) * hr * (ZB > ZC) * (hd2 > 3); col = col * (1 - t_[:, None]) + hv * t_[:, None]; log('nối tóc', int((t_ > 0).sum()))
# da: xóa loang, giữ nguyên ảnh ở giữa mặt; độ nhám san đều theo vùng cùng chất liệu
core = (np.abs(X[:, 0] - cx) < .03 * H) & (X[:, 2] > z1 - .125 * H) & (N[:, 1] < -.2) if FACE != '-' else np.zeros(len(X), bool)
fr2 = smooth3((skl(col) & (skin | (Mt[yy, xx, 0] < .4))).astype(float), np.ones(len(X)), .022 * H)[0][:, 0]; skc = skl(col) & (fr2 > .55) & ~mark & (skin | ((b[:, 0] > .5) & (Mt[yy, xx, 0] < .4)))
if mark.any():  # tô bóng in cứng bằng da sạch xung quanh, từ gần ra xa
    todo = mark.copy()
    for sz_ in (.012, .025, .05, .1): sv, sd = smooth3(col, (skc & ~mark).astype(float), sz_ * H); g = todo & (sd > 30); col[g] = sv[g]; todo &= ~g
    mark &= ~todo; log('bóng in cứng', int(mark.sum()), 'còn', int(todo.sum())); skc |= mark
for sz_ in (.018, .009): sv, sd = smooth3(col, skc.astype(float), sz_ * H); like = np.clip(1.5 - np.linalg.norm(col - sv, axis=1) / .2, 0, 1); k_ = (skc | (skin & ~core)) & ~core; mixk = np.where(mark, 1, np.where(skc, .75 * like, .9)) * k_ * np.clip(sd / 30, 0, 1); col = col * (1 - mixk[:, None]) + sv * mixk[:, None]
sk_ = skc | skin; face_ = np.clip(1.6 - np.hypot((X[:, 0] - cx) / (.04 * H), (X[:, 2] - (z1 - .085 * H)) / (.05 * H)) / 1, 0, 1) * (N[:, 1] < .2) if FACE != '-' else np.zeros(len(X))
def level(sel, k, size, ref, lim=(.6, 1.7)):  # san tông: phần tần số thấp kéo về một màu chung, giữ chi tiết
    if sel.sum() < 2000: return
    lf, ld = smooth3(col, sel.astype(float), size * H); g = np.clip((np.median(col[ref], 0) + .02) / (lf + .02), *lim); w = (k * np.clip(ld / 30, 0, 1))[:, None]; col[sel] = np.clip(col * (g * w + 1 - w), 0, 1)[sel]
if sk_.sum() > 2000: level(sk_, .75 * (1 - face_), .03, sk_ & (b[:, 0] > .5) & (X[:, 2] < z1 - .14 * H) if (sk_ & (b[:, 0] > .5) & (X[:, 2] < z1 - .14 * H)).sum() > 2000 else sk_)
if HEAD and ZB > ZC:  # tóc dài xõa lưng
    cr = col / (col.sum(1, keepdims=True) + .05); ht = ~sk_ & (Mt[yy, xx, 0] < .5) & (X[:, 1] > yf + .05 * H) & (X[:, 2] > z1 - .1 * H); hr = ~sk_ & (Mt[yy, xx, 0] < .6) & (X[:, 1] > yf + .05 * H) & (X[:, 2] > z1 - .42 * H) & (np.linalg.norm(cr - np.median(cr[ht], 0), axis=1) < .16) & (np.linalg.norm(col - np.median(col[ht], 0), axis=1) < .24); level(hr, np.full(len(X), .7), .025, ht, (.75, 1.35))
for q in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'characters.json'))).get(os.path.basename(OUT)[:-4], {}).get('paint', []):  # chỗ tóc che khi vẽ nên máy đoán sai chất liệu: tô lại
    zz = (X[:, 2] - z0) / H; m_ = (zz > q['z'][0]) & (zz < q['z'][1]) & (np.abs(X[:, 0] - cx) < q['x'] * H) & (X[:, 1] > np.median(X[(zz > q['z'][0]) & (zz < q['z'][1]) & (np.abs(X[:, 0] - cx) < q['x'] * H), 1])) & (col.mean(1) > q['lum']); col[m_] = np.array(q['rgb']) * (1 + (col[m_].mean(1, keepdims=True) - col[m_].mean()) * .4); sk_ &= ~m_; skc &= ~m_; skin &= ~m_; log('tô lại', int(m_.sum()))
ro = Rg[yy, xx, 0].astype(np.float64); me_ = Mt[yy, xx, 0].astype(np.float64); r1 = np.zeros(len(X))
for m_ in (skc | skin, ~(skc | skin) & (me_ >= .5), ~(skc | skin) & (me_ < .5)): rv, _ = smooth3(ro, m_.astype(float), .02 * H); r1[m_] = rv[m_, 0]
lo_r = np.where(skc | skin, .52, np.where(me_ >= .5, .3, .5)); ro = np.maximum(r1 * .8 + ro * .2, lo_r); Rg[yy, xx, 0] = ro; mv_, _ = smooth3(me_, np.ones(len(X)), .004 * H); Mt[yy, xx, 0] = np.where(skc | skin, 0, mv_[:, 0])
NA = np.empty(SZ * SZ * 4, np.float32); ni.pixels.foreach_get(NA); NA = NA.reshape(SZ, SZ, 4); eb = isf & (pos[..., 2] > z1 - .102 * H) & (pos[..., 2] < z1 - .062 * H); NA[eb & (HEAD is None)] = (.5, .5, 1, 1); mm = np.zeros(mask.shape, bool); mm[yy, xx] = miss; NA[mm] = (.5, .5, 1, 1); nv = NA[..., :3] * 2 - 1; mk = mask.astype(np.float32); acc_n = nv * mk[..., None]; wn_ = mk.copy()
for ax in (0, 1): acc_n = acc_n * 2 + np.roll(acc_n, 1, ax) + np.roll(acc_n, -1, ax); wn_ = wn_ * 2 + np.roll(wn_, 1, ax) + np.roll(wn_, -1, ax)
nv = np.where(mask[..., None], acc_n / np.maximum(wn_, 1e-6)[..., None], nv); fl = np.ones(mask.shape, np.float32) * .85; fl[yy, xx] = np.where(skc | skin, .35, .85); nv[..., :2] *= fl[..., None]; nv /= np.linalg.norm(nv, axis=2, keepdims=True) + 1e-9; NA[..., :3] = spread(nv * .5 + .5, mask); ni.pixels.foreach_set(NA.ravel()); ni.update()
# ảnh cận mặt: chỉ da mặt và viền tóc sát mặt
kf = np.zeros(len(X))
if FACE != '-': F = load(FACE); n = F.shape[0]; u = (fx - FC[0]) / FC[2]; v = (fy - FC[1]) / FC[2]; r = np.hypot((u - .5) / .27, (v - .43) / .38); kf = np.clip((1 - r) / .15, 0, 1) * np.clip((fw - .32) / .4, 0, 1) * isf[yy, xx] * rimok; col = col * (1 - kf[:, None]) + samp(F[..., :3], u * n - .5, v * n - .5) * kf[:, None]
log('chiếu ảnh', round(float((b > .5).mean()), 3), 'mặt', int((kf > .5).sum()))
C[yy, xx, :3] = col
C[..., :3] = spread(C[..., :3], mask)  # lan màu ra ngoài mép mảng UV
C[..., 3] = 1; ci.pixels.foreach_set(C.ravel()); ci.update()
orm = np.ones((SZ, SZ, 4), np.float32); orm[..., 1] = spread(Rg[..., :1], mask)[..., 0]; orm[..., 2] = spread(Mt[..., :1], mask)[..., 0]; oi = bpy.data.images.new('orm', SZ, SZ, alpha=False); oi.colorspace_settings.name = 'Non-Color'; oi.pixels.foreach_set(orm.ravel())
L = n2.links; pb = next(x for x in n2.nodes if x.type == 'BSDF_PRINCIPLED'); tn.image = ci; L.new(tn.outputs[0], pb.inputs['Base Color']); o_ = n2.nodes.new('ShaderNodeTexImage'); o_.image = oi; sp = n2.nodes.new('ShaderNodeSeparateColor'); L.new(o_.outputs[0], sp.inputs[0]); L.new(sp.outputs[1], pb.inputs['Roughness']); L.new(sp.outputs[2], pb.inputs['Metallic']); nn = n2.nodes.new('ShaderNodeTexImage'); nn.image = ni; nm = n2.nodes.new('ShaderNodeNormalMap'); L.new(nn.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], pb.inputs['Normal'])
for i in (ci, oi, ni): i.pack()
bpy.data.objects.remove(hi); only(lo); bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=False, export_attributes=True, export_yup=True); log('xong', OUT, os.path.getsize(OUT) // 1000, 'KB')
