import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

test('employee API rejects invalid payloads before database access', async (context) => {
  const server = app.listen(0, '127.0.0.1');
  context.after(() => server.close());
  await new Promise((resolve) => server.once('listening', resolve));
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '', email: 'not-an-email' }),
  });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.message, 'Request validation failed');
});
