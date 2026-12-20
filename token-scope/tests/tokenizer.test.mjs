import assert from 'node:assert';
import {estimateTokens,analyzeText} from '../js/tokenizer.js';
import {MODELS,budgetFor} from '../js/models.js';
import {planChunks,splitByLines} from '../js/chunk.js';

assert.equal(estimateTokens(''),0);
assert.ok(estimateTokens('halo dunia ini contoh teks bahasa indonesia yang cukup panjang')>5);
const code=analyzeText('const x = computeValue(inputData, options);','a.js');
assert.equal(code.kind,'kode');assert.ok(code.tokens>3);
const b=budgetFor(MODELS[0],50000,20);
assert.equal(b.effective,160000);assert.equal(b.fits,true);
assert.equal(budgetFor(MODELS[0],190000,20).fits,false);
const files=[{name:'a.js',tokens:900,text:'x\n'.repeat(900)},{name:'b.js',tokens:300,text:'y'},{name:'c.js',tokens:300,text:'z'}];
const chunks=planChunks(files,1000);
assert.ok(chunks.every(c=>c.tokens<=1000||c.files.length===1));
assert.ok(splitByLines(files[0],200).length>1);
console.log('semua test lolos');
