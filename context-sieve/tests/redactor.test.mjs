import assert from 'node:assert';
import { redactSecrets } from '../js/redactor.js';
const r = redactSecrets('token=abc123secret api_key: xyz789 hubungi dev@example.com');
assert.ok(!r.text.includes('abc123secret') && !r.text.includes('dev@example.com'));
assert.ok(r.count >= 3);
console.log('redactor ok');
