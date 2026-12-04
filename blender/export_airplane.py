
import bpy, os, json, io, contextlib, logging
sc = bpy.data.scenes["Airplane"]; bpy.context.window.scene = sc
d = os.path.expanduser("~/WaitWut-3D/models")
root = bpy.data.collections["Airplane"]
objs = list(root.all_objects)
for o in objs:
    o.hide_viewport = False; o.hide_render = False
    try: o.hide_set(False)
    except RuntimeError: pass
for o in bpy.data.objects:
    try: o.select_set(False)
    except RuntimeError: pass
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
sel = len(bpy.context.selected_objects)
out = os.path.join(d, "airplane.glb")
logging.disable(logging.CRITICAL); buf = io.StringIO()
with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, use_active_scene=True, export_apply=True,
                              export_yup=True, export_cameras=False, export_lights=False, export_extras=True)
logging.disable(logging.NOTSET)
parts = {c.name: sorted(o.name for o in c.all_objects if o.type == 'MESH' and not o.name.endswith("_Frame") and not o.name.startswith("Seats_Row")) for c in root.children}
hinges = []
for o in bpy.data.collections["Rigs"].objects:
    h = {"name": o.name}
    for k in o.keys():
        if k != "hardened":
            v = o[k]; h[k] = list(v) if hasattr(v, "__len__") and not isinstance(v, str) else v
    h["children"] = [c.name for c in o.children if c.type == 'MESH']
    hinges.append(h)
json.dump({"model": "Airbus A320-class (stylised livery), metres, Blender Z-up nose +X; glTF Y-up", "layers": parts, "hinges": hinges},
          open(os.path.join(d, "airplane-parts.json"), "w"), indent=1)
bpy.ops.wm.save_mainfile()
print(sel, "selected of", len(objs), round(os.path.getsize(out) / 1e6, 2), "MB")
