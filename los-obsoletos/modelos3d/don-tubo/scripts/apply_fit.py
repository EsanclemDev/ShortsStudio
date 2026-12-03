import sys, bpy, json
sys.path.insert(0,'/tmp/dt')
exec(open('/tmp/dt/fit.py').read().split("def iou")[0].replace("cam=stage.setup(res=(176,320), samples=1, cam_pos=(2.5,-12.5,3.3))","cam=stage.setup(res=(704,1280), samples=1, cam_pos=(2.5,-12.5,3.3))"))
p=json.load(open('/tmp/dt/fit_params.json')); apply(p)
# guardar blend con cámara ajustada (sin luces de stage: se añaden al renderizar)
bpy.ops.wm.save_as_mainfile(filepath='/tmp/dt/dontubo_saludo_v4.blend')
