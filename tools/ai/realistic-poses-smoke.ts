import assert from 'node:assert/strict';
import {cartoonRig,realisticLegs,realisticSeatTop,realisticBackGap,realisticLieSupport,realisticPelvisLow,postureWeight,LIMB_R} from '../../src/engine/characters/CartoonCharacter3D';
import {REALISTIC_LEG_SCALE,bodyLook} from '../../src/engine/characters/Appearance';
import {soleBottom,SOLE_DROP} from '../../src/engine/characters/RealisticShoe';
import {seatPose,upperToLocal,headCenterY,LIE_HEIGHT,type Posture} from '../../src/engine/characters/BodyPosture';
import {TORSO_BASE,TORSO_PROFILE} from '../../src/engine/characters/SculptedTorso';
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
 const pelvis=realisticPelvisLow(look,end.pose)+end.legLift,thigh=end.pose.legs[0].hip[1]-.05+LR-LR*look.thigh*1.15+end.legLift;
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
for(const posture of ['kneel','hipFlexorStretch'] as const){const r=cartoonRig({posture},{t:3,ts:3,sceneT:3}),c=realisticLegs(r.pose,1,r.groundK,0,kR);assert.equal(c.pose,r.pose);assert.equal(c.legLift,0);}
console.log('realistic-poses-smoke OK');
