"""Ajusta las proporciones de Don Tubo a las de Kling mediante escalas de hueso (sin tocar malla ni texturas)."""
import sys, bpy
from mathutils import Vector, Matrix
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
rig = bpy.data.objects['DonTubo_rig']; P = rig.pose.bones; B = rig.data.bones
S = {  # (x, y=a lo largo del hueso, z)
 'head': (1.22, 1.12, 1.25), 'chest': (1.28, 1.0, 1.18), 'spine': (1.25, 1.0, 1.15), 'hips': (1.22, 1.0, 1.12),
 'neck': (1.2, 0.7, 1.2),
}
for s in 'LR':
    S.update({f'upper_arm.{s}': (1.4, 1.0, 1.4), f'forearm.{s}': (1.4, 0.95, 1.4), f'hand.{s}': (1.4, 1.35, 1.4),
              f'thigh.{s}': (1.25, 0.78, 1.25), f'shin.{s}': (1.25, 0.75, 1.25), f'foot.{s}': (1.3, 1.25, 1.3),
              f'shoulder.{s}': (1.0, 1.25, 1.0)})
for b in B:
    if b.name in S or (b.parent and b.parent.name in S and not b.name.startswith(('finger', 'thumb', 'antenna'))):
        b.inherit_scale = 'NONE'
for n, sc in S.items(): P[n].scale = sc
bpy.context.view_layer.update()
# bajar el cuerpo para que las botas toquen el suelo
body = bpy.data.objects['DonTubo']
dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg)
minz = min((ev.matrix_world @ v.co).z for v in ev.data.vertices)
P['root'].location = (0, 0, 0)
# root apunta a +Y mundo: su eje local Z = mundo -Z? se calcula en mundo
pb = P['root']; M = pb.matrix.copy(); M.translation.z -= minz; pb.matrix = M
bpy.context.view_layer.update()
print('bajado', round(minz, 3))
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
