import test from 'node:test';import assert from 'node:assert/strict';import {digest,token,cleanIds,installSync} from '../server/favorites-sync.js';import {qrMatrix} from '../server/qr.js';
test('tokens are random 256 bit and hashed',()=>{const a=token(),b=token();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);assert.notEqual(a,digest(a));assert.equal(digest(a),digest(a))});
test('only registered IDs accepted, deduplicated',()=>assert.deepEqual(cleanIds([1,1,2,'2',null,3],new Set([1,2])),[1,2]));
test('QR matrix generated locally',()=>{const m=qrMatrix('https://example.com/#pair='+token());assert.ok(m.length>21);assert.ok(m.every(r=>r.length===m.length&&r.every(v=>typeof v==='boolean')))});
test('disabled configuration does not require database',()=>{const routes={};const app={use(){},get(p,f){routes[p]=f},post(){}};installSync(app,[]);routes['/api/sync/config']({}, {json:r=>assert.equal(r.enabled,false)})});
