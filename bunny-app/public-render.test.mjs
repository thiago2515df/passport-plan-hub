import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { createInternalServer } from './internal-web.mjs';

test('o link público entrega scripts de inicialização permitidos pela política do navegador', {
  skip: process.env.BUNNY_VERIFY_RENDER !== '1',
}, async () => {
  const renderer = spawn(process.execPath, ['.output/server/index.mjs'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, HOST: '127.0.0.1', PORT: '3819' },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  const gateway = createInternalServer({ handle: async () => new Response('{}',{status:404}) }, { originalUi:true });
  try {
    gateway.listen(3818,'127.0.0.1');
    await once(gateway,'listening');
    const url = 'http://127.0.0.1:3818/p/' + 'a'.repeat(48);
    let response;
    for (let n=0; n<30; n++) {
      response = await fetch(url, {headers:{'X-Proposal-Csp-Nonce':'a'.repeat(24)}});
      if (response.ok) break;
      await new Promise(resolve=>setTimeout(resolve,100));
    }
    assert.equal(response.status,200);
    const html = await response.text();
    const nonce = response.headers.get('content-security-policy').match(/'nonce-([A-Za-z0-9_-]+)'/)[1];
    assert.notEqual(nonce,'a'.repeat(24));
    const inline = [...html.matchAll(/<script\b([^>]*)>[\s\S]*?<\/script>/g)]
      .map(([,attrs])=>attrs).filter(attrs=>!(/\bsrc=/.test(attrs)));
    assert.ok(inline.length>0,'A página precisa iniciar a aplicação no navegador.');
    for (const attrs of inline) assert.match(attrs,new RegExp('nonce="'+nonce+'"'));
    assert.match(html,/Carregando proposta/);
    assert.equal(response.headers.get('cache-control'),'no-store');
    const second = await fetch(url);
    assert.notEqual(second.headers.get('content-security-policy'),response.headers.get('content-security-policy'));
    await second.body?.cancel();
  } finally {
    if (gateway.listening) await new Promise(resolve=>gateway.close(resolve));
    if (renderer.exitCode === null && renderer.signalCode === null) {
      renderer.kill();
      await once(renderer,'exit');
    }
  }
});
