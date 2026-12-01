const fs=require('fs'),path=require('path');
const src=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).video,out=process.argv[3];
const base=src.scenes[0].entities[0];
const look={realism:'realistic',...base.props.appearance};
const mk=(id,i,posture,facing,realistic=true)=>({id,start:i*2,end:i*2+2,presentation:'clean',look:'cinematic',accent:'#FBBF24',environment:'studio',
 camera:{mode:'static',position:[0,1.5,9],lookAt:[0,1.1,0]},transition:{type:'cut',durationInFrames:1},
 entities:[{id:'presenter',type:'character',start:0,props:{visualStyle:'cartoon3d',action:'idle',expression:'neutral',facing,size:3.4,position:[0,0,0],posture,
  appearance:realistic?look:{...look,realism:undefined}}}]});
const scenes=[mk('sit-real',0,'sit',1.3),mk('lie-real',1,'lie',1.3),mk('squat-real',2,'squat',1.3),mk('sit-cartoon',3,'sit',1.3,false),mk('sit-front',4,'sit',0)];
for(const s of scenes)if(!s.entities[0].props.appearance.realism)delete s.entities[0].props.appearance.realism;
const v=(w,h)=>({video:{schemaVersion:1,id:'pose-check',title:'Pose check',fps:30,width:w,height:h,duration:scenes.length*2,scenes}});
fs.writeFileSync(path.join(out,'props-9x16.json'),JSON.stringify(v(1080,1920),null,1));
fs.writeFileSync(path.join(out,'props-16x9.json'),JSON.stringify(v(1920,1080),null,1));
