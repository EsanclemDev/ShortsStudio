'use strict';
// Puesta en escena determinista para el estilo mechanism3d (cualquier aparato generado con piezas por rol).
// 1) Corte (cutaway) activo desde el inicio cuando la escena trata de piezas internas, abriendo también la pieza que
//    encierra a la pieza enfocada (p.ej. un recipiente que contiene al alimento).
// 2) Carcasa con contraste mínimo de luminancia frente al fondo y al interior (colorShift constante, sin tocar el componente).
// 3) Cámara: encuadra todos los sujetos en foco (objeto + personajes) en la zona segura vertical; un plano de detalle
//    apunta a la pieza interna mencionada, desde el lado del corte, con distancia mínima según su tamaño y SIN entrar
//    nunca en los bounds del objeto.
// 4) Flujo/partículas: tamaño relativo al radio del objeto y ocupación limitada.
// Sin temas, IDs ni geometría concreta: todo sale de los roles de pieza (prefijos shell-/holder-/food-/rotor-/heater-).
const SAFE={top:.06,bottom:.20,left:.06,right:.12},TAN=Math.tan(Math.PI/9);
const MAX_GROWTH=1.6; // escala máxima del objeto respecto a la de entrada en planos con presentador
const ROLES=['food','holder','rotor','heater'];
const ROLE_WORDS={
 food:/aliment|comida|ingredient|superficie|rodaja|trozo|pieza de (?:comida|alimento)|dorad|crujient|tostad|cocinad|maillard|costra|vapor|humed/,
 holder:/cesta|bandeja|recipiente|soporte|cubeta|plato|deposito|contenedor|vaso/,
 rotor:/ventilador|aspa|helice|rotor|motor|gira|giro|turbina/,
 heater:/resistenc|calor|calient|termic|incandescen|brill|emisi|filamento/,
};
const DETAIL=/zoom|macro|primer(?:isimo)? plano|detalle|de cerca|acerca|superficie de/;
const canonical=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const isVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
// Rutas rápidas para vectores de 3 componentes (misma aritmética y orden que el genérico, sin closures ni arrays temporales).
const add=(a,b)=>a.length===3?[a[0]+b[0],a[1]+b[1],a[2]+b[2]]:a.map((x,i)=>x+b[i]),sub=(a,b)=>a.length===3?[a[0]-b[0],a[1]-b[1],a[2]-b[2]]:a.map((x,i)=>x-b[i]),mul=(a,k)=>a.length===3?[a[0]*k,a[1]*k,a[2]*k]:a.map(x=>x*k),dot=(a,b)=>a.length===3?0+a[0]*b[0]+a[1]*b[1]+a[2]*b[2]:a.reduce((s,x,i)=>s+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const r4=v=>v.map(x=>Math.round(x*1e4)/1e4);
const roleOf=id=>{const m=/^([a-z]+)-/.exec(String(id));return m?m[1]:null;};
// Euler XYZ de three: v' = Rx·Ry·Rz·v
// Rotador con senos/cosenos precomputados (reutilizable por todos los puntos de una misma transformación).
function rotator([x,y,z]=[0,0,0]){const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
 return v=>{const a0=v[0],b0=v[1],c0=v[2],a1=a0*cz-b0*sz,b1=a0*sz+b0*cz,a2=a1*cy+c0*sy,c1=-a1*sy+c0*cy;return [a2,b1*cx-c1*sx,b1*sx+c1*cx];};}
function rotate(v,r){return rotator(r)(v);}
function half(part){const g=part.geometry??{},s=isVec(part.scale)?part.scale.map(Math.abs):[1,1,1];
 const rotated=isVec(part.rotation)&&part.rotation.some(x=>Math.abs(x)>1e-6);
 if(g.type==='box'&&isVec(g.size)&&!rotated)return g.size.map((x,i)=>x/2*s[i]);
 const R=g.type==='sphere'?g.radius:g.type==='box'?Math.hypot(...g.size)/2:g.type==='cylinder'?Math.hypot(Math.max(g.radiusTop??0,g.radiusBottom??0),(g.height??0)/2):g.type==='torus'?g.radius+g.tube:g.type==='capsule'?(g.length??0)/2+(g.radius??0):Array.isArray(g.points)?Math.max(...g.points.map(p=>Math.hypot(...p)))+(g.radius??0):Array.isArray(g.vertices)?Math.max(...g.vertices.map(p=>Math.hypot(...p))):.1;
 return [R,R,R].map((x,i)=>x*s[i]);}
function partCenter(part,byId){let c=isVec(part.position)?[...part.position]:[0,0,0],p=part,d=0;while(p.parentId&&byId.get(p.parentId)&&d++<8){p=byId.get(p.parentId);c=add(c,isVec(p.position)?p.position:[0,0,0]);}return c;}
/** Puntos de superficie representativos de la geometría (en el espacio de la pieza), igual que ComponentRenderer/AdvancedGeometry. */
function geometryPoints(g={}){const ring=(r,y,n=16)=>Array.from({length:n},(_,i)=>{const a=i/n*2*Math.PI;return [r*Math.cos(a),y,r*Math.sin(a)];});
 switch(g.type){
  case 'sphere':return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v=>mul(v,g.radius));
  case 'box':return isVec(g.size)?corners({min:mul(g.size,-.5),max:mul(g.size,.5)}):null;
  case 'cylinder':return [...ring(g.radiusTop??0,(g.height??0)/2),...ring(g.radiusBottom??0,-(g.height??0)/2)];
  case 'capsule':{const h=(g.length??0)/2,r=g.radius??0;return [...ring(r,h),...ring(r,-h),[0,h+r,0],[0,-h-r,0]];}
  case 'torus':{const R=g.radius,t=g.tube,n=24;return Array.from({length:n},(_,i)=>{const a=i/n*2*Math.PI,c=Math.cos(a),q=Math.sin(a);return [[(R+t)*c,(R+t)*q,0],[R*c,R*q,t],[R*c,R*q,-t]];}).flat();}
  case 'tube':return (g.points??[]).flatMap(p=>[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].map(v=>add(p,mul(v,g.radius))));
  case 'mesh':return g.vertices??null;
  case 'extrusion':{const d=(g.depth??0)/2+(g.bevel??0),b=g.bevel??0;return (g.outline??[]).flatMap(([x,y])=>[[x,y,d],[x,y,-d],[x+b,y+b,0],[x-b,y-b,0]]);}
  case 'organic':return (g.rings??[]).flatMap(r=>ring(1,0,12).map(([c,,q])=>[r.x,r.y+c*r.radiusY*1.05,r.z+q*r.radiusZ*1.05]));
  default:return null;}}
/** Transformación local→componente de una pieza siguiendo la cadena de padres (posición, rotación y escala anidadas). */
function partToComponent(part,byId,pts){let out=pts,p=part,d=0;while(p&&d++<12){const sc=isVec(p.scale)?p.scale:Number.isFinite(p.scale)?[p.scale,p.scale,p.scale]:[1,1,1],rot=isVec(p.rotation)?p.rotation:[0,0,0],pos=isVec(p.position)?p.position:[0,0,0];
 const R=rotator(rot);out=out.map(v=>add(R([v[0]*sc[0],v[1]*sc[1],v[2]*sc[2]]),pos));p=p.parentId?byId.get(p.parentId):null;}return out;}
function localBox(part,byId){const g=geometryPoints(part.geometry);if(g?.length)return boundsOf(partToComponent(part,byId,g));const c=partCenter(part,byId),h=half(part);return {min:sub(c,h),max:add(c,h)};}
function groupBox(part,parts,byId){const base=part.id.replace(/-d+$/,''),g=parts.filter(q=>q.id===base||q.id.startsWith(base+'-'));return boundsOf(g.flatMap(q=>corners(localBox(q,byId))));}
function yawAround(p,c,a){const x=p[0]-c[0],z=p[2]-c[2];return [c[0]+x*Math.cos(a)+z*Math.sin(a),p[1],c[2]-x*Math.sin(a)+z*Math.cos(a)];}
function componentOf(e,raw,catalog){const p=e.props??{};if(p.component?.parts)return p.component;
 const a=(raw.assets??[]).find(a=>a.component?.id===p.componentId);if(a)return a.component;
 const c=(catalog??[]).find(c=>(c.id??c.component?.id)===p.componentId);return c?.component?.parts?c.component:c?.parts?c:null;}
function toWorld(e,pts){const p=e.props??{},n=p.normalization,k=Number.isFinite(p.scale)?p.scale:1,rot=isVec(p.rotation)?p.rotation:[0,0,0],pos=isVec(p.position)?p.position:[0,0,0];
 const R=rotator(rot),norm=n&&Number.isFinite(n.scale)&&isVec(n.offset),ns=norm?n.scale:1,o=norm?n.offset:null,out=new Array(pts.length);
 for(let i=0;i<pts.length;i++){let v=pts[i];if(v.length!==3){if(norm)v=add(mul(v,ns),o);out[i]=add(R(mul(v,k)),pos);continue;}
  // misma aritmética y orden que add/mul/R genéricos, sin arrays intermedios
  let x=v[0],y=v[1],z=v[2];if(norm){x=x*ns+o[0];y=y*ns+o[1];z=z*ns+o[2];}
  const r=R([x*k,y*k,z*k]);out[i]=[r[0]+pos[0],r[1]+pos[1],r[2]+pos[2]];}
 return out;}
const corners=b=>[0,1,2,3,4,5,6,7].map(i=>[i&1?b.max[0]:b.min[0],i&2?b.max[1]:b.min[1],i&4?b.max[2]:b.min[2]]);
const boundsOf=pts=>({min:[0,1,2].map(i=>Math.min(...pts.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...pts.map(p=>p[i])))});
const inside=(p,b,m=0)=>p.every((x,i)=>x>b.min[i]-m&&x<b.max[i]+m);
const contains=(a,b)=>a.min.every((x,i)=>x<=b.min[i]+1e-6)&&a.max.every((x,i)=>x>=b.max[i]-1e-6);
function luminance(hex){const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
function lighten(hex,minLum){let k=0,out=hex;const A=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 while(luminance(out)<minLum&&k<1){k+=.05;out='#'+A.map(v=>Math.round(v+(255-v)*k).toString(16).padStart(2,'0')).join('');}return out;}

/**
 * Encaje en zona segura 9:16 a lo largo de una dirección de vista fija. Devuelve la distancia y el lookAt desplazado para
 * que el centro de los puntos caiga en el centro de la zona segura (no pegado arriba ni bajo los subtítulos).
 */
function safeFrame(points,dir,aspect,{cover=.9,minDistance=0}={}){
 const b=boundsOf(points),center=mul(add(b.min,b.max),.5),back=unit(dir),right=unit(cross([0,1,0],back)),up=cross(back,right);
 const vFrac=1-SAFE.top-SAFE.bottom,hFrac=1-2*Math.max(SAFE.left,SAFE.right);let d=Math.max(.5,minDistance);
 for(const p of points){const q=sub(p,center),z=dot(q,back);d=Math.max(d,z+.15,z+Math.abs(dot(q,up))/(TAN*vFrac*cover),z+Math.abs(dot(q,right))/(TAN*aspect*hFrac*cover));}
 // centro de la zona segura en NDC vertical: (bottom-top) por encima del centro del cuadro
 const lift=(SAFE.bottom-SAFE.top)*TAN*d;const lookAt=sub(center,mul(up,lift));
 return {d,back,up,lookAt,position:add(lookAt,mul(back,d)),center};
}
/**
 * Agrupa primitivas pequeñas (≥ 2) situadas fuera y por delante/debajo del objeto principal y las sirve sobre una bandeja:
 * bandeja plana apoyada en la base del objeto, delante de él, y alimento escalado (máx. ×4) hasta ≥ 8 % del alto visible
 * en el plano general que encuadra objeto + bandeja. Idempotente (reutiliza la bandeja existente).
 */
function serve(ents,ob,aspect){
 const objH=ob.max[1]-ob.min[1],objW=ob.max[0]-ob.min[0];
 const items=ents.filter(e=>e.type==='primitive'&&!/-bandeja$/.test(e.id)&&isVec(e.props?.position)&&e.props.position[1]<(ob.min[1]+ob.max[1])/2&&e.props.position[2]>(ob.min[2]+ob.max[2])/2);
 if(items.length<2)return null;
 const size=e=>Array.isArray(e.props.dimensions)?Math.max(...e.props.dimensions):2*(e.props.radius??.1);
 const c=mul(items.reduce((a,e)=>add(a,e.props.position),[0,0,0]),1/items.length);
 let spread=0;for(const e of items)spread=Math.max(spread,Math.hypot(e.props.position[0]-c[0],e.props.position[2]-c[2])+size(e)/2);
 // altura visible aproximada del plano general (objeto + bandeja) con la cobertura del encaje seguro
 const visH=objH*1.35/((1-SAFE.top-SAFE.bottom)*.9);
 const pile=Math.max(...items.map(size))*.6+spread*.35;
 const k=Math.min(4,Math.max(1,.08*visH/Math.max(1e-6,pile)));
 const trayW=Math.max(objW*.45,2*spread*k+.12),trayD=Math.max(trayW*.55,2*spread*k*.7+.1),trayH=Math.max(.03,trayW*.04);
 const ty=ob.min[1]+trayH/2,tz=ob.max[2]+trayD/2+.08,tx=(ob.min[0]+ob.max[0])/2;
 for(const e of items){const q=e.props,rel=sub(q.position,c);
  if(Array.isArray(q.dimensions))q.dimensions=r4(q.dimensions.map(v=>v*k));if(Number.isFinite(q.radius))q.radius=+(q.radius*k).toFixed(4);
  const h=Array.isArray(q.dimensions)?Math.min(...q.dimensions):2*(q.radius??.05);
  q.position=r4([tx+rel[0]*k,ty+trayH/2+h/2+Math.max(0,rel[1])*k,tz+rel[2]*k]);}
 const id=(items[0].id.replace(/-\d+$/,''))+'-bandeja';let tray=ents.find(e=>e.id===id);
 const props={shape:'box',dimensions:r4([trayW,trayH,trayD]),position:r4([tx,ty,tz]),rotation:[0,0,0],color:'#e7e5e4'};
 if(tray)tray.props=props;else{tray={id,type:'primitive',props};const i0=ents.indexOf(items[0]);ents.splice(i0,0,tray);}
 const pts=corners({min:[tx-trayW/2,ty-trayH/2,tz-trayD/2],max:[tx+trayW/2,ty+trayH/2+pile*k,tz+trayD/2]});
 return {points:pts,log:'sirve '+items.length+' piezas en bandeja ×'+k.toFixed(2)};
}
/** NDC vertical del punto más bajo visible de `pts` (−1 = borde inferior); null si ninguno queda delante. */
function lowestNdc(frame,pts){let lo=null;for(const q of pts){const v=sub(q,frame.position),z=-dot(v,frame.back);if(z<=.05)continue;const y=dot(v,frame.up)/(z*TAN);lo=lo==null?y:Math.min(lo,y);}return lo;}
/** NDC vertical del punto más alto visible de `pts`. */
function highestNdc(frame,pts){let hi=null;for(const q of pts){const v=sub(q,frame.position),z=-dot(v,frame.back);if(z<=.05)continue;const y=dot(v,frame.up)/(z*TAN);hi=hi==null?y:Math.max(hi,y);}return hi;}
/**
 * Libera la banda de subtítulos: primero baja el punto de mira (el sujeto sube en cuadro) mientras el foco no invada la banda
 * superior de texto; si no basta, aleja la cámara a lo largo de su eje (máx. ×maxFactor).
 */
function clearBottom(frame,pts,focusPts=pts,{maxFactor=1.8}={}){const line=-1+2*SAFE.bottom,ceil=1-2*Math.max(SAFE.top,.12);let f=frame;const d0=frame.d,top0=highestNdc(frame,pts)??-1;
 const at=(lookAt,d)=>({...f,d,lookAt,position:add(lookAt,mul(f.back,d))});
 for(let n=0;n<80;n++){const lo=lowestNdc(f,pts);if(lo==null||lo>=line)return f;
  const down=at(sub(f.lookAt,mul(f.up,.04*TAN*f.d)),f.d),hi=highestNdc(down,focusPts),top=highestNdc(down,pts);
  if(hi!=null&&hi<=ceil&&(top==null||top<=ceil||top<=top0-.02)){f=down;continue;}
  if(f.d>=d0*maxFactor)return f;f=at(f.lookAt,f.d*1.04);}
 return f;}
/** Empuja la cámara a lo largo de su eje hasta quedar fuera de los bounds (con margen) del objeto. */
function outside(frame,objBox,margin){let {d}=frame;const step=Math.max(.02,margin/2);let pos=add(frame.lookAt,mul(frame.back,d)),n=0;
 while(inside(pos,objBox,margin)&&n++<400){d+=step;pos=add(frame.lookAt,mul(frame.back,d));}return {...frame,d,position:pos};}

function sceneText(scene,i,texts){return canonical([texts?.[i],scene.visualIntent,scene.description,scene.notes,scene.title].filter(x=>typeof x==='string').join(' '));}
function mentioned(text,parts){const out=[];
 for(const p of parts){const role=roleOf(p.id);if(!ROLES.includes(role))continue;
  const tokens=p.id.split('-').slice(1).filter(w=>w.length>3).map(w=>w.replace(/e?s$/,''));
  if(ROLE_WORDS[role].test(text)||tokens.some(w=>text.includes(w)))out.push(p);}
 return out;}

/**
 * Aplica la puesta en escena a todas las escenas con un componente generated de piezas por rol.
 * opts: {catalog, aspect, texts: string[] por escena (narración + visualIntent), isSubject?: (e)=>bool}
 */
// Una cámara fuera de la esfera atmosférica de CinematicWorld (radio 60) sólo ve el color de fondo: escena casi negra.
// Acerca cada posición hacia la mira, sobre la misma línea de visión, hasta quedar dentro del radio seguro. Devuelve true si cambió algo.
const WORLD_SAFE_RADIUS=60*.85;
function insideWorld(cam){let changed=false;const fix=v=>{if(!isVec(v)||Math.hypot(...v)<=WORLD_SAFE_RADIUS)return v;const look=isVec(cam.lookAt)?cam.lookAt:[0,0,0];let lo=0,hi=1;for(let n=0;n<40;n++){const m=(lo+hi)/2;if(Math.hypot(...add(look,mul(sub(v,look),m)))<=WORLD_SAFE_RADIUS)lo=m;else hi=m;}changed=true;return r4(add(look,mul(sub(v,look),lo)));};
 cam.position=fix(cam.position);for(const t of cam.tracks??[])if(t.property==='position')for(const k of t.keyframes??[])k.value=fix(k.value);return changed;}
function stage(raw,{catalog=[],aspect=1080/1920,texts=[],isSubject=null}={}){
 const scenes=raw.video?.scenes??raw.scenes??[],changes=[],firstScale=new Map(),generalD=new Map();
 for(const sc of scenes)for(const e of sc.entities??[])if(e.type==='generated'&&e.props?.componentId&&!(sc.entities??[]).some(x=>x.type==='character')){if(!firstScale.has(e.props.componentId))firstScale.set(e.props.componentId,e.props.scale);}
 for(const [i,scene] of scenes.entries()){
  const ents=scene.entities??[];const subject=ents.find(e=>e.type==='generated'&&(isSubject?isSubject(e):true)&&componentOf(e,raw,catalog)?.parts?.some(p=>ROLES.includes(roleOf(p.id))));
  if(!subject)continue;const comp=componentOf(subject,raw,catalog),byId=new Map(comp.parts.map(p=>[p.id,p]));
  const dur=Math.max(.1,(scene.end??0)-(scene.start??0)),text=sceneText(scene,i,texts),log=[];
  const focusParts=mentioned(text,comp.parts),internal=comp.parts.filter(p=>ROLES.includes(roleOf(p.id))),shell=comp.parts.filter(p=>roleOf(p.id)==='shell').map(p=>p.id);
  const detail=DETAIL.test(text);
  // pieza enfocada: la de rol más interno mencionada (food > holder > heater > rotor)
  const focus=detail?['food','holder','heater','rotor'].map(r=>focusParts.find(p=>roleOf(p.id)===r)).find(Boolean)??null:null;
  const effects=ents.some(e=>['airflow','particles','glow','arrow'].includes(e.type));
  const p=subject.props;p.mechanism=p.mechanism??{};
  // 0) apoyo en el suelo (y=0 en todos los entornos): un aparato hundido queda tapado por el suelo y la cámara/las métricas
  // encuadrarían piezas invisibles. Los efectos 3D de la escena se desplazan con él para conservar su relación.
  if(!(subject.tracks??[]).some(t=>/position/.test(t.property))){const lo=Math.min(...(componentWorldPoints(subject,raw,catalog)??[[0,0,0]]).map(q=>q[1]));
   if(lo<-.02){const dy=Math.round(-lo*1e4)/1e4;for(const e of ents)if(e===subject||!['character','text'].includes(e.type)&&isVec(e.props?.position)&&!(e.tracks??[]).some(t=>/position/.test(t.property)))e.props.position=[e.props.position[0],Math.round((e.props.position[1]+dy)*1e4)/1e4,e.props.position[2]];log.push('apoyado en el suelo +'+dy.toFixed(2));}}
  if(firstScale.has(p.componentId)&&p.scale!==firstScale.get(p.componentId)&&!ents.some(e=>e.type==='character')){if(firstScale.get(p.componentId)===undefined)delete p.scale;else p.scale=firstScale.get(p.componentId);log.push('escala continua');}
  const foodOrFlow=effects||focusParts.some(q=>roleOf(q.id)==='food');
  // 1) corte desde el inicio
  if(internal.length&&shell.length&&(focusParts.length||effects||p.mechanism.cutaway)){
   const c=p.mechanism.cutaway??{axis:'z',side:'positive',depth:.6,shell:[...shell]};
   const sh=new Set(c.shell??shell);
   // piezas adosadas a la carcasa (panel, botones) se cortan con ella; el soporte que envuelve al alimento se abre si se habla de él o del flujo
   for(const q of comp.parts)if(!sh.has(q.id)&&(roleOf(q.id)==='control'||(foodOrFlow&&roleOf(q.id)==='holder'))){sh.add(q.id);log.push('abre '+q.id);}
   if(focus){const fb=groupBox(focus,comp.parts,byId);for(const q of comp.parts)if(q!==focus&&!sh.has(q.id)&&contains(localBox(q,byId),fb)){sh.add(q.id);log.push('abre '+q.id);}}
   const next={...c,shell:[...sh].slice(0,32),open:true,start:0,end:Math.min(.5,dur),shellOpacity:Math.min(c.shellOpacity??1,.35),depth:Math.max(c.depth??.5,.55)};
   if(JSON.stringify(next)!==JSON.stringify(p.mechanism.cutaway)){p.mechanism.cutaway=next;log.push('corte abierto desde 0s');}
  }
  // 2) contraste de la carcasa (fondo cálido/oscuro y piezas internas): luminancia mínima y razón ≥ 1.6 con el interior
  const inner=internal.map(q=>luminance(q.material?.color??'#808080')),innerMax=inner.length?Math.max(...inner):0;
  p.mechanism.colorShift=p.mechanism.colorShift??[];
  for(const id of shell){const q=byId.get(id),col=q.material?.color;if(!/^#[0-9a-fA-F]{6}$/.test(col??''))continue;if(p.mechanism.colorShift.some(x=>x.partId===id))continue;
   const target=Math.max(.22,Math.min(.6,(innerMax+.05)*1.6-.05));if(luminance(col)>=target&&ratio(luminance(col),innerMax)>=1.6)continue;
   const light=lighten(col,target);if(light!==col&&p.mechanism.colorShift.length<8){p.mechanism.colorShift.push({partId:id,from:light,to:light,start:0,end:dur});log.push('aclara '+id);}}
  if(!p.mechanism.colorShift.length)delete p.mechanism.colorShift;
  // 3a) presentador: junto al objeto, y objeto escalado para ocupar ≥ 35 % del alto del encuadre conjunto
  const actors=ents.filter(e=>e.type==='character'&&isVec(e.props?.position));
  if(actors.length){const camera=require('./camera-director.cjs');
   // crecimiento acotado: en vertical el encuadre conjunto suele estar limitado por el ancho, y escalar el objeto también ensancha
   // el grupo, así que la fracción apenas sube; sin cota la escala se dispara (×7), el presentador queda diminuto y la cámara sale del mundo.
   const s0=Number.isFinite(p.scale)?p.scale:1,cap=s0*MAX_GROWTH;let lastFrac=null;
   for(let it=0;it<8;it++){const ob=boundsOf(toWorld(subject,corners(boundsOf(comp.parts.flatMap(q=>corners(localBox(q,byId))))))),oc=mul(add(ob.min,ob.max),.5);
    let right=ob.max[0];for(const a of actors){let ab;try{ab=boundsOf(camera.world(a,raw.assets??[],catalog));}catch{break;}const hw=(ab.max[0]-ab.min[0])/2,ac=(ab.min[0]+ab.max[0])/2,nx=right+hw*.9-(ac-a.props.position[0]);a.props.position=r4([nx,a.props.position[1],oc[2]+(ob.max[2]-oc[2])*.3]);right=nx+hw;}
    let pts=toWorld(subject,corners(boundsOf(comp.parts.flatMap(q=>corners(localBox(q,byId))))));for(const a of actors){try{pts=pts.concat(camera.world(a,raw.assets??[],catalog));}catch{}}
    const fr=safeFrame(pts,[0,.18,1],aspect,{cover:.9}),visH=2*TAN*fr.d,frac=(ob.max[1]-ob.min[1])/visH;if(frac>=.35)break;
    const cur=Number.isFinite(p.scale)?p.scale:1;if(cur>=cap-1e-4||lastFrac!==null&&frac<lastFrac*1.05){log.push('escala acotada x'+(cur/s0).toFixed(2));break;}lastFrac=frac;
    p.scale=+Math.min(cap,cur*Math.min(1.6,.37/frac)).toFixed(4);}
   log.push('presentador junto al objeto');}
  // 3c) ración servida (plano general): las primitivas sueltas delante del objeto se agrupan sobre una bandeja procedural
  //     apoyada a la altura de la base del objeto y se escalan para ser legibles (≥ 8 % del alto del encuadre).
  let servingPts=[];
  if(!focus){const ob0=boundsOf(toWorld(subject,corners(boundsOf(comp.parts.flatMap(q=>corners(localBox(q,byId))))))),served=serve(ents,ob0,aspect);if(served){servingPts=served.points;log.push(served.log);}}
  // 3) cámara
  const objLocal=boundsOf(comp.parts.flatMap(q=>corners(localBox(q,byId)))),objPts=toWorld(subject,corners(objLocal)),objBox=boundsOf(objPts);
  const objR=Math.max(...sub(objBox.max,objBox.min))/2;
  const axis=p.mechanism.cutaway?.axis??'z',sign=p.mechanism.cutaway?.side==='negative'?-1:1;const side=[0,0,0];side[{x:0,y:1,z:2}[axis]]=sign;
  let view=rotate(side,isVec(p.rotation)?p.rotation:[0,0,0]);if(Math.abs(view[1])>.9)view=[0,1,.3];
  const dir=unit(add(unit([view[0],0,view[2]]),[0,detail?.25:.18,0]));
  let points=objPts,minDistance=0;
  if(focus){const fb=groupBox(focus,comp.parts,byId),fp=toWorld(subject,corners(fb)),fs=Math.max(...sub(boundsOf(fp).max,boundsOf(fp).min));points=fp;minDistance=fs*3;}
  else{if(actors.length){const camera=require('./camera-director.cjs');for(const a of actors){try{points=points.concat(camera.world(a,raw.assets??[],catalog));}catch{}}}points=points.concat(servingPts);}
  const gkey=!focus&&!actors.length?p.componentId:null;if(gkey&&generalD.has(gkey))minDistance=Math.max(minDistance,generalD.get(gkey)*.97);
  let frame=safeFrame(points,dir,aspect,{cover:focus?.8:.9,minDistance});if(focus)frame=clearBottom(frame,objPts,points);frame=outside(frame,objBox,Math.max(.08,objR*.25));
  let far=safeFrame(points,dir,aspect,{cover:focus?.8:.9,minDistance:frame.d*1.12});if(focus){far={...far,lookAt:frame.lookAt,position:add(frame.lookAt,mul(far.back,far.d))};far=clearBottom(far,objPts,points);}far=outside(far,objBox,Math.max(.08,objR*.25));
  if(gkey)generalD.set(gkey,frame.d);
  // órbita lenta (más amplia sin efectos, donde el único movimiento es la cámara) + dolly; nunca dentro del objeto
  const yaw=(effects?.06:.14)*(i%2?-1:1),cen=frame.lookAt,mid=mul(add(far.position,frame.position),.5);
  let keys=[[0,yawAround(far.position,cen,-yaw)],[dur/2,yawAround(mid,cen,0)],[dur,yawAround(frame.position,cen,yaw)]];
  if(keys.some(([,v])=>inside(v,objBox,Math.max(.08,objR*.25))))keys=[[0,far.position],[dur,frame.position]];
  scene.camera={position:r4(keys[0][1]),lookAt:r4(frame.lookAt),tracks:[{property:'position',keyframes:keys.map(([t,v],k)=>({time:Math.floor(t*1000)/1000,value:r4(v),...(k?{easing:'easeInOut'}:{})}))}]};
  if(insideWorld(scene.camera))log.push('cámara devuelta dentro del mundo');
  log.push((focus?'detalle '+focus.id:'plano general')+' d='+frame.d.toFixed(2));
  // 3b) primitivas/objetos dentro de los bounds del objeto (atraviesan la carcasa): se colocan delante, fuera de él
  for(const e of ents){if(!['primitive','object'].includes(e.type)||!isVec(e.props?.position))continue;const q=e.props.position;if(!inside(q,objBox,.02))continue;
   const out=[...q];out[2]=+(objBox.max[2]+.12).toFixed(4);out[1]=Math.max(objBox.min[1],Math.min(q[1],objBox.min[1]+.3));e.props.position=r4(out);log.push('saca '+e.id+' fuera del objeto');}
  // 4) efectos a escala del objeto
  for(const e of ents){const q=e.props;if(!q)continue;
   if(e.type==='airflow'){const before=JSON.stringify(q);q.size=Math.min(q.size??.08,+(objR*.05).toFixed(4));q.count=Math.min(q.count??24,20);q.radius=Math.min(q.radius??1,+(objR*.75).toFixed(4));q.height=Math.min(q.height??1.2,+(objR*1.4).toFixed(4));if(JSON.stringify(q)!==before)log.push('airflow a escala');}
   if(e.type==='particles'){const before=JSON.stringify(q);if(Number.isFinite(q.size))q.size=Math.min(q.size,+(objR*(focus?.03:.06)).toFixed(4));if(Number.isFinite(q.count))q.count=Math.min(q.count,30);if(JSON.stringify(q)!==before)log.push('partículas a escala');}}
  changes.push({scene:scene.id,focus:focus?.id??null,subject:subject.id,presenter:actors.length>0,actions:log});
 }
 fitStaged(raw,changes,catalog);
 return changes;
}
/**
 * 5) Ocupación medida (scene-metrics): ajusta distancia y altura de la cámara de las escenas escenificadas para que el objeto ocupe
 * 45–65 % del alto (general) o 55–80 % (detalle) sin invadir título ni subtítulos, y encadena cámaras continuables (sin «pop»).
 * Idempotente; se puede volver a aplicar tras retoques de cámara posteriores.
 */
function fitStaged(raw,changes,catalog=[]){const occ=require('./subject-occupancy.cjs'),shots={},only=[],subjects={};for(const c of changes){shots[c.scene]=c.focus?'detail':'general';only.push(c.scene);if(c.presenter&&c.subject)subjects[c.scene]=c.subject;}
 if(!only.length)return changes;
 const isOutside=(sc,cam)=>{const subj=(sc.entities??[]).find(e=>e.type==='generated');return !subj||cameraOutside({...sc,camera:cam},subj,raw,catalog);};
 for(const fit of occ.fitOccupancy(raw,{catalog,shots,only,isOutside,subjects})){const c=changes.find(x=>x.scene===fit.scene);c?.actions.push('ocupación '+fit.from+'→'+fit.to);}
 for(const ch of occ.chainCameras(raw,{only})){const c=changes.find(x=>x.scene===ch.scene);c?.actions.push('cámara encadenada con la escena anterior');}
 return changes;}
/** true si la cámara (en todo su recorrido) queda fuera de los bounds del objeto. */
function cameraOutside(scene,subject,raw={},catalog=[]){const comp=componentOf(subject,raw,catalog);if(!comp)return true;
 // esquinas locales de la caché (mismos valores); con ids repetidos la caché pierde piezas y se recalcula como antes
 const hit=comp.parts.length?cornerHit(comp):null,local=hit&&hit.map.size===comp.parts.length?(hit.pts??=[...hit.map.values()].flat()):(byId=>comp.parts.flatMap(q=>corners(localBox(q,byId))))(new Map(comp.parts.map(p=>[p.id,p])));
 const box=boundsOf(toWorld(subject,corners(boundsOf(local))));
 const c=scene.camera??{},keys=[c.position,...(c.tracks??[]).filter(t=>t.property==='position').flatMap(t=>t.keyframes.map(k=>k.value))].filter(isVec);
 const segs=keys.length>1?keys.slice(1).flatMap((b,j)=>Array.from({length:11},(_,s)=>add(keys[j],mul(sub(b,keys[j]),s/10)))):keys;return segs.every(p=>!inside(p,box));}
/** Puntos (esquinas por pieza) del componente en mundo, con la misma transformación que GeneratedEntity. */
// Esquinas locales por pieza: encuadre y métricas las piden cientos de veces por escena.
// Caché por identidad del array de piezas (WeakMap) validada contra una copia plana de SOLO los campos geométricos
// (id, parentId, position, rotation, scale, geometry): si alguien muta una pieza en sitio, la comparación exacta falla y se recalcula.
// Sin JSON.stringify de la pieza entera (material, animaciones…): es ~10x más barato y no hay colisiones.
const LOCAL_CORNERS=new WeakMap();
const GEO_FIELDS=['id','parentId','position','rotation','scale','geometry'];
function flatGeo(v,out){if(Array.isArray(v)){out.push(v.length);for(const x of v)flatGeo(x,out);}else if(v&&typeof v==='object'){const k=Object.keys(v);out.push(k.length);for(const n of k){out.push(n);flatGeo(v[n],out);}}else out.push(v);return out;}
function sameGeo(v,flat,c){if(Array.isArray(v)){if(flat[c.i++]!==v.length)return false;for(const x of v){if(x!==null&&typeof x==='object'){if(!sameGeo(x,flat,c))return false;}else if(!Object.is(flat[c.i++],x))return false;}return true;}
 if(v&&typeof v==='object'){const k=Object.keys(v);if(flat[c.i++]!==k.length)return false;for(const n of k){if(flat[c.i++]!==n||!sameGeo(v[n],flat,c))return false;}return true;}
 return Object.is(flat[c.i++],v);}
function geoSnapshot(parts){const out=[parts.length];for(const p of parts)for(const f of GEO_FIELDS)flatGeo(p?.[f],out);return out;}
function geoUnchanged(parts,flat){const c={i:1};if(flat[0]!==parts.length)return false;for(const p of parts)for(const f of GEO_FIELDS)if(!sameGeo(p?.[f],flat,c))return false;return true;}
// Entrada de caché validada de un componente: esquinas por pieza, nube plana de esquinas y resultados mundo ya calculados.
// Sesión de lectura: dentro de `withCornerSession(fn)` la geometría de un componente se valida una sola vez (fn no debe mutar piezas).
let session=null;
function withCornerSession(fn){const outer=session;session??=new Set();try{return fn();}finally{session=outer;}}
function cornerHit(comp){const parts=comp.parts;let hit=LOCAL_CORNERS.get(parts);
 if(hit&&session?.has(parts))return hit;
 if(!hit||!geoUnchanged(parts,hit.flat)){const byId=new Map(parts.map(p=>[p.id,p]));hit={flat:geoSnapshot(parts),map:new Map(parts.map(q=>[q.id,corners(localBox(q,byId))])),pts:null,world:[]};LOCAL_CORNERS.set(parts,hit);}
 session?.add(parts);return hit;}
const sameSig=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))return false;return true;};
// Puntos en mundo: dependen sólo de las esquinas (hit) y de la firma de transformación/corte; se memorizan las últimas WORLD_SLOTS firmas.
// Los resultados se congelan: se comparten entre llamadas y ningún llamador debe mutarlos.
const WORLD_SLOTS=8;
function componentWorldPoints(e,raw={},catalog=[],{time=null}={}){const comp=componentOf(e,raw,catalog);if(!comp?.parts?.length)return null;
 const hit=cornerHit(comp),p=e.props??{},n=p.normalization,norm=!!(n&&Number.isFinite(n.scale)&&isVec(n.offset)),rot=isVec(p.rotation)?p.rotation:[0,0,0],pos=isVec(p.position)?p.position:[0,0,0];
 // Vista en corte (MechanismRig): las piezas de carcasa se recortan por el plano; los puntos más allá se proyectan sobre él.
 const c=p.mechanism?.cutaway;let progress=0;if(c&&time!=null){const s0=c.start??0,e0=c.end??s0+1.2,x=Math.max(0,Math.min(1,(time-s0)/Math.max(1e-6,e0-s0)));progress=c.open?1:x*x*(3-2*x);}
 const sig=[Number.isFinite(p.scale)?p.scale:1,rot[0],rot[1],rot[2],pos[0],pos[1],pos[2],norm?n.scale:0,norm?n.offset[0]:0,norm?n.offset[1]:0,norm?n.offset[2]:0,progress>0?1:0];
 if(progress>0){sig.push(c.axis??'z',c.side==='negative'?-1:1,c.depth??.5,progress);for(const id of c.shell??[])sig.push(id);}
 for(const w of hit.world)if(sameSig(w.sig,sig))return w.pts;
 let flat;
 if(progress>0){const per=new Map(hit.map),all=boundsOf([...per.values()].flat()),i={x:0,y:1,z:2}[c.axis??'z'],sign=c.side==='negative'?-1:1,lo=all.min[i],hi=all.max[i],cut=(sign>0?hi:lo)-sign*(hi-lo)*(c.depth??.5)*progress;
  for(const id of c.shell??[]){const pts=per.get(id);if(!pts)continue;const kept=pts.map(p=>{const q=[...p];q[i]=sign>0?Math.min(q[i],cut):Math.max(q[i],cut);return q;});per.set(id,kept);}
  flat=[...per.values()].flat();}
 else flat=hit.pts??=[...hit.map.values()].flat();
 const pts=toWorld(e,flat);for(const q of pts)Object.freeze(q);Object.freeze(pts);
 hit.world.push({sig,pts});if(hit.world.length>WORLD_SLOTS)hit.world.shift();
 return pts;}
module.exports={withCornerSession,stage,insideWorld,fitStaged,componentWorldPoints,geometryPoints,localBox,safeFrame,clearBottom,lowestNdc,highestNdc,cameraOutside,luminance,mentioned,SAFE};
