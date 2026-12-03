"""Etapas para el Short «how it's made»: clay, malla, rayos X con esqueleto, textura.
Uso: python etapas.py <modelo.blend> <prefijo_salida>"""
import sys, bpy
sys.path.insert(0, '/tmp/dt'); import stage
from mathutils import Vector

SRC, OUT = sys.argv[-2], sys.argv[-1]

def load():
    bpy.ops.wm.open_mainfile(filepath=SRC)
    stage.setup(res=(720, 1280), samples=24, cam_pos=(4.5, -11.8, 3.6))
    return bpy.data.objects['DonTubo'], bpy.data.objects['DonTubo_rig']

def single_mat(body, m):
    body.data.materials.clear(); body.data.materials.append(m)
    for p in body.data.polygons: p.material_index = 0

def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m

def render(tag):
    bpy.context.scene.render.filepath = f'{OUT}_{tag}.png'
    bpy.ops.render.render(write_still=True)

def emission(name, col, strength):
    m = mat(name); nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); e.inputs[1].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0]); return m

def bones_mesh(rig, m):
    import bmesh
    me = bpy.data.meshes.new('huesos'); bm = bmesh.new()
    for b in rig.data.bones:
        if b.name == 'root': continue
        h, t = b.head_local, b.tail_local
        d = (t - h); L = d.length
        r = 0.035 + 0.04*min(L, 1.0)
        # octaedro tipo hueso de Blender
        z = d.normalized(); x = z.orthogonal().normalized(); y = z.cross(x)
        mid = h + d*0.15
        ring = [bm.verts.new(mid + (x*c + y*s)*r) for c, s in ((1, 0), (0, 1), (-1, 0), (0, -1))]
        vh = bm.verts.new(h); vt = bm.verts.new(t)
        for i in range(4):
            bm.faces.new((vh, ring[i], ring[(i+1) % 4])); bm.faces.new((vt, ring[(i+1) % 4], ring[i]))
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r*0.9, matrix=__import__('mathutils').Matrix.Translation(h))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('huesos', me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    return o

# 1. textura final (referencia)
body, rig = load(); render('4_textura')

# 2. arcilla
body, rig = load()
m = mat('arcilla'); b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.55, 0.55, 0.56, 1); b.inputs['Roughness'].default_value = 0.55
single_mat(body, m); render('1_arcilla')

# 3. malla (arcilla + alambre)
body, rig = load()
m = mat('malla'); nt = m.node_tree; b = nt.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.5, 0.5, 0.52, 1)
w = nt.nodes.new('ShaderNodeWireframe'); w.inputs[0].default_value = 0.012; w.use_pixel_size = False
e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (0.1, 0.8, 1.0, 1); e.inputs[1].default_value = 3
mx = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes['Material Output']
nt.links.new(w.outputs[0], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2])
nt.links.new(mx.outputs[0], out.inputs[0])
# reducir subdivisión visual: la malla ya está horneada; se ve densa (es lo esperado)
single_mat(body, m); render('2_malla')

# 4. rayos X + esqueleto
body, rig = load()
w = bpy.context.scene.world.node_tree.nodes['Background']; w.inputs[0].default_value = (0.005, 0.01, 0.02, 1)
for l in [o for o in bpy.data.objects if o.type == 'LIGHT']: l.hide_render = True
bpy.context.scene.render.film_transparent = False
m = mat('rayosx'); nt = m.node_tree; nt.nodes.clear()
lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = 0.35
e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (0.25, 0.65, 1.0, 1)
mathn = nt.nodes.new('ShaderNodeMath'); mathn.operation = 'MULTIPLY'; mathn.inputs[1].default_value = 4.0
tr = nt.nodes.new('ShaderNodeBsdfTransparent'); add = nt.nodes.new('ShaderNodeAddShader')
out = nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(lw.outputs['Facing'], mathn.inputs[0]); nt.links.new(mathn.outputs[0], e.inputs[1])
nt.links.new(e.outputs[0], add.inputs[0]); nt.links.new(tr.outputs[0], add.inputs[1]); nt.links.new(add.outputs[0], out.inputs[0])
single_mat(body, m)
bpy.data.objects['suelo'].hide_render = True
bones_mesh(rig, emission('hueso', (1.0, 0.95, 0.8), 6))
render('3_rayosx')
print('OK')
