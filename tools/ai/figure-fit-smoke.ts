import assert from 'node:assert/strict';
import {figureFontSize} from '../../src/engine/effects/screen/EditorialChips';
// short figures keep their size; long value+unit shrink to fit the narrowest slot
assert.equal(figureFontSize('9','%'),190);
assert.equal(figureFontSize('1,6','g/kg'),190);
assert.equal(figureFontSize('12345'),150);
const s=figureFontSize('246','personas');
assert.ok(s<190&&s>=140,'246 personas shrinks: '+s);
assert.ok(figureFontSize('8.000','pasos/día')<150,'long value and unit shrink');
assert.equal(figureFontSize('246','personas'),s,'deterministic');
console.log('figure fit smoke OK');
