// Props mínimas de diagnóstico del realista: zoom a apoyos (asiento, pies, cama, suelo) y transiciones, 9:16 y 16:9.
const fs=require('fs'),path=require('path'),out=process.argv[2];
const look={realism:'realistic',age:'adult',build:'average',hairStyle:'short',facialHair:'none',legwear:'pants',shirtColor:'#2563EB',outfitColor:'#DC2626'};
let i=0;const mk=(id,props,cam,lookAt,extra={})=>({id,start:i*2,end:++i*2,presentation:'clean',look:'cinematic',accent:'#FBBF24',environment:'studio',
 camera:{mode:'static',position:cam,lookAt},transition:{type:'cut',durationInFrames:1},
 entities:[{id:'presenter',type:'character',start:0,props:{visualStyle:'cartoon3d',action:'idle',expression:'neutral',facing:Math.PI/2,size:3.4,position:[0,0,0],...props,appearance:{...look,...(props.appearance||{})}}}]});
const scenes=[
 mk('sit-wide',{posture:'sit',postureFrom:'stand',postureDuration:1.2,action:'explain'},[0,1.5,9],[0,1.1,0]),
 mk('sit-seat-zoom',{posture:'sit'},[0,.75,3.2],[0,.65,0]),
 mk('sit-front-zoom',{posture:'sit',facing:0},[0,.75,3.2],[0,.65,0]),
 mk('sit-stocky-musc',{posture:'sit',action:'think',appearance:{build:'stocky',muscularity:1}},[0,.75,3.2],[0,.65,0]),
 mk('squat-feet-zoom',{posture:'squat',postureFrom:'stand',postureDuration:1.2},[0,.6,3.2],[0,.5,0]),
 mk('lie-bed-zoom',{posture:'lie'},[0,1.1,4.5],[0,.6,0]),
 mk('lie-wide',{posture:'lie',postureFrom:'stand',postureDuration:1.4},[0,1.5,9],[0,1.,0]),
 mk('floor-fold',{posture:'seatedForwardFold'},[0,.6,3.6],[0,.4,0]),
];
const v=(w,h)=>({video:{schemaVersion:1,id:'realista-poses',title:'Realista poses',fps:30,width:w,height:h,duration:i*2,scenes}});
fs.writeFileSync(path.join(out,'props-9x16.json'),JSON.stringify(v(1080,1920),null,1));
fs.writeFileSync(path.join(out,'props-16x9.json'),JSON.stringify(v(1920,1080),null,1));
