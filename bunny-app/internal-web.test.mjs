import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createClient } from '@libsql/client';
import { makeService } from './core.mjs';
import { makePublicSnapshot } from './generated/public-snapshot.mjs';
import { origin, createInternalServer, provisionFirstAdmin } from './internal-web.mjs';

test('a tela interna usa login, cria e edita rascunhos com controle de versão', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'propostas-interno-'));
  const client = createClient({url: 'file:' + join(tmp,'db.sqlite')});
  const config = { client, origin, secret: randomBytes(32).toString('hex'), local:true };
  let server;
  try {
    await client.execute('PRAGMA foreign_keys=ON');
    for (const file of ['001-init.sql','002-proposal-workflow.sql']) {
      await client.executeMultiple(await readFile(new URL('./migrations/' + file, import.meta.url), 'utf8'));
    }
    const details = {name:'Admin',email:'admin@example.invalid',password:'Strong-Local-Only-password'};
    assert.equal(await provisionFirstAdmin(client,config,details),true);
    assert.equal(await provisionFirstAdmin(client,config,{...details,email:'not-added@example.invalid'}),false);
    server=createInternalServer(makeService({...config,makeSnapshot:makePublicSnapshot})); server.listen(3818,'127.0.0.1'); await once(server,'listening');
    const req = (path, { method = 'GET', body, cookie, caller = origin } = {}) =>
      fetch(origin + path, { method,
        headers: {'Content-Type':'application/json',Origin:caller,...(cookie?{Cookie:cookie}:{})},
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    const home=await req('/');
    assert.match(await home.text(),/Acesso da equipe/);
    assert.match(home.headers.get('content-security-policy'),/frame-ancestors 'none'/);
    assert.equal((await req('/api/propostas')).status,401);
    const signed=await req('/api/auth/sign-in/email',{method:'POST',body:{email:details.email,password:details.password}});
    assert.equal(signed.status,200,await signed.clone().text());
    const cookie=signed.headers.getSetCookie()[0].split(';')[0];
    assert.equal((await (await req('/api/equipe/eu',{cookie})).json()).role,'admin');
    const denied = await req('/api/equipe/permissao?permission=search_hotels',{cookie});
    assert.equal(denied.status,409);
    const rules = {hotel:{kind:'percent',value:5.25},air:{kind:'fixed',value:20},bus:{kind:'fixed',value:0}};
    assert.equal((await req('/api/comissoes',{method:'POST',body:rules,cookie})).status,200);
    const commission = await (await req('/api/comissoes',{cookie})).json();
    assert.equal(commission.hotel.value,5.25);
    assert.equal(commission.configured,true);
    assert.equal((await req('/api/equipe/permissao?permission=search_hotels',{cookie})).status,200);
    const body={title:'Proposta da equipe',payload:{destination:'Pirenópolis',total_cents:50000}};
    const created=await req('/api/propostas',{method:'POST',body,cookie});
    assert.equal(created.status,201);
    const saved=await created.json();
    const edit={...body,title:'Proposta revisada',updated_at:saved.updated_at};
    const changed=await req('/api/propostas/'+saved.id,{method:'PATCH',body:edit,cookie});
    assert.equal(changed.status,200);
    assert.equal((await req('/api/propostas/'+saved.id,{method:'PATCH',body:edit,cookie})).status,409);
    assert.equal((await (await req('/api/propostas/'+saved.id,{cookie})).json()).title,'Proposta revisada');
    const payload = Buffer.from(JSON.stringify({
      s:{cliente:'Demonstração',email:'nao-mostrar@example.invalid',telefone:'privado',destino:'Pirenópolis',checkin:'2027-01-01',checkout:'2027-01-02',hospedes:'2',rav:0,interestFreeInstallments:0},
      hotels:[{name:'Hotel',address:'Centro',stars:3,nightly:100,total:100,image:'',sourceUrl:'https://supplier.example/private'}],
    })).toString('base64');
    const nativeSaved=await (await req('/api/propostas',{method:'POST',body:{title:'Pirenópolis',payload:{encoded:payload}},cookie})).json();
    const published = () => req('/api/propostas/'+nativeSaved.id+'/publicar',{method:'POST',cookie,body:{updated_at:nativeSaved.updated_at,commissionUpdatedAt:commission.updatedAt}});
    const first = await published();
    assert.equal(first.status,201,await first.clone().text());
    const oldLink=await first.json();
    const second=await published();
    assert.equal(second.status,201);
    const link=await second.json();
    const endpoint=path=>'/api/public/propostas/'+path.split('/').at(-1);
    assert.equal((await req(endpoint(oldLink.path))).status,404);
    const pub = await (await req(endpoint(link.path))).json();
    const visible=JSON.parse(Buffer.from(pub.payload,'base64').toString('utf8'));
    assert.equal(visible.hotels[0].total,105.25);
    assert.equal(visible.s.email,undefined);
    assert.equal(visible.hotels[0].sourceUrl,undefined);
    const confirm = body => req(endpoint(link.path)+'/aceite',{method:'POST',body});
    assert.equal((await confirm({agreed:true,hotelIndex:0,totalCents:1})).status,409);
    assert.equal((await confirm({agreed:true,hotelIndex:0,totalCents:10525})).status,201);
    assert.equal((await confirm({agreed:true,hotelIndex:0,totalCents:10525})).status,200);
    assert.equal((await published()).status,409);
    assert.equal((await req('/api/propostas/'+nativeSaved.id,{method:'PATCH',body:{title:'Mudança',payload:{encoded:payload},updated_at:nativeSaved.updated_at},cookie})).status,409);
    assert.equal((await client.execute('SELECT count(*) AS n FROM proposal_acceptances')).rows[0].n,1);
    const out=await req('/api/auth/sign-out',{method:'POST',body:{},cookie});
    assert.equal(out.status,200);
    assert.equal((await req('/api/propostas',{cookie})).status,401);
  } finally {
    if (server?.listening) await new Promise(resolve=>server.close(resolve));
    client.close(); await rm(tmp,{recursive:true,force:true});
  }
});
