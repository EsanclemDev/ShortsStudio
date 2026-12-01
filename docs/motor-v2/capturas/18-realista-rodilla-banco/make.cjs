// Props de prueba: arrodillado, estiramiento de flexor (rodilla atrás) y press de banca, realista y cartoon, vista lateral.
// Uso: node make.cjs <props-de-17-realista-poses.json> <carpeta-salida>
const fs=require('fs'),path=require('path');
const src=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).video,out=process.argv[3];
const look={realism:'realistic',...src.scenes[0].entities[0].props.appearance};
const mk=(id,i,extra,realistic=true)=>({id,start:i*2,end:i*2+2,presentation:'clean',look:'cinematic',accent:'#FBBF24',environment:'studio',
 camera:{mode:'static',position:[0,.7,4.2],lookAt:[0,.6,0]},transition:{type:'cut',durationInFrames:1},
 entities:[{id:'presenter',type:'character',start:0,props:{visualStyle:'cartoon3d',action:'idle',expression:'neutral',facing:1.57,size:3.4,position:[0,0,0],...extra,
  appearance:realistic?look:(({realism,...a})=>a)(look)}}]});
const bench={workout:{reps:3,period:2,exercise:'benchPress'}};
const scenes=[mk('kneel-real',0,{posture:'kneel'}),mk('flexor-real',1,{posture:'hipFlexorStretch'}),mk('bench-real',2,bench),
 mk('kneel-cartoon',3,{posture:'kneel'},false),mk('bench-cartoon',4,bench,false)];
fs.writeFileSync(path.join(out,'props-16x9.json'),JSON.stringify({video:{schemaVersion:1,id:'pose-check-2',title:'Pose check 2',fps:30,width:1920,height:1080,duration:scenes.length*2,scenes}},null,1));
