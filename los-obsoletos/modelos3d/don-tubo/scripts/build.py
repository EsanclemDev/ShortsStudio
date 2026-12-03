"""Don Tubo: modelo 3D procedural + rig + texturas proyectadas desde el turnaround.
Uso: python build.py <tex_pad.png> <out.blend>
Unidades: 1 u = 100 px del turnaround (1536x1024). Personaje mira a -Y, Z arriba.
"""
import sys, math, bpy, bmesh
from mathutils import Vector, Matrix, Quaternion

import os; TEX, OUT = os.path.abspath(sys.argv[-2]), sys.argv[-1]
IMG_W, IMG_H = 1536, 1024
GROUND_PX = 820
VIEWS = {  # centro x (px) de cada vista
    'front': 234, 'side': 510, 'back': 903,
}

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------------------------------------------------------------- materiales
img = bpy.data.images.load(TEX)

def mat_proj(name, rough=0.6):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img
    uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'proj'
    nt.links.new(uv.outputs[0], t.inputs[0]); nt.links.new(t.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough
    return m

def mat_flat(name, col, rough=0.5, metal=0.0, sss=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (0.3, 0.12, 0.06)
    return m

def srgb(r, g, b):
    f = lambda c: ((c/255+0.055)/1.055)**2.4 if c/255 > 0.04045 else c/255/12.92
    return (f(r), f(g), f(b))

M = {
    'proj': mat_proj('Proyeccion'),
    'skin': mat_flat('Piel', srgb(236, 150, 88), 0.45, sss=0.15),
    'gold': mat_flat('Oro', srgb(230, 170, 80), 0.25, 1.0),
    'black': mat_flat('Negro', srgb(25, 25, 28), 0.4),
    'screen': None,
}
# pantalla: cristal oscuro con entrada de textura de cara (apagada por defecto)
ms = bpy.data.materials.new('Pantalla'); ms.use_nodes = True
nt = ms.node_tree; b = nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (*srgb(70, 72, 74), 1)
b.inputs['Roughness'].default_value = 0.12
b.inputs['Coat Weight'].default_value = 1.0
fx = nt.nodes.new('ShaderNodeTexImage'); fx.name = 'CARA'; fx.label = 'Cara (textura opcional)'
M['screen'] = ms

# ---------------------------------------------------------------- utilidades
P = lambda px, py: Vector(((px - VIEWS['front'])/100, 0, (GROUND_PX - py)/100))
parts = []  # (obj, bones, material_key)

def finish(obj, bones, mat):
    obj.data.materials.append(M[mat])
    parts.append((obj, bones, mat))
    return obj

def bake(obj):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg))
    obj.modifiers.clear(); old = obj.data; obj.data = me
    bpy.data.meshes.remove(old)
    me.transform(obj.matrix_world); obj.matrix_world = Matrix.Identity(4)

def rbox(name, center, size, bevel, bones, mat, subd=2, taper=None):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        if taper and v.co.z > 0:  # estrecha la parte superior en X
            v.co.x *= taper
        v.co = Vector((v.co.x*size[0]*2, v.co.y*size[1]*2, v.co.z*size[2]*2)) + Vector(center)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = bevel; bv.segments = 4; bv.limit_method = 'NONE'
    sd = o.modifiers.new('s', 'SUBSURF'); sd.levels = subd
    bake(o)
    return finish(o, bones, mat)

def sphere(name, center, scale, bones, mat, seg=24):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg//2, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x*scale[0], v.co.y*scale[1], v.co.z*scale[2])) + Vector(center)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    sd = o.modifiers.new('s', 'SUBSURF'); sd.levels = 1; bake(o)
    return finish(o, bones, mat)

def tube(name, pts, radii, bones, mat, segs=20, flat=1.0, ref=None, caps=True, sub=3):
    """Tubo a lo largo de una polilínea (re-muestreada) con radios interpolados y tapas redondas."""
    pts = [Vector(p) for p in pts]
    # re-muestreo para tener anillos suficientes en las articulaciones
    P2, R2 = [], []
    for i in range(len(pts)-1):
        for k in range(sub):
            t = k/sub
            P2.append(pts[i].lerp(pts[i+1], t)); R2.append(radii[i]*(1-t)+radii[i+1]*t)
    P2.append(pts[-1]); R2.append(radii[-1])
    pts, radii = P2, R2
    n = len(pts)
    tans = []
    for i in range(n):
        a = pts[max(i-1, 0)]; c = pts[min(i+1, n-1)]
        tans.append((c-a).normalized())
    rv = Vector(ref) if ref else (Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0)))
    nrm = (rv - tans[0]*rv.dot(tans[0])).normalized()
    rings = []
    # tapas: anillos extra
    def ring(c, t, nv, r):
        bvec = t.cross(nv)
        return [c + (nv*math.cos(2*math.pi*j/segs)*flat + bvec*math.sin(2*math.pi*j/segs))*r for j in range(segs)]
    if caps:
        for a in (1.0, 0.85, 0.55):  # semiesfera inicial
            ang = math.acos(a) if a < 1 else 0
            pass
    frames = []
    for i in range(n):
        if i > 0:
            nrm = (nrm - tans[i]*nrm.dot(tans[i])).normalized()
        frames.append((pts[i], tans[i], nrm.copy(), radii[i]))
    seq = []
    if caps:
        c, t, nv, r = frames[0]
        for th in (80, 60, 35):
            a = math.radians(th)
            seq.append((c - t*r*math.sin(a), t, nv, r*math.cos(a)))
    seq += frames
    if caps:
        c, t, nv, r = frames[-1]
        for th in (35, 60, 80):
            a = math.radians(th)
            seq.append((c + t*r*math.sin(a), t, nv, r*math.cos(a)))
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    rings = [[bm.verts.new(p) for p in ring(*s)] for s in seq]
    for i in range(len(rings)-1):
        for j in range(segs):
            bm.faces.new((rings[i][j], rings[i][(j+1) % segs], rings[i+1][(j+1) % segs], rings[i+1][j]))
    if caps:
        c0 = bm.verts.new(seq[0][0] - seq[0][1]*seq[0][3]*0.3)
        c1 = bm.verts.new(seq[-1][0] + seq[-1][1]*seq[-1][3]*0.3)
        for j in range(segs):
            bm.faces.new((c0, rings[0][(j+1) % segs], rings[0][j]))
            bm.faces.new((c1, rings[-1][j], rings[-1][(j+1) % segs]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o)
    sd = o.modifiers.new('s', 'SUBSURF'); sd.levels = 1; bake(o)
    return finish(o, bones, mat)

# ---------------------------------------------------------------- geometría
HEAD_C = Vector((0, 0.0, (GROUND_PX-364)/100))          # caja 110-358 x 258-470
rbox('cabeza', HEAD_C, (2.40/2, 1.50/2, 2.06/2), 0.28, ['head'], 'proj')
# pantalla (curva, sobresale un poco): 133-330 x 290-440
sc = P(232, 365); sc.y = -0.76
scr = sphere('pantalla', (sc.x, sc.y, sc.z), (0.98, 0.10, 0.74), ['head'], 'screen', seg=48)
# aplanar la parte trasera de la pantalla y redondear como rectángulo: escalar por superelipse
for v in scr.data.vertices:
    d = v.co - Vector((sc.x, sc.y, sc.z))
    ux, uz = d.x/0.98, d.z/0.74
    rr = math.hypot(ux, uz)
    if rr > 1e-4:
        # superelipse n=5 → esquina redondeada
        s = (abs(ux)**5 + abs(uz)**5) ** (-1/5) * rr
        v.co.x = sc.x + d.x*s; v.co.z = sc.z + d.z*s
    v.co.y = min(v.co.y, sc.y + 0.02)
# marco dorado de la pantalla
fr = rbox('marco', (sc.x, -0.74, sc.z), (1.03, 0.04, 0.80), 0.18, ['head'], 'gold', subd=2)
# perillas laterales (lado izq. de la imagen = -X): 100-110 x 315-415
for sx in ():
    rbox(f'panel_lateral_{sx}', (sx*1.21, 0.0, (GROUND_PX-365)/100), (0.05, 0.22, 0.48), 0.04, ['head'], 'gold', subd=1)
# pomo superior
tube('pomo', [(0, 0, 5.60), (0, 0, 5.86)], [0.15, 0.13], ['head'], 'black', segs=24, caps=False)
tube('pomo_oro', [(0, 0, 5.80), (0, 0, 5.92)], [0.17, 0.15], ['head'], 'gold', segs=24)
# antenas: base (234,252) → bolas (165,185) y (302,185)
for side, bx in (('R', 165), ('L', 302)):
    base = Vector((0, 0, 5.90)); top = P(bx, 186)
    tube(f'antena_{side}', [base, top], [0.025, 0.02], [f'antenna.{side}'], 'gold', segs=10, caps=False)
    sphere(f'bola_{side}', top, (0.12, 0.12, 0.12), [f'antenna.{side}'], 'gold')
# cuello
tube('cuello', [(0, -0.05, 3.25), (0, -0.05, 3.65)], [0.20, 0.19], ['neck', 'head'], 'skin', segs=20)
# torso (camisa): x 158-310, hombro y=485, cintura y=600, prof 0.95
rbox('torso', (0, -0.02, (GROUND_PX-545)/100), (1.50/2, 0.92/2, 1.18/2), 0.30, ['hips', 'spine', 'chest'], 'proj', taper=1.0)
rbox('cinturon', (0, -0.02, (GROUND_PX-612)/100), (1.52/2, 0.94/2, 0.26/2), 0.12, ['hips'], 'proj', subd=2)
rbox('hebilla', (0.06, -0.50, (GROUND_PX-612)/100), (0.20, 0.03, 0.12), 0.03, ['hips'], 'gold', subd=1)
rbox('caderas', (0, -0.04, (GROUND_PX-650)/100), (1.48/2, 0.86/2, 0.40/2), 0.2, ['hips'], 'proj')

# piernas: centros x 187 / 280 ; z 0.55..2.0
LEG = {'R': -0.47, 'L': 0.46}
for s, x in LEG.items():
    hip, knee, ank = Vector((x, -0.06, 1.95)), Vector((x, -0.08, 1.15)), Vector((x, -0.06, 0.55))
    tube(f'pierna_{s}', [hip, knee, ank], [0.37, 0.36, 0.37], [f'thigh.{s}', f'shin.{s}', 'hips'], 'proj', segs=24)
    # bota: x 130-215 / 250-340, z 0..0.65, y -0.9..0.3
    bx = -0.62 if s == 'R' else 0.61
    rbox(f'bota_{s}', (bx, -0.26, 0.33), (0.40, 0.56, 0.33), 0.16, [f'shin.{s}', f'foot.{s}'], 'proj', subd=2)
    rbox(f'suela_{s}', (bx, -0.26, 0.05), (0.41, 0.58, 0.05), 0.03, [f'foot.{s}'], 'black', subd=1)

# brazos (A-pose de la hoja, algo adelantados)
ARM = {}
for s, sg in (('R', -1), ('L', 1)):
    sh = Vector((sg*0.66, -0.05, 3.18))
    el = Vector((sg*1.00, -0.25, 2.80))
    wr = Vector((sg*1.30, -0.40, 2.52))
    ARM[s] = (sh, el, wr)
    tube(f'brazo_{s}', [sh - Vector((sg*0.1, 0, -0.02)), el, wr + (wr-el).normalized()*0.12],
         [0.19, 0.155, 0.14], [f'upper_arm.{s}', f'forearm.{s}', f'hand.{s}', 'chest'], 'skin', segs=20)
    # manga corta de la camisa
    tube(f'manga_{s}', [sh - Vector((sg*0.15, 0, 0)), sh.lerp(el, 0.55)], [0.30, 0.25],
         [f'upper_arm.{s}', 'chest'], 'proj', segs=24)
    # pulsera: oro en L (izquierda del personaje), negra en R
    d = (wr-el).normalized()
    tube(f'pulsera_{s}', [wr - d*0.10, wr + d*0.04], [0.175, 0.175], [f'forearm.{s}'], 'gold' if s == 'L' else 'black', segs=24, caps=False)
    # mano: palma + 5 dedos en el plano (d, v); normal de palma ≈ -Y
    w = Vector((0, -1, 0)); w = (w - d*w.dot(d)).normalized(); v = d.cross(w) * sg
    palm_c = wr + d*0.30
    o = sphere(f'palma_{s}', (0, 0, 0), (0.27, 0.23, 0.09), [f'hand.{s}'], 'skin')
    rot = Matrix((d, v, w)).transposed()  # columnas: x→d, y→v, z→w
    o.data.transform(Matrix.Translation(palm_c) @ rot.to_4x4());
    for i, (spread, ln) in enumerate([(-0.17, 0.34), (-0.06, 0.40), (0.05, 0.38), (0.15, 0.31)]):
        ang = spread*1.6
        base = palm_c + d*0.20 + v*spread*1.25
        dirf = (d*math.cos(ang) + v*math.sin(ang)).normalized()
        tube(f'dedo{i}_{s}', [base, base + dirf*ln*0.5, base + dirf*ln], [0.065, 0.06, 0.052],
             [f'hand.{s}', f'finger{i}.{s}'], 'skin', segs=12, ref=w, sub=2)
    # pulgar: hacia -v (lado interior/superior)
    tb = palm_c - v*0.18 - d*0.05
    tdir = (d*0.55 - v*0.8 - w*0.25).normalized()
    tube(f'pulgar_{s}', [tb, tb + tdir*0.17, tb + tdir*0.32], [0.075, 0.065, 0.055],
         [f'hand.{s}', f'thumb.{s}'], 'skin', segs=12, ref=w, sub=2)

# ---------------------------------------------------------------- UV proyectada
def to_uv(view, co):
    if view == 'front':
        px, py = VIEWS['front'] + co.x*100, GROUND_PX - co.z*100
    elif view == 'back':
        px, py = VIEWS['back'] - co.x*100, GROUND_PX - co.z*100
    else:  # lateral derecho, espejado para el izquierdo
        px, py = VIEWS['side'] - co.y*100, GROUND_PX - co.z*100
    return (px/IMG_W, 1 - py/IMG_H)

for o, bones, mat in parts:
    me = o.data
    uvl = me.uv_layers.new(name='proj')
    for poly in me.polygons:
        n = poly.normal
        if abs(n.x) > abs(n.y)*1.15:
            view = 'side'
        else:
            view = 'front' if n.y < 0 else 'back'
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uvl.data[li].uv = to_uv(view, co)
    for poly in me.polygons:
        poly.use_smooth = True
    uvc = me.uv_layers.new(name='cara')
    if o.name.startswith('pantalla'):
        for li, lp in enumerate(me.loops):
            co = me.vertices[lp.vertex_index].co
            uvc.data[li].uv = ((co.x - (sc.x - 0.98))/1.96, (co.z - (sc.z - 0.74))/1.48)
    me.uv_layers.active = uvl
    uvl.active_render = True

# ---------------------------------------------------------------- esqueleto
arm_data = bpy.data.armatures.new('DonTubo_rig')
rig = bpy.data.objects.new('DonTubo_rig', arm_data); scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
EB = arm_data.edit_bones
def bone(name, h, t, parent=None, roll=0.0, connect=False):
    b = EB.new(name); b.head = Vector(h); b.tail = Vector(t); b.roll = roll
    if parent: b.parent = EB[parent]; b.use_connect = connect
    return b
bone('root', (0, 0, 0), (0, 0.8, 0))
bone('hips', (0, -0.03, 1.85), (0, -0.03, 2.45), 'root')
bone('spine', (0, -0.03, 2.45), (0, -0.03, 2.95), 'hips', connect=True)
bone('chest', (0, -0.03, 2.95), (0, -0.03, 3.30), 'spine', connect=True)
bone('neck', (0, -0.05, 3.30), (0, -0.05, 3.60), 'chest', connect=True)
bone('head', (0, -0.05, 3.60), (0, -0.05, 5.60), 'neck', connect=True)
for side, bx in (('R', 165), ('L', 302)):
    bone(f'antenna.{side}', (0, 0, 5.90), tuple(P(bx, 186)), 'head')
for s, (sh, el, wr) in ARM.items():
    sg = -1 if s == 'R' else 1
    bone(f'shoulder.{s}', (sg*0.12, -0.05, 3.22), tuple(sh), 'chest')
    bone(f'upper_arm.{s}', tuple(sh), tuple(el), f'shoulder.{s}', connect=True)
    bone(f'forearm.{s}', tuple(el), tuple(wr), f'upper_arm.{s}', connect=True)
    d = (wr-el).normalized()
    bone(f'hand.{s}', tuple(wr), tuple(wr + d*0.42), f'forearm.{s}', connect=True)
    w = Vector((0, -1, 0)); w = (w - d*w.dot(d)).normalized(); v = d.cross(w)*sg
    palm_c = wr + d*0.30
    for i, (spread, ln) in enumerate([(-0.17, 0.34), (-0.06, 0.40), (0.05, 0.38), (0.15, 0.31)]):
        ang = spread*1.6
        base = palm_c + d*0.20 + v*spread*1.25
        dirf = (d*math.cos(ang) + v*math.sin(ang)).normalized()
        bone(f'finger{i}.{s}', tuple(base), tuple(base + dirf*ln), f'hand.{s}')
    tb = palm_c - v*0.18 - d*0.05
    tdir = (d*0.55 - v*0.8 - w*0.25).normalized()
    bone(f'thumb.{s}', tuple(tb), tuple(tb + tdir*0.32), f'hand.{s}')
for s, x in LEG.items():
    bone(f'thigh.{s}', (x, -0.06, 1.95), (x, -0.08, 1.15), 'hips')
    bone(f'shin.{s}', (x, -0.08, 1.15), (x, -0.06, 0.55), f'thigh.{s}', connect=True)
    bx = -0.62 if s == 'R' else 0.61
    bone(f'foot.{s}', (x, -0.06, 0.55), (bx, -0.80, 0.12), f'shin.{s}', connect=True)
bpy.ops.object.mode_set(mode='OBJECT')
rest = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm_data.bones}

# ---------------------------------------------------------------- pesos
def seg_dist(p, a, b):
    ab = b - a; t = max(0.0, min(1.0, (p-a).dot(ab)/ab.length_squared))
    return (p - (a + ab*t)).length

for o, bones, mat in parts:
    for bn in bones:
        o.vertex_groups.new(name=bn)
    for v in o.data.vertices:
        if len(bones) == 1:
            o.vertex_groups[bones[0]].add([v.index], 1.0, 'REPLACE'); continue
        ws = [1.0/(seg_dist(v.co, *rest[bn])**2 + 0.004)**2 for bn in bones]
        tot = sum(ws)
        for bn, wv in zip(bones, ws):
            if wv/tot > 0.01:
                o.vertex_groups[bn].add([v.index], wv/tot, 'REPLACE')

# unir en una malla
bpy.ops.object.select_all(action='DESELECT')
for o, _, _ in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0][0]
bpy.ops.object.join()
body = bpy.context.view_layer.objects.active; body.name = 'DonTubo'
bpy.ops.object.shade_smooth()
mod = body.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
body.parent = rig
rig.data.display_type = 'STICK'
for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print('OK', len(body.data.vertices), 'verts', len(rig.data.bones), 'bones')
