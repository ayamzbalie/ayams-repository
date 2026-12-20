import {createRequire} from 'node:module';
import assert from 'node:assert';
const core=createRequire(import.meta.url)('../js/core.js');
const r=core.runContract({fnBody:'return [...new Set(input)].filter(v=>v!==0);',requires:'true',ensures:'[...new Set(input)].every(v=>output.includes(v))',generator:'intArray',runs:500,seed:42});
assert.equal(r.ok,false);assert.deepEqual(r.counterexample,[0]);
console.log('preset bug found:',r.counterexample);
