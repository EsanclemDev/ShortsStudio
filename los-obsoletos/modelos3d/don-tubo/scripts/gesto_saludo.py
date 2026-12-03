"""Gesto de prueba «saludo»: 84 fotogramas a 24 fps. Uso: python gesto_saludo.py <in.blend> <out.blend>"""
import sys, math, bpy
sys.path.insert(0, '/tmp/dt')
from posekit import *
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
rig = bpy.data.objects['DonTubo_rig']; P = rig.pose.bones
sc = bpy.context.scene; sc.frame_start, sc.frame_end = 1, 84

def palm_rest(s):
    b = rig.data.bones[f'hand.{s}']; d = (b.tail_local - b.head_local).normalized()
    w = Vector((0, -1, 0)); return (w - d*w.dot(d)).normalized()

def palm_now(s):
    pb = P[f'hand.{s}']; b = pb.bone
    return (pb.matrix.to_3x3() @ (b.matrix_local.to_3x3().inverted() @ palm_rest(s))).normalized()

def fingers(s, curl):
    n = palm_now(s)
    for f in ['finger0', 'finger1', 'finger2', 'finger3']:
        pb = P[f'{f}.{s}']; d = axis(pb)
        bend(pb, d.cross(n), curl)
    pb = P[f'thumb.{s}']; d = axis(pb); bend(pb, d.cross(n), curl*0.6)

def relaxed_arm(s, sway=0.0, curl=0.45):
    sg = -1 if s == 'R' else 1
    aim(P[f'upper_arm.{s}'], (sg*0.38, -0.10 + sway, -1))
    aim(P[f'forearm.{s}'], (sg*0.22, -0.35 + sway, -1))
    aim(P[f'hand.{s}'], (sg*0.15, -0.30 + sway, -1))
    face(P[f'hand.{s}'], palm_rest(s), (-sg, 0.2, 0))   # palma hacia el muslo
    fingers(s, curl)

def pose(t_wave=None, lift=1.0, head_tilt=0.0, nod=0.0, lean=0.0, ant=(0, 0), breath=0.0, curlR=0.45):
    reset(rig)
    bend(P['spine'], (0, 1, 0), lean*0.5 + breath*0.0)
    bend(P['spine'], (1, 0, 0), -breath)
    bend(P['chest'], (0, 1, 0), lean*0.5)
    bend(P['chest'], (0, 0, 1), -lean*0.6)
    bend(P['neck'], (1, 0, 0), nod*0.5)
    bend(P['head'], (0, 1, 0), head_tilt)
    bend(P['head'], (1, 0, 0), nod*0.5)
    bend(P['antenna.R'], (0, 1, 0), ant[0]); bend(P['antenna.R'], (1, 0, 0), ant[1])
    bend(P['antenna.L'], (0, 1, 0), ant[0]*0.9); bend(P['antenna.L'], (1, 0, 0), -ant[1])
    relaxed_arm('L', sway=0.03*lift)
    if t_wave is None and lift == 0:
        relaxed_arm('R', curl=curlR)
    else:
        # brazo derecho arriba (entre reposo y saludo según lift)
        rel_u = Vector((-0.38, -0.10, -1)).normalized(); up_u = Vector((-1.0, -0.45, -0.05)).normalized()
        rel_f = Vector((-0.22, -0.35, -1)).normalized(); up_f = Vector((-0.60, -0.55, 1)).normalized()
        aim(P['upper_arm.R'], rel_u.slerp(up_u, lift) if hasattr(rel_u, 'slerp') else rel_u.lerp(up_u, lift))
        aim(P['forearm.R'], rel_f.lerp(up_f, lift).normalized())
        if t_wave is not None:
            bend(P['forearm.R'], (0, 1, 0), 0.32*math.sin(t_wave) - 0.15)
        aim(P['hand.R'], axis(P['forearm.R']) + Vector((0, -0.1, 0)))
        face(P['hand.R'], palm_rest('R'), Vector((0, -1, 0)).lerp(Vector((1, 0.2, 0)), 1-lift))
        if t_wave is not None:
            bend(P['hand.R'], (0, 1, 0), 0.25*math.sin(t_wave - 0.9))
        fingers('R', curlR)

K = []
K.append((1,  dict(lift=0, curlR=0.45)))
K.append((8,  dict(lift=0, nod=0.06, breath=0.02, curlR=0.5)))                 # anticipación
K.append((18, dict(lift=1.0, t_wave=0.0, head_tilt=0.08, lean=0.06, nod=-0.05, curlR=0.05, ant=(0.10, 0.05))))
for i, f in enumerate(range(24, 67, 6)):
    tw = (i+1)*math.pi/2
    K.append((f, dict(lift=1.0, t_wave=tw, head_tilt=0.08 + 0.03*math.sin(tw), lean=0.06, nod=-0.04,
                      curlR=0.05, ant=(0.12*math.sin(tw + 1.2), 0.05*math.cos(tw)))))
K.append((74, dict(lift=0.15, head_tilt=-0.03, nod=0.03, curlR=0.35, ant=(-0.12, -0.04))))
K.append((80, dict(lift=0, curlR=0.45, ant=(0.06, 0.02))))
K.append((84, dict(lift=0, curlR=0.45, ant=(-0.02, 0))))
store = []
for f, kw in K:
    pose(**kw)
    store.append((f, {pb.name: (pb.rotation_quaternion.copy(), pb.location.copy()) for pb in P}))
for f, st in store:
    for pb in P:
        q, l = st[pb.name]; pb.rotation_quaternion = q; pb.location = l
    key(rig, f)
sc.frame_set(1)
# ---- cara en pantalla: secuencia de imágenes por fotograma
import os, shutil
FACES = sys.argv[-3]  # carpeta con las 12 caras recortadas
seqdir = os.path.join(os.path.dirname(os.path.abspath(sys.argv[-1])), 'cara_saludo'); os.makedirs(seqdir, exist_ok=True)
names = sorted(os.listdir(FACES))
def F(k): return os.path.join(FACES, names[k])
plan = {}
for f in range(1, 85):
    if f < 12: k = 0                      # neutra
    elif f < 21: k = 3                    # sonrisa al levantar la mano
    elif f < 47: k = [5, 7, 6, 3, 8, 5, 6, 3, 7][((f-21)//3) % 9]   # «¡Hola, muchacho!»
    elif f < 72: k = 3                    # sonrisa
    else: k = 4                           # vuelve a serio
    plan[f] = k
    shutil.copy(F(k), os.path.join(seqdir, f'cara_{f:04d}.png'))
img = bpy.data.images.load(os.path.join(seqdir, 'cara_0001.png')); img.source = 'SEQUENCE'
m = bpy.data.materials['Pantalla']; nt = m.node_tree; b = nt.nodes['Principled BSDF']
tex = nt.nodes['CARA']; tex.image = img
tex.image_user.frame_duration = 84; tex.image_user.frame_start = 1; tex.image_user.frame_offset = 0
tex.image_user.use_auto_refresh = True
uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'cara'; nt.links.new(uv.outputs[0], tex.inputs[0])
nt.links.new(tex.outputs[0], b.inputs['Base Color'])
nt.links.new(tex.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 0.35
b.inputs['Roughness'].default_value = 0.2; b.inputs['Coat Weight'].default_value = 0.3
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
print('OK keys', len(K))
