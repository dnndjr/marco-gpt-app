import test from 'node:test';
import assert from 'node:assert';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
test('owner stays admin, deploys a sandboxed site; guest cannot', async () => {
  const env = { ...process.env, DATA_DIR: fs.mkdtempSync(os.tmpdir() + '/f-'), ADMIN_PASSWORD: 'testpassword123', PORT: '3222' };
  const s = spawn(process.execPath, ['server.js'], { env });
  await new Promise(r => s.stdout.once('data', r));
  const post = (u, body, cookie = '') => fetch('http://localhost:3222' + u, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify(body) });
  try {
    assert.equal((await post('/deploy', { html: 'x' })).status, 403);
    const c = (await post('/admin-login', { password: 'testpassword123' })).headers.get('set-cookie').split(';')[0];
    assert.equal((await (await post('/guest', {}, c)).json()).admin, true);
    const { url } = await (await post('/deploy', { html: '<h1>ok</h1>' }, c)).json();
    const page = await fetch('http://localhost:3222' + url);
    assert.match(page.headers.get('content-security-policy'), /sandbox/);
    assert.equal(await page.text(), '<h1>ok</h1>');
  } finally { s.kill(); }
});
