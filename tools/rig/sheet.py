# Blender: chụp mặt trước và mặt bên của mô hình thô, chuẩn hóa cao 1.0, để đọc tọa độ khớp.
import bpy, sys, os, mathutils
args = sys.argv[sys.argv.index('--') + 1:]
src, out, slugs = args[0], args[1], args[2:]
for s in slugs:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(src, s + '.glb'))
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    pts = [o.matrix_world @ v.co for o in ms for v in o.data.vertices]
    lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]
    h = hi[2] - lo[2]
    print('DIM', s, [round((hi[i] - lo[i]) / h, 3) for i in range(3)], 'cx', round((hi[0] + lo[0]) / 2 / h, 3), 'cy', round((hi[1] + lo[1]) / 2 / h, 3), 'tris', sum(len(o.data.polygons) for o in ms))
    cx = (hi[0] + lo[0]) / 2; cy = (hi[1] + lo[1]) / 2; cz = (hi[2] + lo[2]) / 2
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'TEXTURE'
    sc.render.resolution_x = sc.render.resolution_y = 600; sc.render.film_transparent = True
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = h * 1.2; cam.data.clip_end = 1000
    for name, d in (('f', (0, -1, 0)), ('s', (1, 0, 0))):
        cam.location = (cx + d[0] * h * 5, cy + d[1] * h * 5, cz)
        cam.rotation_euler = (1.5707963, 0, 0 if name == 'f' else 1.5707963)
        sc.render.filepath = os.path.join(out, f'{s}_{name}.png'); bpy.ops.render.render(write_still=True)
