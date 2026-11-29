// Generic procedural countertop appliance (convection cavity) used by mechanism-smoke and the preview still.
// Not tied to any production: shell + rotor + heater + holder + food, all primitives.
export function applianceComponent(){
 const m=(color:string,o:Partial<{roughness:number,metalness:number,opacity:number}>={})=>({color,roughness:o.roughness??.45,metalness:o.metalness??.1,opacity:o.opacity??1});
 return {schemaVersion:1 as const,id:'mechanism-test-appliance',version:1,name:'Electrodoméstico de convección',description:'Aparato genérico de prueba con cavidad, ventilador, resistencia, cesta y alimento',category:'object' as const,dimension:'3d' as const,parts:[
  {id:'shell-body',geometry:{type:'cylinder',radiusTop:1.05,radiusBottom:1.15,height:2.2},material:m('#e5e7eb',{roughness:.35}),position:[0,0,0]},
  {id:'shell-lid',geometry:{type:'cylinder',radiusTop:.9,radiusBottom:1.05,height:.35},material:m('#cbd5e1'),position:[0,1.27,0]},
  {id:'shell-handle',geometry:{type:'box',size:[.3,.25,.5]},material:m('#334155'),position:[0,-.25,1.25]},
  {id:'rotor-fan',geometry:{type:'cylinder',radiusTop:.55,radiusBottom:.55,height:.06},material:m('#64748b',{metalness:.6}),position:[0,.95,0]},
  {id:'rotor-blade-a',parentId:'rotor-fan',geometry:{type:'box',size:[1.0,.04,.16]},material:m('#94a3b8',{metalness:.6}),position:[0,-.05,0],rotation:[0,0,0]},
  {id:'rotor-blade-b',parentId:'rotor-fan',geometry:{type:'box',size:[1.0,.04,.16]},material:m('#94a3b8',{metalness:.6}),position:[0,-.05,0],rotation:[0,1.5708,0]},
  {id:'heater-coil',geometry:{type:'torus',radius:.6,tube:.05},material:m('#7c2d12',{metalness:.4}),position:[0,.7,0],rotation:[1.5708,0,0]},
  {id:'holder-basket',geometry:{type:'cylinder',radiusTop:.8,radiusBottom:.7,height:.7},material:m('#1f2937',{opacity:.55}),position:[0,-.35,0]},
  {id:'food-a',geometry:{type:'box',size:[.18,.18,.7]},material:m('#f3e3b0',{roughness:.8}),position:[-.25,-.15,0],rotation:[0,.4,0]},
  {id:'food-b',geometry:{type:'box',size:[.18,.18,.7]},material:m('#f3e3b0',{roughness:.8}),position:[.2,-.1,.05],rotation:[0,-.5,0]},
  {id:'food-c',geometry:{type:'box',size:[.18,.18,.7]},material:m('#f3e3b0',{roughness:.8}),position:[0,0,-.15],rotation:[0,1.3,0]},
 ]};
}
export function applianceMechanism(){
 return {cutaway:{axis:'z' as const,side:'positive' as const,depth:.5,shell:['shell-body','shell-lid','shell-handle'],shellOpacity:1,start:.2,end:1.4},
  spin:[{partId:'rotor-fan',axis:'y' as const,rps:3}],heat:[{partId:'heater-coil',start:.6}],
  colorShift:['food-a','food-b','food-c'].map(partId=>({partId,from:'#f3e3b0',to:'#c97a1e',start:1,end:5}))};
}
export function mechanismVideo(){
 return {schemaVersion:1,id:'mechanism-preview',title:'Mechanism preview',fps:30,width:1080,height:1920,duration:6,
  scenes:[{id:'cutaway',start:0,end:6,environment:'studio',camera:{position:[2.2,1.6,6.2],lookAt:[0,.1,0]},entities:[
   {id:'appliance',type:'generated',props:{componentId:'mechanism-test-appliance',version:1,position:[0,0,0],rotation:[0,-.35,0],scale:1,component:applianceComponent(),mechanism:applianceMechanism()}},
   {id:'air',type:'airflow',props:{mode:'cyclone',position:[0,.3,0],radius:.85,height:1.3,count:28,speed:.45,start:.8}},
  ]}]};
}
