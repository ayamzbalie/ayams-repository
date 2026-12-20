import assert from 'node:assert';
import {MODELS,budgetFor} from '../js/models.js';
import {savingTips} from '../js/chunk.js';
for(const m of MODELS){
  const b=budgetFor(m,0,20);
  assert.equal(b.cost,0);assert.equal(b.fits,true);
}
assert.ok(savingTips([],0,budgetFor(MODELS[0],0)).length===1);
console.log('test budget lolos');
