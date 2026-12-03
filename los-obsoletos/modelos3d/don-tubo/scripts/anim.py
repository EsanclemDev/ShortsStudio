import sys, bpy
sys.path.insert(0, '/tmp/dt'); import stage
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
stage.setup(res=(720,1280), samples=16, cam_pos=(2.5,-12.5,3.3))
sc=bpy.context.scene
sc.render.filepath=sys.argv[-1]
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
bpy.ops.render.render(animation=True)
