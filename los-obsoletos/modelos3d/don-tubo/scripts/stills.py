import sys, bpy, math
sys.path.insert(0, '/tmp/dt'); import stage
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
out = sys.argv[-1]
cam = stage.setup(res=(360, 640), samples=12)
from mathutils import Vector
for name, ang in (('frente', 0), ('tres_cuartos', 35), ('lado', 90), ('espalda', 180)):
    r = 12.0; a = math.radians(ang)
    pos = Vector((r*math.sin(a), -r*math.cos(a), 3.6))
    cam.location = pos
    cam.rotation_euler = (Vector((0, 0, 3.1)) - pos).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.render.filepath = f'{out}_{name}.png'
    bpy.ops.render.render(write_still=True)
