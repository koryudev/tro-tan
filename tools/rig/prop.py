# Vũ khí Pixal3D -> vật nhẹ: bỏ mảnh rác, giảm mặt, trải UV, nướng màu, nhám, kim loại, normal từ lưới dày. Mặt trước quay về +z của glTF.
# blender -b --factory-startup -P tools/rig/prop.py -- <raw.glb> <ra.glb> [tam giác] [cỡ vân]
import bpy, bmesh, sys, math
A = sys.argv[sys.argv.index('--') + 1:]; TRIS = int(A[2]) if len(A) > 2 else 9000; SZ = int(A[3]) if len(A) > 3 else 1024
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=A[0]); hi = [o for o in bpy.context.scene.objects if o.type == 'MESH'][0]
def only(*o): bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in o]; bpy.context.view_layer.objects.active = o[-1]
only(hi); hi.parent and bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); hi.rotation_mode = 'XYZ'; hi.rotation_euler = (0, 0, math.pi); bpy.ops.object.transform_apply(rotation=True)
import numpy as np, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from shell import shell
# nền trắng của ảnh vẽ bị dựng thành tấm giấy giữa các khe: bỏ các mặt trắng trước khi bọc vỏ
nt = hi.data.materials[0].node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); im = bs.inputs['Base Color'].links[0].from_node.image; w_, h_ = im.size; px = np.empty(w_ * h_ * 4, np.float32); im.pixels.foreach_get(px); px = px.reshape(h_, w_, 4); me = hi.data; nf = len(me.polygons); uv = np.empty(nf * 6, np.float32); me.uv_layers[0].data.foreach_get('uv', uv); u = uv.reshape(-1, 3, 2).mean(1)
F = np.empty(nf * 3, np.int32); me.loops.foreach_get('vertex_index', F); F = F.reshape(-1, 3); c = px[(u[:, 1] * h_).astype(int) % h_, (u[:, 0] * w_).astype(int) % w_, :3]; bad = (c.min(1) > .55) & (np.ptp(c, 1) < .16); V = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3).astype(np.float64)
lo = shell(V, F[~bad], np.ptp(V, 0).max() / 900); print('PROP giấy trắng', int(bad.sum()), '/', nf, 'vỏ', len(lo.data.polygons)); only(lo)
m = lo.modifiers.new('d', 'DECIMATE'); m.ratio = TRIS / len(lo.data.polygons); bpy.ops.object.modifier_apply(modifier='d'); lo.data.shade_smooth()
for u in list(lo.data.uv_layers): lo.data.uv_layers.remove(u)
lo.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 1; mat = bpy.data.materials.new('w'); mat.use_nodes = True; lo.data.materials.clear(); lo.data.materials.append(mat); N, L = mat.node_tree.nodes, mat.node_tree.links; tn = N.new('ShaderNodeTexImage'); N.active = tn
mo = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); em = nt.nodes.new('ShaderNodeEmission'); I = {}
for name, sock in (('color', 'Base Color'), ('rough', 'Roughness'), ('metal', 'Metallic'), ('normal', None)):
    im = I[name] = bpy.data.images.new(name, SZ, SZ, alpha=False); im.colorspace_settings.name = 'sRGB' if name == 'color' else 'Non-Color'; tn.image = im
    if sock:
        s = bs.inputs[sock]
        if s.is_linked: nt.links.new(s.links[0].from_socket, em.inputs['Color'])
        nt.links.new(em.outputs[0], mo.inputs['Surface'])
    else: nt.links.new(bs.outputs[0], mo.inputs['Surface'])
    only(hi, lo); bpy.ops.object.bake(type='EMIT' if sock else 'NORMAL', use_selected_to_active=True, cage_extrusion=.004, max_ray_distance=.012, margin=8)
import numpy as np
# nền trắng của ảnh vẽ lọt vào khe giữa các gai: thay bằng màu kim loại tối; gốc tọa độ đặt ở tâm cán chứ không ở giữa khung bao
c = np.empty(SZ * SZ * 4, np.float32); I['color'].pixels.foreach_get(c); c = c.reshape(-1, 4); w = np.clip((c[:, :3].min(1) - .5) / .12, 0, 1) * (np.ptp(c[:, :3], 1) < .22); c[:, :3] = c[:, :3] * (1 - w[:, None]) + np.array([.2, .16, .11]) * w[:, None]; I['color'].pixels.foreach_set(c.ravel()); print('PROP nền trắng', round(float((w > .5).mean()), 4))
P = np.array([v.co[:] for v in hi.data.vertices]); z0, z1 = P[:, 2].min(), P[:, 2].max(); g = P[(P[:, 2] > z0 + .3 * (z1 - z0)) & (P[:, 2] < z0 + .35 * (z1 - z0))]; o_ = (g.min(0) + g.max(0)) / 2; lo.data.transform(__import__('mathutils').Matrix.Translation((-o_[0], -o_[1], 0)))
a = {k: np.empty(SZ * SZ * 4, np.float32) for k in ('rough', 'metal')}; [I[k].pixels.foreach_get(v) for k, v in a.items()]; o = np.ones(SZ * SZ * 4, np.float32); o[1::4] = np.maximum(a['rough'][0::4], .28); o[2::4] = a['metal'][0::4]; oi = bpy.data.images.new('orm', SZ, SZ, alpha=False); oi.colorspace_settings.name = 'Non-Color'; oi.pixels.foreach_set(o)
pb = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); tn.image = I['color']; L.new(tn.outputs[0], pb.inputs['Base Color']); t2 = N.new('ShaderNodeTexImage'); t2.image = oi; sp = N.new('ShaderNodeSeparateColor'); L.new(t2.outputs[0], sp.inputs[0]); L.new(sp.outputs[1], pb.inputs['Roughness']); L.new(sp.outputs[2], pb.inputs['Metallic']); t3 = N.new('ShaderNodeTexImage'); t3.image = I['normal']; nm = N.new('ShaderNodeNormalMap'); L.new(t3.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], pb.inputs['Normal'])
for i in (I['color'], oi, I['normal']): i.pack()
bpy.data.objects.remove(hi); only(lo); bpy.ops.export_scene.gltf(filepath=A[1], export_format='GLB', use_selection=True, export_yup=True); print('PROP', A[1], len(lo.data.polygons))
