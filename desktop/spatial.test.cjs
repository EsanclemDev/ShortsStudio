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

test('actorShape follows posture: stand unchanged, hinge/lie/stretches modelled, posture tracks and cycles widen the union', () => {
 const {actorShape, actorAt} = require('./spatial.cjs'), c = {visualStyle: 'cartoon3d'};
 const top = s => Math.max(...s.head.map(p => p[1])), ext = (s, i) => { const v = s.body.map(p => p[i]); return Math.max(...v) - Math.min(...v); };
 const stand = actorShape(c, 3.4);
 assert.deepEqual(actorShape({...c, posture: 'stand'}, 3.4), stand, 'de pie: idéntico');
 assert.ok(top(actorShape({...c, posture: 'hinge'}, 3.4)) < top(stand) - .3, 'bisagra baja la cabeza');
 const lie = actorShape({...c, posture: 'lie'}, 3.4);
 assert.ok(top(lie) < top(stand) * .6, 'tumbado: cabeza baja');
 assert.ok(ext(lie, 2) > ext(stand, 2) * 2.5, 'tumbado: extensión horizontal en z');
 assert.ok(ext(lie, 1) < ext(stand, 1) * .6, 'tumbado: poca altura');
 assert.ok(top(actorShape({...c, posture: 'lie', lieHeight: 1.2}, 3.4)) > top(lie), 'la altura de la cama sube el cuerpo');
 for (const p of ['hamstringStretch', 'seatedForwardFold', 'quadStretch', 'calfStretch', 'hipFlexorStretch']) assert.ok(top(actorShape({...c, posture: p}, 3.4)) <= top(stand) * 1.05, p);
 assert.ok(top(actorShape({...c, posture: 'seatedForwardFold'}, 3.4)) < top(stand) * .7, 'sentado en el suelo');
 const cyc = actorShape({...c, postureCycle: {from: 'stand', to: 'lie', period: 3}}, 3.4);
 assert.ok(ext(cyc, 2) >= ext(lie, 2) - 1e-9, 'ciclo: unión de posturas');
 const e = {type: 'character', props: c, tracks: [{property: 'props.posture', keyframes: [{time: 0, value: 'stand'}, {time: 2, value: 'lie'}]}]};
 assert.ok(ext({body: actorAt(e, 0).body}, 2) >= ext(lie, 2) - 1e-9, 'track de postura incluido');
});

test('realistic stand↔lie with bed: silhouette holds the bed at position and the standing body beside it (bedside); cartoon/seat:false unchanged', () => {
 const {actorShape, actorAt} = require('./spatial.cjs'), real = {visualStyle: 'cartoon3d', appearance: {realism: 'realistic'}};
 const xs = s => s.body.map(p => p[0]), k = 3.4 / 3.4;
 const down = actorShape({...real, postureFrom: 'stand', posture: 'lie'}, 3.4), up = actorShape({...real, postureFrom: 'lie', posture: 'stand'}, 3.4);
 // facing 0: bedside on local +x (sideX = +bedside); bed spans ±0.69 around position, standing body ~1.06 to its side.
 assert.ok(Math.min(...xs(down)) <= -.69 * k + 1e-9, 'cama: borde izquierdo');
 assert.ok(Math.max(...xs(down)) >= (1.06 + .5) * k, 'cuerpo de pie al lado de la cama');
 assert.ok(Math.min(...down.body.map(p => p[2])) <= -2.17 && Math.max(...down.body.map(p => p[2])) >= 1.17, 'cama: cabecero a pies');
 assert.ok(Math.max(...down.head.map(p => p[0])) > 1, 'cabeza de pie desplazada');
 const bb = s => [0, 1, 2].flatMap(i => [Math.min(...s.body.map(p => p[i])), Math.max(...s.body.map(p => p[i]))]);
 assert.deepEqual(bb(up), bb(down), 'los dos sentidos dan la misma silueta');
 // facing +π/2 (sin>0): the body waits on local -x.
 assert.ok(Math.min(...xs(actorShape({...real, facing: Math.PI / 2, postureFrom: 'stand', posture: 'lie'}, 3.4))) <= -(1.06 + .5));
 const e = {type: 'character', props: {...real, facing: Math.PI / 2, postureFrom: 'stand', posture: 'lie', position: [0, 0, 0]}};
 assert.ok(Math.max(...actorAt(e, 0).body.map(p => p[2])) >= 1.06 + .5 - 1e-9, 'actorAt usa el facing (local -x → mundo +z)');
 // Lying alone: bed included, nothing shifted.
 const lie = actorShape({...real, posture: 'lie'}, 3.4);
 assert.ok(Math.max(...xs(lie)) < 1.06 && Math.min(...lie.body.map(p => p[2])) <= -2.17, 'tumbado: cama sin desplazamiento');
});
