import assert from 'node:assert/strict';
import {continuousCamera,cameraContinuable} from '../../src/engine/director/timeline/Continuity';
/** Scene-start camera continuity: small changes blend; a large jump of distance/aim opens directly on the scene's own framing. */
const cam=(p:[number,number,number],l:[number,number,number])=>({position:p,lookAt:l});
const video:any={fps:30,scenes:[
 {id:'a',start:0,end:5,entities:[],camera:cam([0,3,11],[0,1.1,0])},
 {id:'b',start:5,end:10,entities:[],camera:cam([-1.9,3.7,6.1],[0,2.2,0])},
 {id:'c',start:10,end:15,entities:[],camera:cam([-1.8,3.65,6.0],[0,2.2,0])}]};
// a→b: dolly 11→6 and new aim → no blend, frame 0 already shows b's framing
assert.equal(cameraContinuable(cam([0,3,11],[0,1.1,0]),cam([-1.9,3.7,6.1],[0,2.2,0])),false);
const b0=continuousCamera(video,video.scenes[1],0) as any;
assert.deepEqual(b0.position,[-1.9,3.7,6.1],'pop: frame 0 must already be the scene framing');
// b→c: near-identical shot → smooth blend from the previous camera
assert.equal(cameraContinuable(cam([-1.9,3.7,6.1],[0,2.2,0]),cam([-1.8,3.65,6.0],[0,2.2,0])),true);
const c0=continuousCamera(video,video.scenes[2],0) as any;
assert.deepEqual(c0.position,[-1.9,3.7,6.1]);
console.log('camera-continuity-smoke OK');
