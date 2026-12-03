"""Escena de render común: luces, suelo sombra, cámara 9:16. Importar desde otros scripts."""
import bpy, math
from mathutils import Vector

def setup(res=(540, 960), samples=24, target=(0, 0, 3.1), cam_pos=(3.0, -11.5, 3.6), lens=50):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'Medium High Contrast'
    sc.render.fps = 24
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.22, 0.22, 0.22, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    # suelo que sólo recibe sombra
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    fl = bpy.context.active_object; fl.is_shadow_catcher = True; fl.name = 'suelo'
    def area(name, loc, energy, size, col=(1, 1, 1)):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.size = size; d.color = col
        o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
        dirv = Vector(target) - Vector(loc); o.rotation_euler = dirv.to_track_quat('-Z', 'Y').to_euler()
        return o
    area('clave', (-6, -8, 9), 2000, 6, (1.0, 0.95, 0.88))
    area('relleno', (8, -7, 4), 900, 8, (0.85, 0.9, 1.0))
    area('contra', (2, 8, 8), 1800, 4, (1.0, 0.9, 0.8))
    cd = bpy.data.cameras.new('cam'); cd.lens = lens
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam)
    cam.location = cam_pos
    cam.rotation_euler = (Vector(target) - Vector(cam_pos)).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = cam
    return cam
