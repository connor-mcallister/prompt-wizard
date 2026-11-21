import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../tools/preview.mjs';

async function request(url) {
  const response = { status: null, headers: null, body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; return this; },
    end(body) { this.body = body; return this; },
  };
  await handleRequest({ url }, response); return response;
}
test('preview serves the actual HTML, module, stylesheet and reference snapshot', async () => {
  for (const [url, type] of [['/', 'text/html'], ['/wizard.js', 'text/javascript'], ['/wizard.css', 'text/css'], ['/data/reference.json', 'application/json']]) {
    const res = await request(url); assert.equal(res.status, 200); assert.ok(res.headers['Content-Type'].startsWith(type));
    assert.ok(res.body.length > 0); assert.equal(res.headers['Cache-Control'], 'no-store');
  }
});
test('preview rejects traversal and does not serve the original workspace references', async () => {
  for (const url of ['/..%2f..%2fSTART_HERE.md', '/%2e%2e%5cSTART_HERE.md']) assert.equal((await request(url)).status, 403);
  assert.equal((await request('/START_HERE.md')).status, 404);
});
