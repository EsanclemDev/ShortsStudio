import sys, bpy, numpy as np, json
sys.path.insert(0,'/tmp/dt'); import stage
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='/tmp/dt/dontubo_saludo_v3.blend')
cam=stage.setup(res=(176,320), samples=1, cam_pos=(2.5,-12.5,3.3))
sc=bpy.context.scene; sc.frame_set(1); sc.cycles.use_denoising=False
sc.render.filepath='/tmp/dt/fit.png'; sc.render.image_settings.color_mode='RGBA'
bpy.data.objects['suelo'].hide_render=True
for o in bpy.data.objects:
    if o.type=='LIGHT': o.hide_render=True
P=bpy.data.objects['DonTubo_rig'].pose.bones
from PIL import Image
K=np.array(Image.fromarray(np.load('/tmp/kl/k1_mask.npy').astype(np.uint8)*255).resize((176,320)))>127
body=bpy.data.objects['DonTubo']
def apply(p):
    P['head'].scale=(p['hx'],p['hy'],p['hz'])
    for n in ('chest','spine'): P[n].scale=(p['tx'],1,p['tz'])
    P['hips'].scale=(p['tx']*0.96,1,p['tz'])
    for s in 'LR':
        for n in ('upper_arm','forearm'): P[f'{n}.{s}'].scale=(p['ar'],p['al'],p['ar'])
        P[f'hand.{s}'].scale=(p['hs'],p['hs'],p['hs'])
        P[f'thigh.{s}'].scale=(p['lr'],p['ll'],p['lr']); P[f'shin.{s}'].scale=(p['lr'],p['ll'],p['lr'])
        P[f'foot.{s}'].scale=(p['fs'],p['fs'],p['fs'])
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get(); ev=body.evaluated_get(dg)
    mz=min((ev.matrix_world@v.co).z for v in ev.data.vertices)
    pb=P['root']; M=pb.matrix.copy(); M.translation.z-=mz; pb.matrix=M; bpy.context.view_layer.update()
    tgt=Vector((0,0,p['cz'])); pos=Vector((p['cx'],-p['cd'],p['ch']))
    cam.location=pos; cam.rotation_euler=(tgt-pos).to_track_quat('-Z','Y').to_euler()
def iou(p):
    apply(p); bpy.ops.render.render(write_still=True)
    A=np.asarray(Image.open('/tmp/dt/fit.png'))[:,:,3]>100
    return (A&K).sum()/(A|K).sum()
p=dict(hx=1.22,hy=1.12,hz=1.25,tx=1.28,tz=1.18,ar=1.4,al=1.0,hs=1.4,lr=1.25,ll=0.77,fs=1.3,cx=2.5,cd=12.5,ch=3.3,cz=3.1)
step=dict(hx=.1,hy=.1,hz=.1,tx=.1,tz=.1,ar=.1,al=.08,hs=.1,lr=.1,ll=.06,fs=.1,cx=.8,cd=1.0,ch=.4,cz=.3)
best=iou(p); print('start',best,flush=True)
for it in range(4):
    for k in p:
        for sgn in (1,-1):
            q=dict(p); q[k]+=sgn*step[k]; v=iou(q)
            if v>best: best,p=v,q; print(it,k,round(best,3),flush=True); break
    for k in step: step[k]*=0.6
json.dump(p,open('/tmp/dt/fit_params.json','w')); print('final',best,p)
