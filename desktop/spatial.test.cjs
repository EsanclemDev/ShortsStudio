const {test}=require('node:test'),assert=require('node:assert/strict');const {inspect}=require('./spatial.cjs'),{caffeinePatch}=require('./narrative-layout.cjs'),{decision}=require('./quality-comparison.cjs');const v=require('../tests/fixtures/caffeine-v08.json');
test('caffeine regression detects coincident objects and excessive zoom',()=>{const r=inspect(v);assert.ok(r.issues.some(i=>i.code==='SPATIAL_COINCIDENT'));assert.ok(r.issues.some(i=>i.code==='SPATIAL_OVERSIZE'));});
test('critical candidate cannot be accepted',()=>assert.equal(decision({score:40},{score:90,spatial:{critical:1}}).accept,false));
test('storyboard repair preserves scene intervals and source',()=>{const p=caffeinePatch(v);assert.deepEqual(p.scenes.map(s=>[s.id,s.start,s.end]),v.scenes.map(s=>[s.id,s.start,s.end]));assert.equal(p.scenes[0].entities[0].props.action,'drink');assert.equal(p.scenes[1].anatomicalJourney.steps[1].target,'brain');assert.equal(v.scenes[0].entities[0].type,'generated');});
test('realistic head box follows the smaller realistic head (bodyLook head ×0.47 on a neck), not the cartoon skull',()=>{const {actorShape}=require('./spatial.cjs');
 const top=pr=>Math.max(...actorShape(pr,3.4).head.map(p=>p[1])),cartoon={visualStyle:'cartoon3d',appearance:{age:'adult'}},real={visualStyle:'cartoon3d',appearance:{age:'adult',realism:'realistic'}};
 assert.equal(top(cartoon),3.41);
 // crown of the realistic adult (CartoonCharacter3D hair cap 0.71 head units above headCenterY+neck, legs ×1.45 and sole drop) ≈ 2.89: the box covers it with a proportional margin
 const crown=(2.72-(1-.68*.47)*.63+.16)+.71*.68*.47+.3375-.121,t=top(real);assert.ok(t>crown&&t<crown+.25,`top ${t} vs crown ${crown}`);
 assert.ok(t<top(cartoon)-.25);});
