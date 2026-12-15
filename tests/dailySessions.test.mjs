import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countDailySessions, playerKey, dailySessionLimit } from '../src/helpers/dailySessions.mjs';
const a = { lnr: 'N123', navn: 'Åse', computer: 'pc1' };
test('counts the pair across devices and includes finished sessions', () => {
    const rows = [a, { ...a, computer: 'pc2', status: 'finished' }];
    assert.equal(countDailySessions(rows).get(playerKey(a)), 2);
    assert.equal(countDailySessions([...rows, a]).get(playerKey(a)), 3);
    assert.equal(countDailySessions([a]).get(playerKey(a)), 1);
});
test('different names or library numbers remain separate', () => {
    const rows = [a, {...a,lnr:'N456'}, {...a,navn:'Ola'}];
    assert.equal(countDailySessions(rows).get(playerKey(a)),1);
});
test('normalizes case, outside whitespace and Unicode, including blank library numbers', () => {
    assert.equal(playerKey(a),playerKey({lnr:' n123 ',navn:' a\u030Ase '}));
    assert.equal(playerKey({navn:'Ola'}),playerKey({navn:'ola',lnr:''}));
    assert.equal(playerKey({lnr:'N123',navn:'  '}),null);
    assert.equal(countDailySessions([{lnr:'N123'}]).size,0);
    assert.notEqual(playerKey({lnr:'a|b',navn:'c'}),playerKey({lnr:'a',navn:'b|c'}));
});
test('tenant limits default to two and support other positive integers', () => {
    for (const value of [undefined,null,0,-1,2.5,'3',true]) assert.equal(dailySessionLimit(value),2);
    assert.equal(dailySessionLimit(1),1); assert.equal(dailySessionLimit(3),3);
});
