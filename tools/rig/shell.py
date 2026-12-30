# Lưới dựng từ ảnh bị rách, chồng lớp và gập ngược: bọc lại một lớp vỏ kín quanh nó (mặt cách đều cỡ một ô) rồi thu vỏ về đúng chỗ.
import bpy, bmesh, openvdb
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def labels(f, n):
    """Nhãn mảng liền nhau của từng đỉnh."""
    par = np.arange(n)
    while True:
        m = par[f].min(1); new = par.copy(); [np.minimum.at(new, f[:, c], m) for c in range(3)]; new = new[new]; new = new[new]
        if (new == par).all(): return par
        par = new
def cloth(hi, V0, cuts, hem, tris=240000, fine=(80000, 50000, 30000)):
    """Chỗ nào là vạt váy, tà áo: trên bản giảm mặt của lưới gốc (các lớp còn tách nhau), bỏ vỏ trong rồi gom mảng rời dưới từng mức cắt; gộp vài mức giảm mặt vì mỗi mức đứt cầu nối ở chỗ khác nhau. Trả về hàm: đỉnh, pháp tuyến -> mức cắt (0 = không phải vải), tính theo chiều cao 1."""
    z0, H = V0[:, 2].min(), np.ptp(V0[:, 2]); low = z0 + (max(cuts) + .03) * H
    def dec(o, n): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
    o = hi.copy(); o.data = hi.data.copy(); bpy.context.scene.collection.objects.link(o); dec(o, tris)
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.normal_update(); tr = BVHTree.FromBMesh(bm); DR = np.random.default_rng(1).normal(size=(26, 3)); DR = [Vector(d / np.linalg.norm(d)) for d in DR]; inner = set()
    for f in bm.faces:
        c = f.calc_center_median()
        if c.z > low: continue
        c = c + f.normal * 3e-4
        if tr.ray_cast(c, f.normal)[0] is None or any(tr.ray_cast(c, d if d.dot(f.normal) > 0 else -d)[0] is None for d in DR): continue
        inner.add(f)
    bmesh.ops.delete(bm, geom=[f for f in inner if all(g in inner for e in f.edges for g in e.link_faces)], context='FACES'); bm.to_mesh(o.data); bm.free(); L = []
    for q in fine:
        p = o.copy(); p.data = o.data.copy(); bpy.context.scene.collection.objects.link(p); dec(p, q); bm = bmesh.new(); bm.from_mesh(p.data); bmesh.ops.triangulate(bm, faces=bm.faces); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.verts.index_update(); V = np.array([v.co[:] for v in bm.verts]); F = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); bpy.data.objects.remove(p); n_ = (V - [0, 0, z0]) / H; top = np.zeros(len(V))
        for zc in cuts:
            idx = np.nonzero((n_[F, 2] < zc).all(1))[0]; f = F[idx]; par = labels(f, len(V)); used = np.unique(f); u, inv = np.unique(par[used], return_inverse=True); lo = np.full(len(u), 9.); np.minimum.at(lo, inv, n_[used, 2]); ax = np.full(len(u), 9.); np.minimum.at(ax, inv, np.abs(n_[used, 0])); ok = (lo > .05) & (ax < .15) & (np.bincount(inv) >= 12) & (lo > hem - .08); top[used] = np.maximum(top[used], ok[inv] * zc)
        L.append((BVHTree.FromPolygons(V.tolist(), F.tolist()), np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), np.median(top[F], 1)))
    bpy.data.objects.remove(o)
    def at(P, N):
        out = np.zeros(len(P))
        for tr, fn, tf in L:
            for i in np.nonzero(P[:, 2] < low)[0]:
                best = 9; t = 0
                for co, _, k, d in tr.find_nearest_range(Vector(P[i]), .006 * H):
                    d += .004 * H * (fn[k] @ N[i] < 0)
                    if d < best: best = d; t = tf[k]
                if best == 9: t = tf[tr.find_nearest(Vector(P[i]))[2]]
                out[i] = max(out[i], t)
        return out
    return at
def shell(V, F, vx, name='lo'):
    """V, F: đỉnh và tam giác; vx: cỡ ô. Trả về vật mới kín nước, chưa có UV."""
    iso = 1.25 * vx; gr = openvdb.FloatGrid.createLevelSetFromPolygons(V, triangles=F.astype(np.uint32), transform=openvdb.createLinearTransform(vx), halfWidth=3.0); wp, wt, wq = gr.convertToPolygons(iso, 0.0); wq = wq.astype(np.int64); wt = wt.astype(np.int64)
    wf = np.concatenate([wt.reshape(-1, 3), wq[:, [0, 1, 2]], wq[:, [0, 2, 3]]]); par = labels(wf, len(wp))
    co = np.unique(par[wf[:, 0]], return_inverse=True)[1].ravel(); wp = wp.astype(np.float64); a, b, c = (wp[wf[:, k]] - V.mean(0) for k in range(3)); vol = np.bincount(co, (a * np.cross(b, c)).sum(1) / 6); cnt = np.bincount(co); sg = np.sign(vol[np.argmax(cnt)]); ok = (vol * sg > 0) & (cnt > cnt.max() * .002); wf = wf[ok[co]]  # mảng lộn trong ra ngoài là hốc bên trong: bỏ
    if sg < 0: wf = wf[:, ::-1]
    us, inv = np.unique(wf, return_inverse=True); wp = wp[us]; wf = inv.reshape(-1, 3); nf = len(wf); me = bpy.data.meshes.new(name); me.vertices.add(len(wp)); me.vertices.foreach_set('co', wp.astype(np.float32).ravel()); me.loops.add(nf * 3); me.loops.foreach_set('vertex_index', wf.astype(np.int32).ravel()); me.polygons.add(nf); me.polygons.foreach_set('loop_start', np.arange(0, nf * 3, 3, dtype=np.int32)); me.update(calc_edges=True)
    wn = np.empty(len(wp) * 3, np.float32); me.vertices.foreach_get('normal', wn); me.vertices.foreach_set('co', (wp - wn.reshape(-1, 3) * iso * .85).astype(np.float32).ravel()); me.update(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
