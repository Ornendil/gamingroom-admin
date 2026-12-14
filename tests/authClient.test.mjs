import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthClient } from '../src/helpers/authClient.mjs';
const response = (status, data) => ({ status, ok: status < 400, json: async () => data });
const tokens = { accessToken: 'access', csrfToken: 'csrf' };
function setup(fetch) {
    const values = new Map(); const changes = [];
    const client = createAuthClient({ fetch, url: x => x,
        storage: { getItem: k => values.get(k), setItem: (k,v) => values.set(k,v), removeItem: k => values.delete(k) },
        notify: state => changes.push(state),
    }); return { client, values, changes };
}
test('login and refresh update both tokens and notify the UI', async () => {
    const {client,values}=setup(async () => response(200,tokens));
    await client.login('desk1','test'); assert.equal(client.getState().status,'authenticated');
    values.delete('csrfToken'); await client.refresh(); assert.equal(values.get('csrfToken'),'csrf');
});
for (const status of [401,403]) test('repairs auth rejection once: '+status, async () => {
    let writes=0, refreshes=0;
    const {client}=setup(async (url, options) => {
        if (url.includes('/login/')) return response(200,tokens);
        if (url.includes('/refresh/')) {refreshes++; return response(200,{accessToken:'new',csrfToken:'new-csrf'});}
        writes++;
        if (writes===1) return response(status,{message:'CSRF token validation failed'});
        assert.equal(options.headers.Authorization,'Bearer new');
        assert.equal(options.headers['X-CSRF-Token'],'new-csrf');
        return response(200,{status:'success'});
    }); await client.login('desk','test'); await client.request('save');
    assert.equal(writes,2); assert.equal(refreshes,1);
});
test('expired refresh clears session without logout, before any action', async () => {
    const urls=[]; const {client,values}=setup(async url=>{
        urls.push(url); return url.includes('/login/') ? response(200,tokens) : response(401,{});
    }); await client.login('desk','test'); await assert.rejects(client.refresh());
    assert.equal(client.getState().status,'anonymous'); assert.equal(values.size,0);
    assert.equal(urls.some(x=>x.includes('/logout/')),false);
});
test('parallel refreshes share one request', async () => {
    let calls=0, done;
    const {client}=setup(() => {calls++;return new Promise(r=>done=r);});
    const a=client.refresh(), b=client.refresh(); assert.equal(calls,1);
    done(response(200,tokens)); await Promise.all([a,b]);
});
test('network loss hides stale data, blocks writes, and recovers', async () => {
    let offline=false, writes=0;
    const {client}=setup(async url=>{
        if (offline) throw Error('offline');
        if (url.includes('/save/')) writes++;
        return response(200,tokens);
    }); await client.login('desk','test'); offline=true;
    await assert.rejects(client.request('data',{},'GET')); assert.equal(client.getState().status,'unavailable');
    await assert.rejects(client.request('save')); assert.equal(writes,0);
    offline=false; await client.refresh(); assert.equal(client.getState().status,'authenticated');
});
for (const status of [403,500]) test('does not replay generic error '+status, async () => {
    let calls=0; const {client}=setup(async url=>{
        if (url.includes('/login/')) return response(200,tokens);
        calls++; return response(status,{message:'Other failure'});
    }); await client.login('desk','test'); await assert.rejects(client.request('save')); assert.equal(calls,1);
});
test('ambiguous write failure is never replayed', async () => {
    let calls=0; const {client}=setup(async url=>{
        if (url.includes('/login/')) return response(200,tokens);
        calls++; throw Error('lost response');
    }); await client.login('desk','test'); await assert.rejects(client.request('save')); assert.equal(calls,1);
});
test('logout clears UI despite network failure and late refresh cannot restore it', async () => {
    let finish;
    const {client,values}=setup(async url=>{
        if (url.includes('/login/')) return response(200,tokens);
        if (url.includes('/logout/')) throw Error('offline');
        return new Promise(r=>finish=r);
    }); await client.login('desk','test'); const pending=client.refresh();
    await client.logout(); finish(response(200,tokens)); await assert.rejects(pending);
    assert.equal(client.getState().status,'anonymous'); assert.equal(values.size,0);
});
test('independent browsers remain independent', async () => {
    const first=setup(async()=>response(200,tokens)), second=setup(async()=>response(200,tokens));
    await first.client.login('desk1','test'); await second.client.login('desk2','test');
    await first.client.logout(); assert.equal(second.client.getState().status,'authenticated');
});
