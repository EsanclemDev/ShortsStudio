import sys, bpy
sys.path.insert(0, '/tmp/dt'); import stage
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
stage.setup(res=(704,1280), samples=1, cam_pos=(2.5,-12.5,3.3)); bpy.context.scene.camera=bpy.data.objects['cam']
sc=bpy.context.scene; sc.cycles.use_denoising=False
sc.world.node_tree.nodes['Background'].inputs[0].default_value=(0,0,0,1)
sc.render.film_transparent=False
bpy.data.objects['suelo'].hide_render=True
for o in bpy.data.objects:
    if o.type=='LIGHT': o.hide_render=True
m=bpy.data.materials.new('prof'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
cd=nt.nodes.new('ShaderNodeCameraData'); mr=nt.nodes.new('ShaderNodeMapRange')
mr.inputs[1].default_value=10.5; mr.inputs[2].default_value=14.5; mr.inputs[3].default_value=1.0; mr.inputs[4].default_value=0.15
e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial')
nt.links.new(cd.outputs['View Z Depth'],mr.inputs[0]); nt.links.new(mr.outputs[0],e.inputs[1]); nt.links.new(e.outputs[0],o.inputs[0])
body=bpy.data.objects['DonTubo']
for i in range(len(body.material_slots)): body.material_slots[i].material=m
sc.view_settings.view_transform='Standard'; sc.view_settings.look='None'
sc.render.filepath=sys.argv[-1]; bpy.ops.render.render(animation=True)
