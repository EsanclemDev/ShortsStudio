"""Kit de poses en espacio mundo para los rigs de Los Obsoletos (armature en el origen, sin escala).
Todas las funciones trabajan sobre la pose actual; llamar en orden padre → hijo."""
import bpy, math
from mathutils import Vector, Quaternion, Matrix

def upd():
    bpy.context.view_layer.update()

def reset(rig):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
    upd()

def rot_world(pb, q):
    M = pb.matrix.copy(); h = M.translation.copy()
    pb.matrix = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h) @ M
    upd()

def aim(pb, d):
    cur = (pb.tail - pb.head)
    rot_world(pb, cur.rotation_difference(Vector(d).normalized()))

def axis(pb):
    return (pb.tail - pb.head).normalized()

def twist(pb, ang):
    rot_world(pb, Quaternion(axis(pb), ang))

def face(pb, local_n, target):
    """Gira el hueso sobre su eje para que la normal local (en reposo) apunte a target."""
    a = axis(pb)
    n = (pb.matrix.to_3x3() @ (pb.bone.matrix_local.to_3x3().inverted() @ Vector(local_n))).normalized()
    t = Vector(target); n -= a*n.dot(a); t -= a*t.dot(a)
    if n.length < 1e-5 or t.length < 1e-5: return
    n.normalize(); t.normalize()
    ang = math.atan2(a.dot(n.cross(t)), n.dot(t))
    twist(pb, ang)

def bend(pb, world_axis, ang):
    rot_world(pb, Quaternion(Vector(world_axis).normalized(), ang))

def key(rig, frame):
    for pb in rig.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        pb.keyframe_insert('location', frame=frame)
