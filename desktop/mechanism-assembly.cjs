'use strict';
// Fallback determinista del modo mecanismo: si el servicio constructivo no aprueba el objeto protagonista,
// se ensambla con primitivas de Component3DSchema a partir de las piezas por rol (shell, rotor, heater, holder,
// food, control). Genérico para cualquier aparato: la forma sólo depende de los roles y de una pista de silueta
// (cilíndrica o prismática) derivada del nombre; no hay temas, producciones ni geometría de un objeto concreto.
// El resultado se valida aquí con las mismas reglas estructurales del esquema y, al instalarse, con validateComponent.
const canonical=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const slug=s=>canonical(s).replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
const ID=/^[a-z][a-z0-9-]{0,63}$/;
// Silueta prismática para aparatos de caja (puerta frontal); el resto, cuerpo de revolución.
const BOXY=/\b(horno|microondas|nevera|frigorifico|congelador|lavadora|lavavajillas|secadora|tostadora|impresora|caja|armario|ordenador|televisor|router|altavoz)\b/;
// Paleta de electrodoméstico: carcasa blanca satinada, remates negro brillante, acento y metales creíbles.
const C={shell:'#f2f3f5',trim:'#16181d',glass:'#2a3340',rotor:'#8b949e',blade:'#c5ccd3',heater:'#7c2d12',holder:'#3a3f47',food:'#f3e3b0',control:'#0d1117',accent:'#14b8a6',led:'#5eead4'};
function seeded(str){let h=2166136261;for(const ch of String(str))h=Math.imul(h^ch.charCodeAt(0),16777619);return ()=>{h+=0x6d2b79f5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
const mat=(color,o={})=>({color,roughness:o.roughness??.45,metalness:o.metalness??.1,opacity:o.opacity??1});
function partId(role,name,used){let base=(role+'-'+(slug(name)||role)).slice(0,48).replace(/-+$/,'');if(!ID.test(base))base=role+'-part';let id=base,n=2;while(used.has(id))id=base+'-'+n++;used.add(id);return id;}
/** Piezas por rol (máx. 2 rotores, 2 calefactores, 1 soporte, 1 alimento, 1 control). */
function byRole(parts){const out={shell:[],rotor:[],heater:[],holder:[],food:[],control:[]},max={shell:1,rotor:2,heater:2,holder:1,food:1,control:1};
 for(const p of parts??[])if(out[p?.role]&&out[p.role].length<max[p.role])out[p.role].push(p);return out;}
/**
 * Ensambla el componente. Coordenadas locales: base en y=-1.1, techo en y=1.1, frente hacia +z (lado que abre el corte).
 * Devuelve {component, mechanism} listos para generated.props.
 */
function assemble(subject,{id}={}){
 const name=String(subject?.name??'objeto').trim().slice(0,80)||'objeto',roles=byRole(subject?.parts),used=new Set(),parts=[];
 const boxy=BOXY.test(canonical(name)),W=1.15,H=2.2,rnd=seeded(canonical(name));
 const shellIds=[],add=(role,nm,part)=>{const pid=partId(role,nm,used);parts.push({id:pid,...part});return pid;};
 const shellName=roles.shell[0]?.name??'carcasa';
 // Radio exterior de la carcasa de revolución a la altura y (tronco de cono ligeramente estrechado arriba).
 const yb=-1.0,yt=.9,rB=W,rT=W*.94,radiusAt=y=>rB+(rT-rB)*(y-yb)/(yt-yb);
 let front;
 if(boxy){
  shellIds.push(add('shell',shellName,{geometry:{type:'box',size:[2.3,H-.1,1.9]},material:mat(C.shell,{roughness:.3,metalness:.05}),position:[0,-.05,0]}));
  shellIds.push(add('shell','tapa',{geometry:{type:'box',size:[2.36,.12,1.96]},material:mat(C.trim,{roughness:.25,metalness:.2}),position:[0,H/2-.06,0]}));
  shellIds.push(add('shell','puerta',{geometry:{type:'box',size:[1.6,1.6,.06]},material:mat(C.glass,{roughness:.1,metalness:.3,opacity:.85}),position:[-.25,-.05,.98]}));
  shellIds.push(add('shell','asa',{geometry:{type:'tube',points:[[.62,.6,.99],[.7,.55,1.1],[.7,-.65,1.1],[.62,-.7,.99]],radius:.04},material:mat(C.trim,{roughness:.2,metalness:.6}),position:[0,0,0]}));
  front=y=>.98;
 }else{
  shellIds.push(add('shell',shellName,{geometry:{type:'cylinder',radiusTop:rT,radiusBottom:rB,height:yt-yb},material:mat(C.shell,{roughness:.3,metalness:.05}),position:[0,(yt+yb)/2,0]}));
  // Chaflanes: toros en los bordes superior e inferior que redondean la silueta.
  shellIds.push(add('shell','chaflan-inferior',{geometry:{type:'torus',radius:rB-.07,tube:.08},material:mat(C.shell,{roughness:.3,metalness:.05}),position:[0,yb,0],rotation:[Math.PI/2,0,0]}));
  shellIds.push(add('shell','chaflan-superior',{geometry:{type:'torus',radius:rT-.07,tube:.08},material:mat(C.shell,{roughness:.3,metalness:.05}),position:[0,yt,0],rotation:[Math.PI/2,0,0]}));
  shellIds.push(add('shell','tapa',{geometry:{type:'cylinder',radiusTop:W*.62,radiusBottom:rT-.04,height:.22},material:mat(C.trim,{roughness:.18,metalness:.25}),position:[0,yt+.11,0]}));
  shellIds.push(add('shell','junta-cajon',{geometry:{type:'torus',radius:radiusAt(-.1)+.005,tube:.025},material:mat(C.trim,{roughness:.2,metalness:.3}),position:[0,-.1,0],rotation:[Math.PI/2,0,0]}));
  // Asa del cajón: arco tubular en el frente.
  const z0=radiusAt(-.45);shellIds.push(add('shell','asa',{geometry:{type:'tube',points:[[0,-.2,z0-.02],[0,-.25,z0+.22],[0,-.6,z0+.26],[0,-.72,z0-.02]],radius:.065},material:mat(C.trim,{roughness:.2,metalness:.3}),position:[0,0,0]}));
  front=y=>radiusAt(y);
 }
 // Patas: cuatro cilindros achaflanados bajo la base.
 for(const [k,[x,z]] of [[-.65,-.65],[.65,-.65],[-.65,.65],[.65,.65]].entries())shellIds.push(add('shell','pata-'+(k+1),{geometry:{type:'cylinder',radiusTop:.11,radiusBottom:.08,height:.1},material:mat(C.trim,{roughness:.5}),position:[x*(boxy?1.3:1),-1.15,z*(boxy?1.1:1)]}));
 const spin=[],heat=[],colorShift=[];
 // Rotores: el primero arriba (ventilador de aspas con rejilla), el segundo como eje/motor en la base.
 roles.rotor.forEach((p,i)=>{
  if(i){const hub=add('rotor',p.name,{geometry:{type:'cylinder',radiusTop:.18,radiusBottom:.18,height:.22},material:mat(C.rotor,{metalness:.6}),position:[0,-.95,0]});spin.push({partId:hub,axis:'y',rps:2});return;}
  const hub=add('rotor',p.name,{geometry:{type:'cylinder',radiusTop:.14,radiusBottom:.17,height:.1},material:mat(C.rotor,{metalness:.7,roughness:.3}),position:[0,.8,0]});
  for(let k=0;k<6;k++){const ang=k*Math.PI/3;add('blade',p.name+'-'+(k+1),{parentId:hub,geometry:{type:'box',size:[.5,.025,.17]},material:mat(C.blade,{metalness:.7,roughness:.25}),position:[Math.cos(ang)*.29,-.02,-Math.sin(ang)*.29],rotation:[0,ang,0]});}
  add('grille',p.name,{geometry:{type:'torus',radius:.6,tube:.018},material:mat(C.rotor,{metalness:.7,roughness:.3}),position:[0,.74,0],rotation:[Math.PI/2,0,0]});
  spin.push({partId:hub,axis:'y',rps:3});});
 // Calefactores: espiral plana bajo el ventilador; el segundo, anillo inferior.
 roles.heater.forEach((p,i)=>{let pid;
  if(i)pid=add('heater',p.name,{geometry:{type:'torus',radius:.6,tube:.045},material:mat(C.heater,{metalness:.4,roughness:.4}),position:[0,-.75,0],rotation:[Math.PI/2,0,0]});
  else{const pts=[];for(let k=0;k<30;k++){const t=k/29,ang=t*Math.PI*2*2.75,r=.16+.44*t;pts.push([+(Math.cos(ang)*r).toFixed(4),+(Math.sin(t*Math.PI*11)*.015).toFixed(4),+(Math.sin(ang)*r).toFixed(4)]);}
   pid=add('heater',p.name,{geometry:{type:'tube',points:pts,radius:.032},material:mat(C.heater,{metalness:.4,roughness:.4}),position:[0,.62,0]});}
  heat.push({partId:pid});});
 // Soporte perforado: fondo + anillos + varillas (se ve el alimento a través de la rejilla).
 const holderY=-.35,HR=.76,HH=.7,base=holderY-HH/2;
 if(roles.holder[0]){const hn=roles.holder[0].name,m=mat(C.holder,{metalness:.6,roughness:.35});
  add('holder',hn,{geometry:{type:'cylinder',radiusTop:HR-.04,radiusBottom:HR-.06,height:.05},material:m,position:[0,base+.025,0]});
  [.12,.42,.7].forEach((h,k)=>add('holder',hn+'-anillo-'+(k+1),{geometry:{type:'torus',radius:HR,tube:k===2?.03:.018},material:m,position:[0,base+h,0],rotation:[Math.PI/2,0,0]}));
  for(let k=0;k<8;k++){const ang=k*Math.PI/4;add('holder',hn+'-varilla-'+(k+1),{geometry:{type:'cylinder',radiusTop:.016,radiusBottom:.016,height:HH-.05},material:m,position:[+(Math.cos(ang)*HR).toFixed(4),base+(HH+.05)/2,+(Math.sin(ang)*HR).toFixed(4)]});}}
 // Alimento como 8 piezas con variación sembrada determinista, contenidas dentro del soporte.
 if(roles.food[0]){const fn=roles.food[0].name,L=.46,T=.085,maxR=HR-.08-Math.hypot(L/2,T/2);
  for(let k=0;k<8;k++){const ang=k*2.399+rnd()*.4,r=maxR*Math.sqrt((k+.5)/8),len=L*(.85+rnd()*.15),layer=k%3;
   const pid=add('food',fn,{geometry:{type:'box',size:[T,T,+len.toFixed(4)]},material:mat(C.food,{roughness:.8}),position:[+(Math.cos(ang)*r).toFixed(4),+(base+.1+layer*T*1.1).toFixed(4),+(Math.sin(ang)*r).toFixed(4)],rotation:[+((rnd()-.5)*.25).toFixed(4),+(rnd()*Math.PI).toFixed(4),0]});
   colorShift.push({partId:pid,from:C.food,to:'#c97a1e',start:1.5,end:6});}}
 // Panel de control adosado a la carcasa: pantalla, botón e indicador; se corta con ella.
 if(roles.control[0]){const cn=roles.control[0].name,y=boxy?.62:.55,z=front(y);
  shellIds.push(add('control',cn,{geometry:{type:'box',size:[.62,.3,.05]},material:mat(C.control,{roughness:.12,metalness:.35}),position:[boxy?.75:0,y,+(z+.01).toFixed(4)]}));
  shellIds.push(add('control',cn+'-boton',{geometry:{type:'cylinder',radiusTop:.06,radiusBottom:.07,height:.04},material:mat(C.accent,{roughness:.3,metalness:.2}),position:[boxy?.75:.2,y,+(z+.05).toFixed(4)],rotation:[Math.PI/2,0,0]}));
  shellIds.push(add('control',cn+'-indicador',{geometry:{type:'sphere',radius:.035},material:mat(C.led,{roughness:.2}),position:[boxy?.6:-.15,y,+(z+.04).toFixed(4)]}));}
 const cid=(id&&ID.test(id)?id:('mech-'+(slug(name)||'object')).slice(0,56)).slice(0,64);
 const component={schemaVersion:1,id:cid,version:1,name:name.slice(0,100),description:('Ensamblado determinista por roles: '+parts.map(p=>p.id).join(', ')).slice(0,500),category:'object',dimension:'3d',parts};
 const mechanism={cutaway:{axis:'z',side:'positive',depth:.5,shell:shellIds.slice(0,32),shellOpacity:1,start:.3,end:1.5},...(spin.length?{spin}:{}),...(heat.length?{heat}:{}),...(colorShift.length?{colorShift}:{})};
 check(component,mechanism);
 return {component,mechanism};
}
/** Contención: cada pieza de alimento (esfera envolvente) dentro del cilindro que forman las piezas del soporte. */
function foodContained(c){const food=c.parts.filter(p=>p.id.startsWith('food-')),holder=c.parts.filter(p=>p.id.startsWith('holder-'));if(!food.length||!holder.length)return true;
 const R=Math.max(...holder.map(p=>Math.hypot(p.position[0],p.position[2])+(p.geometry.type==='torus'?p.geometry.radius:p.geometry.radiusTop??0))),ys=holder.map(p=>p.position[1]),lo=Math.min(...ys)-.05,hi=Math.max(...ys)+.05;
 const hr=p=>Math.hypot(...p.geometry.size)/2;return food.every(p=>Math.hypot(p.position[0],p.position[2])+hr(p)<=R+1e-6&&p.position[1]>=lo&&p.position[1]<=hi);}
/** Reglas estructurales de Component3DSchema/validateComponent y MechanismSchema aplicables a primitivas. */
function check(c,m){
 const fail=x=>{throw Error('Mechanism assembly: '+x);};
 if(c.schemaVersion!==1||!ID.test(c.id)||c.dimension!=='3d'||!c.name||c.name.length>100||!c.description||c.description.length>500)fail('identidad inválida');
 if(!Array.isArray(c.parts)||!c.parts.length||c.parts.length>64)fail('1–64 piezas');
 const ids=new Set(),vec=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=100),pos=n=>Number.isFinite(n)&&n>=.001&&n<=100;
 for(const p of c.parts){if(!ID.test(p.id)||ids.has(p.id))fail('id '+p.id);ids.add(p.id);if(!/^#[0-9a-f]{6}$/i.test(p.material?.color))fail('color '+p.id);
  if(p.position&&!vec(p.position)||p.rotation&&!vec(p.rotation))fail('transform '+p.id);const g=p.geometry;
  const ok=g.type==='box'?g.size.every(pos):g.type==='cylinder'?pos(g.height)&&g.radiusTop>=0&&g.radiusBottom>=0&&(g.radiusTop>0||g.radiusBottom>0):g.type==='torus'?pos(g.radius)&&pos(g.tube):g.type==='sphere'?pos(g.radius):g.type==='tube'?pos(g.radius)&&Array.isArray(g.points)&&g.points.length>=2&&g.points.length<=32&&g.points.every(vec):false;if(!ok)fail('geometría '+p.id);}
 if(!foodContained(c))fail('alimento fuera del soporte');
 for(const p of c.parts)if(p.parentId!==undefined&&!ids.has(p.parentId))fail('padre '+p.parentId);
 for(const r of [...(m.cutaway?.shell??[]),...(m.spin??[]).map(x=>x.partId),...(m.heat??[]).map(x=>x.partId),...(m.colorShift??[]).map(x=>x.partId)])if(!ids.has(r))fail('referencia '+r);
 if((m.spin?.length??0)>8||(m.heat?.length??0)>8||(m.colorShift?.length??0)>8||(m.cutaway?.shell.length??0)>32)fail('mecanismo excede límites');
 return true;
}
module.exports={assemble,check,byRole,foodContained,BOXY};
