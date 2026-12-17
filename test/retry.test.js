import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchWithRetry, ProviderError, publicError } from '../server/retry.js';

test('retries a temporary HTTP failure and succeeds', async () => {
  let calls=0, delays=[];
  const result=await fetchWithRetry('https://example.invalid',{}, {fetchImpl:async()=>++calls===1?new Response('',{status:503}):new Response('{}',{status:200}),wait:async ms=>delays.push(ms)});
  assert.equal(result.status,200); assert.equal(calls,2); assert.deepEqual(delays,[750]);
});
test('retries a timeout once then reports a timeout',async()=>{
  let calls=0; const fetchImpl=async()=>{calls++;throw new DOMException('timed out','TimeoutError')};
  await assert.rejects(fetchWithRetry('https://example.invalid',{}, {fetchImpl,wait:async()=>{}}),e=>e instanceof ProviderError&&e.kind==='timeout'); assert.equal(calls,2);
});
test('retries when the response body stalls after headers',async()=>{
  let calls=0; const fetchImpl=async()=>++calls===1?{ok:true,status:200,headers:new Headers(),arrayBuffer:async()=>{throw new DOMException('timed out','TimeoutError')}}:new Response('{"ok":true}',{status:200});
  const response=await fetchWithRetry('https://example.invalid',{}, {fetchImpl,wait:async()=>{}}); assert.deepEqual(await response.json(),{ok:true}); assert.equal(calls,2);
});
test('rate limits are bounded but invalid credentials are not retried',async()=>{
  for(const [status,expected] of [[429,2],[401,1]]){let calls=0;await assert.rejects(fetchWithRetry('https://example.invalid',{}, {fetchImpl:async()=>{calls++;return new Response('',{status})},wait:async()=>{}}),e=>e.kind===(status===429?'rateLimit':'configuration'));assert.equal(calls,expected);}
});
test('messages are actionable and do not expose provider details',()=>{
  assert.match(publicError('temporary'),/try again.*Demo mode/i); assert.match(publicError('configuration'),/contact the site owner/i); assert.match(publicError(),/could not be verified/i);
});

test("blocked connections fail immediately, including nested Node fetch errors", async () => {
  const denied = Object.assign(new Error("private information"), { code: "EACCES" });
  for (const failure of [
    denied,
    new TypeError("fetch failed", { cause: new AggregateError([denied, denied]) }),
    new TypeError("fetch failed", { cause: { code: "EPERM" } }),
  ]) {
    let calls = 0;
    await assert.rejects(
      fetchWithRetry("https://example.invalid", {}, {
        fetchImpl: async () => { calls++; throw failure; },
        wait: () => assert.fail("Should not retry a blocked connection"),
      }),
      { kind: "blocked" },
    );
    assert.equal(calls, 1);
  }
  assert.match(publicError("blocked"), /blocked.*Gemini.*Demo mode/);
  assert.doesNotMatch(publicError("blocked"), /private|busy|timeout|EACCES/i);
});

test("a connection reset retries once and stays distinct from a provider outage", async () => {
  let calls = 0;
  await assert.rejects(
    fetchWithRetry("https://example.invalid", {}, {
      fetchImpl: async () => {
        calls++;
        throw new TypeError("fetch failed", { cause: { code: "ECONNRESET" } });
      },
      wait: async () => {},
    }),
    { kind: "network" },
  );
  assert.equal(calls, 2);
  assert.match(publicError("network"), /reach Gemini/);
});

test("short backoffs are respected and long ones do not trigger an early retry", async () => {
  for (const [seconds, expected] of [["2", [2000]], ["60", []]]) {
    const delays = [];
    await assert.rejects(
      fetchWithRetry("https://example.invalid", {}, {
        fetchImpl: async () => new Response("private details", {
          status: 429, headers: { "Retry-After": seconds },
        }),
        wait: async (ms) => delays.push(ms),
      }),
      { kind: "rateLimit" },
    );
    assert.deepEqual(delays, expected);
  }
  assert.match(publicError("rateLimit"), /usage limit.*Demo mode/);
  assert.match(publicError("timeout"), /respond in time.*Demo mode/);
});
