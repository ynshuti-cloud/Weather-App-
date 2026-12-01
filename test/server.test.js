import assert from 'node:assert/strict';
import test from 'node:test';
import { app } from '../server.js';

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);
  await new Promise(resolve => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => new Promise(resolve => server.close(resolve)));

test('health endpoint identifies a healthy application node', async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.status, 'ok');
  assert.ok(body.server);
  assert.ok(response.headers.get('x-served-by'));
});

test('weather endpoint rejects invalid city input before calling an API', async () => {
  const response = await fetch(`${baseUrl}/api/weather?city=12`);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.match(body.error, /valid city/i);
});
