import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { verify } from './verify-bunny.mjs';
test('a validação real usa transação e não deixa contas ou propostas', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'bunny-rollback-'));
  const client = createClient({ url: 'file:' + join(tmp, 'db.sqlite') });
  try {
    await client.execute('PRAGMA foreign_keys=ON');
    for (const file of ['001-init.sql','002-proposal-workflow.sql']) {
      await client.executeMultiple(await readFile(new URL('./migrations/' + file, import.meta.url), 'utf8'));
    }
    await verify(client);
    for (const name of ['user','session','account','proposal_staff','bunny_proposals','proposal_versions','proposal_publications','proposal_acceptances']) {
      assert.equal((await client.execute('SELECT COUNT(*) AS n FROM ' + name)).rows[0].n, 0);
    }
  } finally { client.close(); await rm(tmp, { recursive:true, force:true }); }
});
