import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';

const origin = 'http://127.0.0.1:3818';
test('login real e acesso a propostas separado por vendedor', async () => {
  const temp = await mkdtemp(join(tmpdir(), 'bunny-core-'));
  const client = createClient({ url: 'file:' + join(temp, 'store.db') });
  const secret = randomBytes(32).toString('hex');
  const options = { client, origin, secret, local: true };
  try {
    for (const file of ['001-init.sql','002-proposal-workflow.sql']) await client.executeMultiple(await readFile(new URL('./migrations/' + file, import.meta.url), 'utf8'));
    const provisioning = makeService({ ...options, provisioning: true });
    for (const role of ['seller', 'other', 'admin', 'unauthorized']) {
      const { user } = await provisioning.auth.api.signUpEmail({
        body: { email: role + '@example.invalid', name: role, password: 'Random-local-only-password-' + role },
      });
      if (role !== 'unauthorized') {
        await client.execute({ sql: 'INSERT INTO proposal_staff (user_id, role) VALUES (?, ?)', args: [user.id, role === 'other' ? 'seller' : role] });
        await client.execute({sql:"INSERT INTO seller_proposal_permissions VALUES (?, 'create_proposals')",args:[user.id]});
      }
    }

    const service = makeService(options);
    const req = (path, { method = 'GET', body, cookie, caller = origin, ip = '192.0.2.10' } = {}) =>
      service.handle(new Request(origin + path, { method,
        headers: { 'Content-Type': 'application/json', Origin: caller, 'X-Forwarded-For': ip, ...(cookie ? { Cookie: cookie } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      }));
    assert.equal((await req('/api/auth/sign-up/email', { method: 'POST', body: {} })).status, 404);
    assert.equal((await req('/api/propostas')).status, 401);
    const signin = async (role) => {
      const response = await req('/api/auth/sign-in/email', {
        method: 'POST', ip: '192.0.2.' + ({ seller: 21, other: 22, admin: 23, unauthorized: 24 })[role], body: { email: role + '@example.invalid', password: 'Random-local-only-password-' + role },
      });
      assert.equal(response.status, 200, await response.clone().text());
      const cookie = response.headers.getSetCookie().find(v => v.includes('session_token='));
      assert.ok(cookie?.includes('HttpOnly'));
      return cookie.split(';')[0];
    };
    const seller = await signin('seller');
    const other = await signin('other');
    const admin = await signin('admin');
    assert.equal((await req('/api/comissoes', { method:'POST', body: {}, cookie:seller })).status,403);
    assert.equal((await req('/api/equipe/permissao?permission=search_hotels', {cookie:seller})).status,403);

    const unauthorized = await signin('unauthorized');
    assert.equal((await req('/api/equipe/eu', { cookie: unauthorized })).status, 401);
    const body = { title: 'Pirenópolis', payload: { items: [{ name: 'Demonstração', price: 500 }] } };
    assert.equal((await req('/api/propostas', { method: 'POST', body, cookie: seller, caller: 'https://other.example' })).status, 403);
    const saved = await req('/api/propostas', { method: 'POST', body: { ...body, owner_id: 'ignored' }, cookie: seller });
    assert.equal(saved.status, 201);
    const { id } = await saved.json();
    assert.deepEqual((await (await req('/api/propostas/' + id, { cookie: seller })).json()).payload, body.payload);
    assert.equal((await req('/api/propostas/' + id, { cookie: other })).status, 404);
    assert.deepEqual((await (await req('/api/propostas', { cookie: other })).json()).propostas, []);
    assert.equal((await req('/api/propostas/' + id, { cookie: admin })).status, 200);
    await client.execute("UPDATE proposal_staff SET active = 0 WHERE role = 'seller'");
    assert.equal((await req('/api/propostas/' + id, { cookie: seller })).status, 401);
  } finally { client.close(); await rm(temp, { recursive: true, force: true }); }
});
