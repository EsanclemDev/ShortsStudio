const test=require('node:test');const assert=require('node:assert');
const {retentionCaptions}=require('./video-generator.cjs');
test('subtítulos por defecto arriba, ≤3 palabras y palabra clave en recuadro',()=>{const p={video:{subtitles:{src:'c.json',wordsPerGroup:5}}};retentionCaptions(p);assert.deepStrictEqual({...p.video.subtitles},{src:'c.json',wordsPerGroup:3,position:'top',emphasis:'box'});});
test('respeta la elección explícita bottom',()=>{const p={video:{subtitles:{src:'c.json',position:'bottom',wordsPerGroup:4}}};assert.deepStrictEqual(retentionCaptions(p),[]);assert.strictEqual(p.video.subtitles.wordsPerGroup,4);});
test('sin subtítulos no hace nada',()=>{assert.deepStrictEqual(retentionCaptions({video:{}}),[]);});
