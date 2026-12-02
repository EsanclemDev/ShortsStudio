import assert from 'node:assert/strict';
import {cartoonRig,realisticLegPass,realisticLegs,realisticBenchGap,realisticTrunkLow,realisticDepth,realisticBackAt,realisticSeatTop,realisticBackGap,realisticLieSupport,realisticPelvisLow,realisticThighRoot,postureWeight,LIMB_R,BED_HALF_WIDTH,groundShift} from '../../src/engine/characters/CartoonCharacter3D';
import {Vector3} from 'three';
import {REALISTIC_LEG_SCALE,bodyLook} from '../../src/engine/characters/Appearance';
import {soleBottom,SOLE_DROP} from '../../src/engine/characters/RealisticShoe';
import {seatPose,upperToLocal,BENCH_TOP,headCenterY,LIE_HEIGHT,PIVOT,POSTURES,BODY_LANDMARKS,type Posture} from '../../src/engine/characters/BodyPosture';
import {TORSO_BASE,TORSO_PROFILE,PELVIS_PROFILE,PELVIS_DEPTH,UPPER_ARM_RADII,deltoidCap} from '../../src/engine/characters/SculptedTorso';
import {BENCH} from '../../src/engine/characters/LiftExercise';
// Personaje realista (piernas ×REALISTIC_LEG_SCALE): pies en el suelo, asiento bajo los glúteos con la base en el suelo, tumbado sobre el apoyo; el cartoon no cambia.
const K=REALISTIC_LEG_SCALE,look=bodyLook({realism:'realistic'}),LR=LIMB_R*look.limb,kR=LR*look.thigh*.78,gap=realisticBackGap(bodyLook({}).torso[1],look.torso[1]);
assert.ok(gap>.05&&gap<.1,`espalda realista menos profunda que la cartoon (${gap.toFixed(3)})`);
const at=(posture:Posture,s:number,lieHeight=LIE_HEIGHT)=>{const r=cartoonRig({posture,postureFrom:'stand',lieHeight,appearance:{realism:'realistic'}},{t:s,ts:s,sceneT:s}),bed=posture==='lie'?realisticLieSupport(look,K,lieHeight):undefined;return {r,bed,...realisticLegs(r.pose,K,r.groundK,postureWeight(x=>x==='lie',posture,'stand',r.settle),kR,bed?bed.gap:gap,bed?lieHeight:undefined)};};
const sole=(x:ReturnType<typeof at>)=>Math.min(...x.pose.legs.map(l=>l.toe[1]+soleBottom(l.ankle,l.toe)))+x.legLift;
const len=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
assert.ok(Math.abs(soleBottom([0,.281,.02],[0,.211,.12])+.09)<.002,'zapatilla plana: suela a −0,09 del dedo');
for(const posture of ['stand','sit','sitCrossLegs','squat','lie'] as const){
 const start=at(posture,0),mid=at(posture,.4),end=at(posture,3);
 for(const x of [start,mid,end])x.pose.legs.forEach((l,i)=>{const o=x.r.pose.legs[i];
  assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-9&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-9,`${posture}: longitudes ×K`);
  assert.ok(Math.abs(len(l.ankle,l.toe)-len(o.ankle,o.toe))<1e-9,`${posture}: pie sin estirar`);});
 // Al empezar (de pie) y en cualquier punto de un cambio con los pies en el suelo, la suela toca el suelo.
 assert.ok(Math.abs(sole(start))<.003,`${posture} t=0: suela en el suelo (${sole(start).toFixed(3)})`);
 if(posture!=='lie'){for(const x of [mid,end])assert.ok(Math.abs(sole(x))<.003,`${posture}: suela en el suelo (${sole(x).toFixed(3)})`);}
 else assert.ok(sole(end)>.4,'tumbado: pies sobre la cama, no en el suelo');
}
for(const posture of ['sit','sitCrossLegs'] as const){
 const end=at(posture,3),seated=seatPose(posture)!,top=realisticSeatTop(seated,K,look);
 const root=realisticThighRoot(look,end.pose,end.r.pelvis,end.pose.legs[0].hip),pelvis=realisticPelvisLow(look,end.pose)+end.legLift,thigh=end.pose.legs[0].hip[1]+root.center[1]-root.radius+end.legLift;
 assert.ok(Math.abs(Math.min(pelvis,thigh)-top)<.005,`${posture}: asiento tocando glúteos (hueco ${(Math.min(pelvis,thigh)-top).toFixed(3)})`);
 assert.ok(top>.52,'asiento realista más alto que el del cartoon (piernas más largas)');
}
// Tumbado en su cama (varias alturas): tronco (torso esculpido y pelvis, muestreados en anillo completo) apoyado en el colchón,
// rodillas, tobillos y talones sin atravesarlo, cabeza sobre la almohada, cama que cubre de la cabeza a los pies y longitudes exactas.
const W=.49*look.torso[0]*look.chest,D=.27*look.torso[1],hy=headCenterY(look.head)+look.neck;
for(const h of [.3,LIE_HEIGHT,.9])for(const s of [0,.6,1.2,3]){const x=at('lie',s,h),up=x.r.upper,lift=x.legLift,bed=x.bed!;
 x.pose.legs.forEach((l,i)=>{const o=x.r.pose.legs[i];assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-9&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-9&&Math.abs(len(l.ankle,l.toe)-len(o.ankle,o.toe))<1e-9,`tumbado t=${s}: longitudes`);});
 if(x.r.settle<1)continue;
 let trunk=realisticPelvisLow(look,x.pose);for(const [r,y] of TORSO_PROFILE)for(let k=0;k<48;k++){const a=k/48*2*Math.PI;trunk=Math.min(trunk,upperToLocal([Math.cos(a)*r*W,TORSO_BASE+y,Math.sin(a)*r*D*.8],up)[1]);}
 assert.ok(Math.abs(trunk+lift-h)<.003,`tumbado h=${h}: tronco sobre el colchón (hueco ${(trunk+lift-h).toFixed(3)})`);
 for(const l of x.pose.legs){const low=Math.min(l.knee[1]-kR,l.ankle[1]-kR*2/3,l.toe[1]+soleBottom(l.ankle,l.toe))+lift-h;assert.ok(low>-.003&&low<.06,`tumbado h=${h}: pierna apoyada sin atravesar (${low.toFixed(3)})`);
  assert.ok(l.toe[2]<bed.zFeet&&l.toe[2]>0,'la cama llega a los pies');}
 let head=Infinity;for(const [cy,cz,ry,rz] of [[.02,0,.64,.55],[.24,-.06,.47,.55]])for(let k=0;k<72;k++){const f=k/72*2*Math.PI;head=Math.min(head,upperToLocal([0,hy+(cy+ry*Math.cos(f))*look.head,(cz+rz*Math.sin(f))*look.head],up)[1]);}
 assert.ok(Math.abs(head+lift-(h+bed.pillow))<.01,`tumbado h=${h}: cabeza sobre la almohada (${(head+lift-h-bed.pillow).toFixed(3)})`);
 assert.ok(bed.pillow>.05&&bed.pillow<.2&&bed.zHead<upperToLocal([0,hy,0],up)[2]-.2,'almohada y cabecero bajo la cabeza');}
// Cintura (tronco ↔ pelvis esculpidos): en cualquier postura y acción el borde abierto del tronco queda dentro de la pelvis (sin hueco)
// y la cinturilla no sobresale del tronco más que de pie en reposo (sin escalón). La pelvis lleva toda la inclinación del tronco (flexión de cadera),
// gira con la línea de caderas al andar (contra-rotación respecto a los hombros) y, sentada o tumbada, rueda sobre su apoyo sin hundirse ni despegarse.
{type F={offset:number[],lean:number,yaw:number};type Prof=readonly (readonly [number,number])[];
 const tz=D*.8/W,pz=PELVIS_DEPTH*tz;
 const toLocal=(p:number[],f:F)=>{const d=p.map((v,i)=>v-PIVOT[i]),cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),a=[d[0]*cy+d[2]*sy,d[1],-d[0]*sy+d[2]*cy],c=Math.cos(f.lean),s=Math.sin(f.lean);return [PIVOT[0]+f.offset[0]+a[0],PIVOT[1]+f.offset[1]+a[1]*c-a[2]*s,PIVOT[2]+f.offset[2]+a[1]*s+a[2]*c];};
 const toFrame=(p:number[],f:F)=>{const d=p.map((v,i)=>v-PIVOT[i]-f.offset[i]),c=Math.cos(f.lean),s=Math.sin(f.lean),a=[d[0],d[1]*c+d[2]*s,-d[1]*s+d[2]*c],cy=Math.cos(f.yaw),sy=Math.sin(f.yaw);return [PIVOT[0]+a[0]*cy-a[2]*sy,PIVOT[1]+a[1],PIVOT[2]+a[0]*sy+a[2]*cy];};
 const radAt=(pr:Prof,y:number)=>{for(let i=1;i<pr.length;i++){const [r0,y0]=pr[i-1],[r1,y1]=pr[i];if(y0!==y1&&(y-y0)*(y-y1)<=0)return r0+(r1-r0)*(y-y0)/(y1-y0);}return undefined;};
 // distancia por fuera de un torno elíptico (marco f); fuera de su altura cuenta como `miss`
 const out=(p:number[],f:F,pr:Prof,zr:number,miss:number)=>{const q=toFrame(p,f),R=radAt(pr,q[1]-TORSO_BASE),x=q[0]-PIVOT[0],z=q[2]-PIVOT[2];if(R===undefined)return miss;const rho=Math.hypot(x,z/zr);return Math.hypot(x,z)*(1-R*W/rho);};
 const ring=(r:number,y:number,zr:number,f:F,k:number)=>{const a=k/64*2*Math.PI;return toLocal([PIVOT[0]+Math.cos(a)*r*W,TORSO_BASE+y,PIVOT[2]+Math.sin(a)*r*W*zr],f);};
 const seam=(r:ReturnType<typeof cartoonRig>)=>{const torso={offset:r.upper.offset,lean:r.upper.lean,yaw:r.upper.twist},pelvis={offset:[r.pose.offset[0],r.pose.offset[1]+r.pelvis.rise,r.pose.offset[2]],lean:r.pelvis.lean,yaw:r.pelvis.yaw};let hole=-1,step=-1;
  for(let k=0;k<64;k++){hole=Math.max(hole,out(ring(TORSO_PROFILE[0][0],TORSO_PROFILE[0][1],tz,torso,k),pelvis,PELVIS_PROFILE,pz,1));
   for(const y of [.16,.18,.2,.215])step=Math.max(step,out(ring(radAt(PELVIS_PROFILE,y)!,y,pz,pelvis,k),torso,TORSO_PROFILE,tz,0));}return {hole,step};};
 const R=(inp:object,s:number)=>cartoonRig({...inp,appearance:{realism:'realistic'}},{t:s,ts:s,sceneT:s});
 const rest=seam(R({},3));assert.ok(rest.hole<-.02&&rest.step<.05,`de pie: cintura cerrada (${rest.hole.toFixed(3)}/${rest.step.toFixed(3)})`);
 const T=[0,.5,1,1.5,2,2.5,3],cases:[string,object,number[]][]=[];
 for(const po of POSTURES)cases.push([po,{posture:po,postureFrom:'stand'},T]);
 for(const lm of BODY_LANDMARKS)for(const po of ['stand','sit','sitCrossLegs','lie','kneel'])cases.push([`${po}+${lm}`,{posture:po,bodyTouch:lm},T]);
 for(const g of ['walk','jog','run'])cases.push([g,{locomotion:{gait:g}},Array.from({length:40},(_,i)=>i*.05)]);
 for(const a of ['climb','explain','think','wave','walk'])cases.push([a,{action:a},T]);
 for(const ex of ['squat','deadlift','benchPress','overheadPress'])cases.push([ex,{workout:{reps:3,period:2,exercise:ex}},T]);
 cases.push(['explain→walk',{action:'walk',actionFrom:'explain',actionBlend:.5,locomotion:{gait:'walk'}},T]);
 for(const [n,inp,ts] of cases)for(const s of ts){const r=R(inp,s),m=seam(r);
  assert.ok(m.hole<.01,`${n} t=${s}: hueco en la cintura (borde del tronco ${m.hole.toFixed(3)} fuera de la pelvis)`);
  assert.ok(m.step<rest.step+.035,`${n} t=${s}: escalón en la cintura (${m.step.toFixed(3)} > ${(rest.step+.035).toFixed(3)})`);
  if(r.pose.seat||r.lying){const low=realisticPelvisLow(look,{offset:[r.pose.offset[0],r.pose.offset[1]+r.pelvis.rise,r.pose.offset[2]],lean:r.pelvis.lean});
   assert.ok(Math.abs(low-realisticPelvisLow(look,r.pose))<1e-9,`${n}: la pelvis rueda sobre el apoyo sin hundirse ni despegarse`);}
  if(r.loco){const [l,rt]=r.pose.legs,hipYaw=Math.atan2(-(rt.hip[2]-l.hip[2]),rt.hip[0]-l.hip[0]);
   assert.ok(Math.abs(r.pelvis.yaw-hipYaw)<1e-9,`${n}: la pelvis gira con la línea de caderas`);
   assert.ok(Math.abs(r.pelvis.yaw)<1e-6||Math.sign(r.upper.twist)===-Math.sign(r.pelvis.yaw),`${n}: tronco en contra-rotación respecto a la pelvis`);}}
 // Antes la pelvis no seguía la inclinación de actuación: al tocarse el pie de pie quedaba un escalón de ~0,13.
 const touch=R({posture:'stand',bodyTouch:'foot'},3);assert.ok(touch.upper.lean-touch.pose.lean>.3&&Math.abs(touch.pelvis.lean-touch.upper.lean)<1e-9,'tocarse el pie: la pelvis acompaña la flexión del tronco');
}
// Cartoon (K=1): pose idéntica y sin elevación.
for(const posture of ['stand','sit','squat','lie'] as const){const r=cartoonRig({posture},{t:3,ts:3,sceneT:3}),c=realisticLegs(r.pose,1,r.groundK,1,kR);assert.equal(c.pose,r.pose);assert.equal(c.legLift,0);}
// De pie el realista sigue igual que antes: elevación = toe·(K−1)… − SOLE_DROP.
const st=at('stand',3),o=st.r.pose.legs[0],before=Math.max(0,o.toe[1]-Math.min(...st.pose.legs.map(l=>l.toe[1])))-SOLE_DROP;
assert.ok(Math.abs(st.legLift-before)<.003,'de pie: sin cambios respecto a la regla anterior');
// De rodillas: el apoyo es la rótula (en el suelo) y la punta de la zapatilla, que no atraviesa el suelo; longitudes intactas y tibia poco inclinada.
const knee=(x:ReturnType<typeof at>,i:number)=>x.pose.legs[i].knee[1]-kR+x.legLift,soleOf=(x:ReturnType<typeof at>,i:number)=>x.pose.legs[i].toe[1]+soleBottom(x.pose.legs[i].ankle,x.pose.legs[i].toe)+x.legLift;
for(const [posture,legs] of [['kneel',[0,1]],['hipFlexorStretch',[0]]] as const){
 for(let s=0;s<=1.5;s+=1/30){const x=at(posture,s);for(const i of [0,1]){assert.ok(knee(x,i)>-.003&&soleOf(x,i)>-.003,`${posture} t=${s.toFixed(2)}: nada bajo el suelo`);
  const l=x.pose.legs[i],o=x.r.pose.legs[i];assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-9&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-9&&Math.abs(len(l.ankle,l.toe)-len(o.ankle,o.toe))<1e-9,`${posture}: longitudes`);}}
 const end=at(posture,3);
 for(const i of legs){assert.ok(Math.abs(knee(end,i))<.003,`${posture}: rodilla en el suelo (${knee(end,i).toFixed(3)})`);assert.ok(Math.abs(soleOf(end,i))<.003,`${posture}: punta del pie apoyada (${soleOf(end,i).toFixed(3)})`);
  const l=end.pose.legs[i],tilt=Math.asin((l.ankle[1]-l.knee[1])/len(l.knee,l.ankle))*180/Math.PI;assert.ok(tilt>=0&&tilt<25,`${posture}: tibia elevada ${tilt.toFixed(1)}° (<25°)`);}
 if(posture==='hipFlexorStretch')assert.ok(Math.abs(soleOf(end,1))<.003,`zancada: pie delantero en el suelo (${soleOf(end,1).toFixed(3)})`);
}
// Press de banca: el tronco descansa en el banco (baja sólo lo que la espalda realista es menos profunda) y las piernas largas llegan al suelo por IK.
for(const s of [0,.5,1,1.5]){const r=cartoonRig({workout:{reps:3,period:2,exercise:'benchPress'},appearance:{realism:'realistic'}},{t:s,ts:s,sceneT:s});assert.ok(r.lift?.bench,'banco presente');
 const x=realisticLegs(r.pose,K,r.groundK,1,kR,gap);assert.ok(Math.abs(x.legLift+gap)<1e-9,'banco: la espalda realista baja hasta el banco');assert.equal(x.pose.offset,r.pose.offset);
 x.pose.legs.forEach((l,i)=>{const o=r.pose.legs[i];assert.ok(Math.abs(l.toe[1]+soleBottom(l.ankle,l.toe)+x.legLift)<.003,`banco: suela en el suelo`);
  assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-6&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-6,'banco: longitudes ×K');});
 const c=realisticLegs(r.pose,1,r.groundK,1,kR);assert.equal(c.pose,r.pose);assert.equal(c.legLift,0);}
// Banco con musculatura: el volumen posterior real (espalda con dorsal/trapecio más profunda, pelvis, deltoides que no sobresale por
// detrás de la espalda) decide el apoyo; su punto más bajo toca el banco al inicio, a mitad y al final de la repetición, sin hundirse ni flotar.
for(const [u,lo] of [[0,0],[.5,.5],[1,0],[0,1],[1,1]] as const){const lk=bodyLook({realism:'realistic',upperBodyMuscularity:u,lowerBodyMuscularity:lo}),g=realisticBenchGap(lk),name=`banco musculatura ${u}/${lo}`;
 assert.ok(Math.abs(realisticDepth(lk).back/realisticDepth(look).back-(1+.12*u))<1e-9,`${name}: espalda más profunda con la musculatura`);
 const sh=realisticBackAt(lk,1.99);assert.ok(sh>.17&&sh<=realisticDepth(lk).back,`${name}: espalda a la altura del hombro, tope del deltoides recortado (${sh.toFixed(3)})`);
 for(const s of [0,.25,.5]){const r=cartoonRig({workout:{reps:2,period:1,exercise:'benchPress'},appearance:{realism:'realistic',upperBodyMuscularity:u,lowerBodyMuscularity:lo}},{t:s,ts:s,sceneT:s});
  const x=realisticLegs(r.pose,K,r.groundK,1,LIMB_R*lk.limb*lk.thigh*.78,g),low=realisticTrunkLow(lk,r.pose)+x.legLift-BENCH_TOP;
  assert.ok(Math.abs(low)<.003,`${name} t=${s}: tronco apoyado en el banco (hueco ${low.toFixed(3)})`);
  x.pose.legs.forEach((l,i)=>{const o=r.pose.legs[i];assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-6&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-6,`${name}: longitudes ×K`);});}
 if(u===0&&lo===0)assert.ok(Math.abs(g-gap)<.012,`banco sin musculatura: hundimiento casi igual al anterior (${g.toFixed(3)} vs ${gap.toFixed(3)})`);
}
// Banco con brazos musculados: ningún volumen del brazo (bola del hombro elipsoidal recortada por la espalda, deltoides, brazo, bíceps,
// antebrazo) entra en el tablero del banco al bajar la barra (inicio, mitad y final del descenso), con la IK de las manos intacta.
{type V=[number,number,number];const lp=(a:V,b:V,k:number):V=>a.map((v,i)=>v+(b[i]-v)*k) as V;
 for(const u of [0,.5,1]){const app={realism:'realistic' as const,upperBodyMuscularity:u,lowerBodyMuscularity:u},lk=bodyLook(app),d0=lk.def[0];
  for(const s of [0,.25,.5]){const r=cartoonRig({workout:{reps:2,period:1,exercise:'benchPress'},appearance:app},{t:s,ts:s,sceneT:s});
   const x=realisticLegs(r.pose,K,r.groundK,1,LIMB_R*lk.limb*lk.thigh*.78,realisticBenchGap(lk)),up={offset:r.upper.offset,lean:r.upper.lean},zc=(BENCH.zFront+BENCH.zBack)/2+x.pose.offset[2];
   const inBench=(p:V,rad=0)=>{const c=upperToLocal(p,up);return rad-Math.hypot(Math.max(0,Math.abs(c[0])-BENCH.width/2),Math.max(0,c[1]+x.legLift-BENCH_TOP),Math.max(0,Math.abs(c[2]-zc)-(BENCH.zFront-BENCH.zBack)/2));};
   for(const arm of r.arms){const dc=deltoidCap(arm.shoulder,arm.elbow,lk.limb*lk.upperArm),name=`banco brazos ${u} t=${s}`;
    const caps:[V,V,number,number][]=[[arm.shoulder,arm.elbow,UPPER_ARM_RADII[0]*lk.limb*lk.upperArm,UPPER_ARM_RADII[1]*lk.limb*lk.upperArm],[dc.a,dc.b,dc.ra,dc.rb],[arm.elbow,arm.hand,.09*lk.limb*lk.forearm,.06*lk.limb*lk.forearm]];
    if(d0>.05)caps.push([lp(arm.shoulder,arm.elbow,.35),lp(arm.shoulder,arm.elbow,.8),(.135+.07*d0)*lk.limb,(.135+.07*d0)*lk.limb],[lp(arm.elbow,arm.hand,.12),lp(arm.elbow,arm.hand,.5),(.105+.045*d0)*lk.limb,(.105+.045*d0)*lk.limb]);
    for(const [a,b,ra,rb] of caps)for(let k=0;k<=1;k+=.1)assert.ok(inBench(lp(a,b,k),ra+(rb-ra)*k)<0,`${name}: el brazo no entra en el banco`);
    if(d0>.05){const sc=[.17+.08*d0,.15+.07*d0,Math.min(.17+.08*d0,arm.shoulder[2]+realisticBackAt(lk,arm.shoulder[1]))];// bola del hombro tal como se dibuja
     for(let i=0;i<=24;i++)for(let j=0;j<48;j++){const th=Math.PI*i/24,ph=2*Math.PI*j/48;assert.ok(inBench([arm.shoulder[0]+sc[0]*Math.sin(th)*Math.cos(ph),arm.shoulder[1]+sc[1]*Math.cos(th),arm.shoulder[2]+sc[2]*Math.sin(th)*Math.sin(ph)])<0,`${name}: la bola del hombro no entra en el banco`);}}}
   r.arms.forEach((a,i)=>assert.ok(Math.hypot(...a.hand.map((v,j)=>v-r.lift!.hands[i][j]) as [number,number,number])<1e-6,'banco brazos: manos en la barra'));}}}
for(const posture of ['kneel','hipFlexorStretch'] as const){const r=cartoonRig({posture},{t:3,ts:3,sceneT:3}),c=realisticLegs(r.pose,1,r.groundK,0,kR);assert.equal(c.pose,r.pose);assert.equal(c.legLift,0);}
// Raíz del muslo realista (bola proximal): gira con la pelvis y su cara posterior queda dentro de la pelvis esculpida (sin segundo glúteo
// ni pliegue bajo las nalgas) de pie, sentado, arrodillado, en sentadilla, bisagra, banco, peso muerto y al andar/correr con giro de caderas.
// Su cara anterior conserva la línea del muslo completo (sin cuello entre cadera y cuádriceps), también con piernas musculadas.
for(const m of [0,.8,1]){
 const appearance={realism:'realistic' as const,muscularity:m,lowerBodyMuscularity:m},lk=bodyLook(appearance),LRm=LIMB_R*lk.limb,h=LRm-.05;
 const RB=LRm*lk.thigh*1.15,PW=.49*lk.torso[0]*lk.chest,zs=PELVIS_DEPTH*.27*lk.torso[1]*.8;
 const rAt=(y:number)=>{const p=PELVIS_PROFILE;if(y<p[0][1]||y>p[p.length-1][1])return 0;for(let i=1;i<p.length;i++)if(y<=p[i][1]){const [r0,y0]=p[i-1],[r1,y1]=p[i];return r0+(r1-r0)*(y-y0)/(y1-y0);}return 0;};
 const back=(input:Parameters<typeof cartoonRig>[0],s:number,name:string)=>{
  name=`${name} (musculatura ${m})`;
  const r=cartoonRig({...input,appearance},{t:s,ts:s,sceneT:s}),{pose}=realisticLegs(r.pose,K,r.groundK,r.lift?.bench?1:0,LRm*lk.thigh*.78,gap),f=r.pelvis;
  const cl=Math.cos(f.lean),sl=Math.sin(f.lean),cy=Math.cos(f.yaw),sy=Math.sin(f.yaw);let worst=0;
  for(const leg of pose.legs){const t=realisticThighRoot(lk,pose,f,leg.hip),k=RB-t.radius;
   assert.ok(t.radius>=.8*RB-1e-9&&t.radius<=RB+1e-9,`${name}: radio de la raíz del muslo entre 80 y 100 % (${(t.radius/RB).toFixed(2)})`);
   // Centro = Rx(lean)·Ry(yaw)·[0,h,k]: gira con la pelvis y avanza lo que encoge, así el frente queda donde el muslo completo.
   const c=[k*sy,h*cl-k*cy*sl,h*sl+k*cy*cl];
   assert.ok(t.center.every((v,i)=>Math.abs(v-c[i])<1e-9),`${name}: la raíz gira con la pelvis y avanza lo que encoge`);
   for(let a=0;a<24;a++)for(let b=1;b<12;b++){const th=a/24*2*Math.PI,ph=b/12*Math.PI,q=[leg.hip[0]+t.center[0]+t.radius*Math.sin(ph)*Math.cos(th),leg.hip[1]+t.center[1]+t.radius*Math.cos(ph),leg.hip[2]+t.center[2]+t.radius*Math.sin(ph)*Math.sin(th)];
    const d=[q[0]-PIVOT[0]-pose.offset[0],q[1]-PIVOT[1]-pose.offset[1]-f.rise,q[2]-PIVOT[2]-pose.offset[2]];
    const y1=d[1]*cl+d[2]*sl,z1=-d[1]*sl+d[2]*cl,x=d[0]*cy-z1*sy,z=d[0]*sy+z1*cy,rr=rAt(y1+PIVOT[1]-TORSO_BASE)*PW;
    if(z>=0||rr<=0||Math.abs(x)>rr*.75)continue;// sólo la cara posterior (el muslo sale de la pelvis por abajo y por los lados)
    worst=Math.max(worst,(Math.hypot(x/rr,z/(rr*zs/PW))-1)*rr*zs/PW);}}
  assert.ok(worst<.002,`${name} t=${s}: raíz del muslo fuera de la pelvis por detrás (${worst.toFixed(3)})`);
 };
 for(const s of [0,.4,3])for(const posture of ['stand','sit','kneel','squat','hinge','sitCrossLegs'] as const)back({posture,postureFrom:'stand'},s,posture);
 for(const exercise of ['benchPress','deadlift','squat'] as const)for(const s of [0,.25,.5,.75])back({workout:{reps:2,period:1,exercise}},s,exercise);
 for(const gait of ['walk','run'] as const)for(const s of [.1,.3,.5,.7])back({locomotion:{gait,end:5}},s,gait);
}
// Glúteo continuo: en la sección sagital (la que se ve de perfil en bisagra y peso muerto) el fondo de la pelvis esculpida es convexo
// y su pendiente gira poco entre tramos (sin disco plano ni esquina; el perfil anterior giraba 0,63 rad en un vértice).
{const D=PELVIS_DEPTH*.27*look.torso[1]*.8,p=PELVIS_PROFILE.slice(0,PELVIS_PROFILE.findIndex(q=>q[0]>=.93)+1),ang=p.slice(1).map((q,i)=>Math.atan2(q[1]-p[i][1],(q[0]-p[i][0])*D));
 ang.slice(1).forEach((a,i)=>{assert.ok(a>ang[i],'fondo de la pelvis convexo');assert.ok(a-ang[i]<.35,`fondo de la pelvis sin esquina (giro ${(a-ang[i]).toFixed(2)} rad)`);});}
// Paso de piernas realista del renderer (realisticLegPass) con complexiones y gestos: asiento bajo los glúteos y suelas en el suelo (sentado, sentadilla),
// tronco sobre la cama (tumbado) y, sentado en el suelo, pelvis y talones apoyados en el suelo sin que rodilla, espinilla o suela lo atraviesen
// en ningún frame de la bajada (antes la pelvis flotaba 0,196 y las suelas 0,143 porque el apoyo se calculaba con la puntera levantada).
{const pelvisAt=(lk:ReturnType<typeof bodyLook>,r:ReturnType<typeof cartoonRig>,x:{pose:any,legLift:number})=>realisticPelvisLow(lk,{offset:[0,x.pose.offset[1]+r.pelvis.rise,0],lean:r.pelvis.lean})+x.legLift;
 const low=(x:{pose:any,legLift:number},kr:number)=>Math.min(...x.pose.legs.map((l:any)=>Math.min(l.knee[1]-kr,l.ankle[1]-kr*2/3,l.toe[1]+soleBottom(l.ankle,l.toe))))+x.legLift;
 const soleMin=(x:{pose:any,legLift:number})=>Math.min(...x.pose.legs.map((l:any)=>l.toe[1]+soleBottom(l.ankle,l.toe)))+x.legLift;
 for(const ap of [{},{build:'stocky',muscularity:1},{build:'slim'},{age:'senior'}] as const)for(const action of ['idle','explain','point'] as const){
  const appearance={realism:'realistic' as const,...ap},lk=bodyLook(appearance),kr=LIMB_R*lk.limb*lk.thigh*.78;
  for(const posture of ['sit','squat','lie','seatedForwardFold'] as const)for(let f=0;f<=90;f+=3){const s=f/30,q={posture,postureFrom:'stand' as const,action,appearance},r=cartoonRig(q,{t:s,ts:s,sceneT:s}),x=realisticLegPass(r,q),tag=`${posture} ${JSON.stringify(ap)} ${action} t=${s.toFixed(2)}`;
   x.pose.legs.forEach((l,i)=>{const o=r.pose.legs[i];assert.ok(Math.abs(len(l.hip,l.knee)-K*len(o.hip,o.knee))<1e-9&&Math.abs(len(l.knee,l.ankle)-K*len(o.knee,o.ankle))<1e-9&&Math.abs(len(l.ankle,l.toe)-len(o.ankle,o.toe))<1e-9,`${tag}: longitudes`);});
   if(posture==='lie'){if(r.settle>=1){const pl=pelvisAt(lk,r,x);assert.ok(Math.abs(pl-LIE_HEIGHT)<.01||pl>LIE_HEIGHT,`${tag}: pelvis sin hundirse en la cama (${(pl-LIE_HEIGHT).toFixed(3)})`);}continue;}
   if(posture==='seatedForwardFold'){assert.ok(low(x,kr)>-.012,`${tag}: ninguna pierna atraviesa el suelo (${low(x,kr).toFixed(3)})`);
    if(r.settle>=1){assert.ok(Math.abs(pelvisAt(lk,r,x))<.005,`${tag}: pelvis apoyada en el suelo (${pelvisAt(lk,r,x).toFixed(3)})`);assert.ok(Math.abs(soleMin(x))<.005,`${tag}: talones en el suelo (${soleMin(x).toFixed(3)})`);}continue;}
   assert.ok(Math.abs(soleMin(x))<.003,`${tag}: suela en el suelo (${soleMin(x).toFixed(3)})`);
   if(posture==='sit'&&r.settle>=1){const top=realisticSeatTop(r.stool!,K,lk),root=realisticThighRoot(lk,x.pose,r.pelvis,x.pose.legs[0].hip),th=x.pose.legs[0].hip[1]+root.center[1]-root.radius+x.legLift;
    assert.ok(Math.abs(Math.min(pelvisAt(lk,r,x),th)-top)<.005,`${tag}: glúteos sobre el asiento (hueco ${(Math.min(pelvisAt(lk,r,x),th)-top).toFixed(3)})`);}}}
 // El cartoon no pasa por el apoyo realista.
 for(const posture of ['sit','seatedForwardFold','lie'] as const){const q={posture,postureFrom:'stand' as const},r=cartoonRig(q,{t:3,ts:3,sceneT:3}),x=realisticLegPass(r,q);assert.equal(x.pose,r.pose);assert.equal(x.legLift,0);}}
// Cama desde el frame 0: si la escena se tumba (de pie → tumbado o al revés) la cama realista existe en todos los frames y el cuerpo
// de pie espera a su lado (bedside) con el mismo apoyo en el suelo; ninguna pierna atraviesa el colchón; tumbado, bedside = 0.
// Sin tumbarse nunca, con seat:false o en cartoon no hay cama ni desplazamiento.
{const re={realism:'realistic' as const},kRb=LIMB_R*look.limb*look.thigh*.78;
 for(const [posture,postureFrom] of [['lie','stand'],['stand','lie']] as const){const q={posture,postureFrom,appearance:re};
  for(let f=0;f<=90;f++){const s=f/30,r=cartoonRig(q,{t:s,ts:s,sceneT:s}),x=realisticLegPass(r,q),tag=`${postureFrom}→${posture} t=${s.toFixed(2)}`;
   assert.ok(x.bed,`${tag}: cama presente`);const lieK=posture==='lie'?r.settle:1-r.settle;
   // Fuera de la cama (lieK < 0,85; el último tramo es el apoyo tumbado de siempre) ninguna pierna se mete en el colchón.
   if(lieK<.85)for(const l of x.pose.legs)for(const [pt,rr] of [[l.knee,kRb],[l.ankle,kRb*2/3],[l.toe,.05]] as const){const low=pt[1]+x.legLift-rr,lat=BED_HALF_WIDTH+rr-(pt[0]+x.bedside);
    assert.ok(!(low<LIE_HEIGHT-.02&&lat>.02),`${tag}: pierna dentro del colchón (${(LIE_HEIGHT-low).toFixed(3)}, ${lat.toFixed(3)})`);}
   if(lieK>=.9)assert.equal(x.bedside,0,`${tag}: tumbado sobre la cama`);
   if(lieK<=.6){assert.ok(x.bedside>BED_HALF_WIDTH,`${tag}: de pie junto a la cama`);
    const st={posture:'stand' as const,appearance:re},y=realisticLegPass(cartoonRig(st,{t:s,ts:s,sceneT:s}),st);
    if(r.settle===0||r.settle===1)assert.ok(Math.abs(x.legLift-y.legLift)<1e-9&&x.supportK===0,`${tag}: mismo apoyo que de pie`);}}}
 const st={posture:'stand' as const,appearance:re},y=realisticLegPass(cartoonRig(st,{t:0,ts:0,sceneT:0}),st);
 assert.ok(!y.bed&&y.bedside===0,'sin tumbarse: sin cama');
 const off={posture:'lie' as const,postureFrom:'stand' as const,appearance:re,seat:false},z=realisticLegPass(cartoonRig(off,{t:0,ts:0,sceneT:0}),off);
 assert.equal(z.bedside,0,'seat:false: la escena trae su propia cama');
 const c={posture:'lie' as const,postureFrom:'stand' as const},w=realisticLegPass(cartoonRig(c,{t:0,ts:0,sceneT:0}),c);
 assert.ok(!w.bed&&w.bedside===0,'cartoon sin cama');
 // postureCycle con lie (antes sin cama: el leg pass sólo miraba posture/postureFrom): cama desde el frame 0, de pie junto a ella y
 // tumbado encima en cada repetición, sin piernas dentro del colchón.
 for(const [from,to] of [['stand','lie'],['lie','stand'],['sit','lie']] as const){const q={postureCycle:{from,to,period:2},appearance:re};
  for(let f=0;f<=120;f+=2){const s=f/30,r=cartoonRig(q,{t:s,ts:s,sceneT:s}),x=realisticLegPass(r,q),lieK=to==='lie'?r.settle:1-r.settle,tag=`ciclo ${from}↔${to} t=${s.toFixed(2)}`;
   assert.ok(x.bed,`${tag}: cama presente`);
   if(lieK>=.9)assert.equal(x.bedside,0,`${tag}: tumbado sobre la cama`);
   if(lieK<=.6)assert.ok(x.bedside>BED_HALF_WIDTH,`${tag}: junto a la cama (${x.bedside.toFixed(3)})`);
   if(lieK<.85)for(const l of x.pose.legs)for(const [pt,rr] of [[l.knee,kRb],[l.ankle,kRb*2/3],[l.toe,.05]] as const){const low=pt[1]+x.legLift-rr,lat=BED_HALF_WIDTH+rr-(pt[0]+x.bedside);
    assert.ok(!(low<LIE_HEIGHT-.02&&lat>.02),`${tag}: pierna dentro del colchón`);}}}
 const nolie={postureCycle:{from:'stand' as const,to:'squat' as const,period:2},appearance:re};assert.ok(!realisticLegPass(cartoonRig(nolie,{t:0,ts:0,sceneT:0}),nolie).bed,'ciclo sin lie: sin cama');
 // Sombra de contacto: se desplaza en el suelo igual que el cuerpo (bedside local escalado y girado con el grupo; antes se quedaba en position).
 for(const yaw of [0,Math.PI/2,-Math.PI/2,Math.PI,.7])for(const size of [3,4.5]){const sideX=1.057,[dx,dz]=groundShift(sideX,size,yaw),body=new Vector3(sideX*size/3.4,0,0).applyAxisAngle(new Vector3(0,1,0),yaw);
  assert.ok(Math.abs(dx-body.x)<1e-9&&Math.abs(dz-body.z)<1e-9,`sombra bajo el cuerpo (yaw ${yaw.toFixed(2)}, size ${size})`);}
 const q0={posture:'lie' as const,postureFrom:'stand' as const,appearance:re},b0=realisticLegPass(cartoonRig(q0,{t:0,ts:0,sceneT:0}),q0).bedside;
 assert.ok(Math.hypot(...groundShift(b0,4,Math.PI/2))>BED_HALF_WIDTH*4/3.4,'de pie junto a la cama: la sombra sale de debajo de la cama');}
console.log('realistic-poses-smoke OK');
