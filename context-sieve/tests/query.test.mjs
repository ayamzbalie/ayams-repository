import assert from 'node:assert';
import { parseQuery, filterResults, highlight } from '../js/query.js';
const p = parseQuery('error +database -cache "pool exhausted"');
assert.deepEqual(p.must, ['database']); assert.deepEqual(p.mustNot, ['cache']);
const kept = filterResults([{text:'database pool exhausted error'},{text:'database cache error'}], p);
assert.equal(kept.length, 1);
assert.ok(highlight('<b>error</b>', ['error']).includes('<mark>error</mark>'));
console.log('query ok');
