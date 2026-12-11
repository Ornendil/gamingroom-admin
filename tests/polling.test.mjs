import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPolling } from '../src/helpers/polling.mjs';

test('visibility changes keep a single polling chain and cleanup stops it', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let listener, resolve, calls = 0;
    const document = {
        hidden: false,
        addEventListener: (_, fn) => listener = fn,
        removeEventListener: (_, fn) => { assert.equal(fn, listener); listener = null; },
    };
    const stop = startPolling({
        request: () => { calls++; return new Promise(r => resolve = r); },
        isPaused: () => false, onError: () => assert.fail('unexpected error'), document,
    });
    for (let i=0; i<5; i++) { document.hidden=true; listener(); document.hidden=false; listener(); }
    assert.equal(calls, 1);
    resolve(); await Promise.resolve(); await Promise.resolve();
    t.mock.timers.tick(5000); assert.equal(calls, 2);
    stop(); resolve(); await Promise.resolve(); await Promise.resolve();
    t.mock.timers.tick(20000); assert.equal(calls, 2); assert.equal(listener, null);
});

test('failed requests recover and editing pauses requests', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let calls=0, errors=0, paused=false;
    const stop=startPolling({ request: async () => { calls++; throw Error('offline'); },
        isPaused:()=>paused, onError:()=>errors++, document:{ hidden:false, addEventListener(){}, removeEventListener(){} } });
    await Promise.resolve(); await Promise.resolve(); assert.equal(errors,1);
    paused=true; t.mock.timers.tick(5000); assert.equal(calls,1);
    paused=false; t.mock.timers.tick(5000); await Promise.resolve(); await Promise.resolve();
    assert.equal(calls,2); assert.equal(errors,2); stop();
});
