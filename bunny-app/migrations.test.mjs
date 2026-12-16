import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createClient } from '@libsql/client';

test('tabelas podem ser aplicadas duas vezes e preservam o vínculo entre proposta, link e aceite', async () => {
  const db = createClient({ url: ':memory:' });
  try {
    await db.execute('PRAGMA foreign_keys = ON');
    for (let i = 0; i < 2; i++) for (const name of ['001-init.sql','002-proposal-workflow.sql']) {
      await db.executeMultiple(await readFile(new URL('./migrations/' + name, import.meta.url), 'utf8'));
    }
    await db.execute("INSERT INTO user(id,name,email,createdAt,updatedAt) VALUES ('u','Equipe','test@example.invalid',0,0)");
    await db.execute("INSERT INTO proposal_staff(user_id,role) VALUES ('u','seller')");
    for (const id of ['p','q']) {
      await db.execute({sql:"INSERT INTO bunny_proposals VALUES (?,'u','Teste','{}',1,1)",args:[id]});
      await db.execute({sql:"INSERT INTO proposal_versions VALUES (?,1,'u','{}','{}',1)",args:[id]});
    }
    const digest = 'a'.repeat(64);
    await assert.rejects(db.execute({sql:"INSERT INTO proposal_publications VALUES ('l','p',1,?,10,9,NULL)",args:[digest]}));
    await db.execute({sql:"INSERT INTO proposal_publications VALUES ('l','p',1,?,10,20,NULL)",args:[digest]});
    await assert.rejects(db.execute("INSERT INTO proposal_acceptances VALUES ('q','l',1,'opt',50000,'BRL','{}',11)"));
    await db.execute("INSERT INTO proposal_acceptances VALUES ('p','l',1,'opt',50000,'BRL','{}',11)");
    await assert.rejects(db.execute("INSERT INTO proposal_acceptances VALUES ('p','l',1,'other',50000,'BRL','{}',11)"));
    await assert.rejects(db.execute("INSERT INTO proposal_private_files VALUES ('f','p','u','assets/f','Bilhete','application/pdf',20971521,'1111111111111111111111111111111111111111111111111111111111111111',10)"));
    const { rows } = await db.execute("SELECT total_cents FROM proposal_acceptances WHERE proposal_id='p'");
    assert.equal(rows[0].total_cents, 50000);
  } finally { db.close(); }
});
